import { NextResponse } from "next/server";
import { getAdminDb, isAdminConfigured, verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { PitstopCategory, PitstopFacility } from "@/app/lib/adaptiveTypes";
import {
  buildOverpassFilter,
  mapOsmTagsToCategory,
} from "@/app/lib/pitstopMeta";
import {
  estimateDetourMinutes,
  haversineDistanceMeters,
  rankPitstopFacilities,
} from "@/app/lib/pitstopMath";

export const maxDuration = 30;

interface CacheEntry {
  expiresAt: number;
  center: { lat: number; lng: number; label: string };
  facilities: PitstopFacility[];
  externalProviderAvailable: boolean;
}

const searchCache = new Map<string, CacheEntry>();

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const NOMINATIM_CATEGORY_TERMS: Partial<Record<PitstopCategory, string[]>> = {
  fuel: ["fuel", "petrol pump"],
  toilet: ["toilets", "public toilet"],
  accessible_toilet: ["toilets"],
  drinking_water: ["drinking water"],
  charging: ["charging station"],
  ev_charging: ["ev charging", "charging station"],
  atm: ["atm", "bank"],
  pharmacy: ["pharmacy", "chemist", "medical store"],
  hospital: ["hospital", "clinic", "nursing home"],
  luggage_storage: ["luggage storage"],
  baby_changing: ["baby changing"],
  rest_area: ["rest area"],
  vehicle_repair: ["car repair", "garage"],
  parking: ["parking"],
  wifi: ["wifi"],
  convenience: ["convenience store", "supermarket"],
};

async function fetchNominatimTerm(
  term: string,
  category: PitstopCategory,
  lat: number,
  lng: number,
  radiusMeters: number,
  viewbox: string
): Promise<PitstopFacility[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=25&bounded=1&viewbox=${encodeURIComponent(
      viewbox
    )}&q=${encodeURIComponent(term)}`,
    {
      headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
      signal: AbortSignal.timeout(3800),
    }
  );
  if (!res.ok) return [];
  const list = await res.json();
  if (!Array.isArray(list)) return [];

  const found: PitstopFacility[] = [];
  for (const item of list) {
    const elLat = Number(item.lat);
    const elLng = Number(item.lon);
    if (Number.isNaN(elLat) || Number.isNaN(elLng)) continue;
    const dist = haversineDistanceMeters(lat, lng, elLat, elLng);
    if (dist > radiusMeters) continue;

    found.push({
      id: `nom_${item.osm_type || "poi"}_${item.osm_id || item.place_id}`,
      name:
        item.name ||
        String(item.display_name || "").split(",")[0] ||
        term.replace(/\b\w/g, (c) => c.toUpperCase()),
      category,
      lat: elLat,
      lng: elLng,
      distanceMeters: dist,
      estimatedDetourMinutes: estimateDetourMinutes(dist),
      address: String(item.display_name || ""),
      accessible: null,
      costType: "unknown",
      sourceAttribution: "OpenStreetMap Nominatim",
      verificationStatus: "osm_reported",
    });
  }
  return found;
}

async function fetchNominatimBoundedPois(
  category: PitstopCategory | "all",
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<PitstopFacility[]> {
  const degDelta = (radiusMeters / 111_000) * 1.15;
  const viewbox = `${lng - degDelta},${lat + degDelta},${lng + degDelta},${lat - degDelta}`;

  const queries: Array<{ term: string; cat: PitstopCategory }> =
    category === "all"
      ? [
          { term: "hospital", cat: "hospital" },
          { term: "fuel", cat: "fuel" },
          { term: "atm", cat: "atm" },
          { term: "pharmacy", cat: "pharmacy" },
          { term: "toilets", cat: "toilet" },
        ]
      : (NOMINATIM_CATEGORY_TERMS[category] || []).map((term) => ({
          term,
          cat: category,
        }));

  if (queries.length === 0) return [];

  const settled = await Promise.allSettled(
    queries.map((q) =>
      fetchNominatimTerm(q.term, q.cat, lat, lng, radiusMeters, viewbox)
    )
  );

  const combined: PitstopFacility[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      for (const item of res.value) {
        const dup = combined.some(
          (c) => haversineDistanceMeters(c.lat, c.lng, item.lat, item.lng) < 40
        );
        if (!dup) combined.push(item);
      }
    }
  }
  return combined;
}

async function fetchOverpassFast(
  categoryFilter: PitstopCategory | "all",
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<PitstopFacility[] | null> {
  const bodyFilter = buildOverpassFilter(categoryFilter, radiusMeters, lat, lng);
  const overpassQuery = `[out:json][timeout:6];(${bodyFilter});out center 80;`;

  try {
    return await Promise.any(
      OVERPASS_ENDPOINTS.map(async (endpoint) => {
        const osmRes = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "AERO-Adaptive-Travel-OS/1.0",
          },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal: AbortSignal.timeout(4000),
        });
        if (!osmRes.ok) throw new Error(`HTTP ${osmRes.status}`);
        const rawText = await osmRes.text();
        if (rawText.trim().startsWith("<")) {
          throw new Error("HTML mirror page returned");
        }
        const osmJson = JSON.parse(rawText);
        if (osmJson?.error || !Array.isArray(osmJson?.elements)) {
          throw new Error(osmJson?.error || "Invalid Overpass response");
        }
        const elements = osmJson.elements;

        return elements
          .map(
            (el: {
              id: number;
              type?: string;
              lat?: number;
              lon?: number;
              center?: { lat?: number; lon?: number };
              tags?: Record<string, string>;
            }) => {
              const elLat = typeof el.lat === "number" ? el.lat : el.center?.lat;
              const elLng = typeof el.lon === "number" ? el.lon : el.center?.lon;
              if (typeof elLat !== "number" || typeof elLng !== "number") return null;

              const tags = el.tags || {};
              const detectedCat =
                categoryFilter !== "all"
                  ? categoryFilter
                  : mapOsmTagsToCategory(tags);
              const dist = haversineDistanceMeters(lat, lng, elLat, elLng);
              if (dist > radiusMeters) return null;

              const feeRaw = (tags.fee || "").toLowerCase();
              return {
                id: `osm_${el.type || "node"}_${el.id}`,
                name:
                  tags.name ||
                  tags.brand ||
                  tags.operator ||
                  `${detectedCat.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`,
                category: detectedCat,
                lat: elLat,
                lng: elLng,
                distanceMeters: dist,
                estimatedDetourMinutes: estimateDetourMinutes(dist),
                address: tags["addr:street"] || tags["addr:full"] || "",
                openingHours: tags.opening_hours || undefined,
                accessible:
                  tags.wheelchair === "yes"
                    ? true
                    : tags.wheelchair === "no"
                    ? false
                    : null,
                costType:
                  feeRaw === "no" ? "free" : feeRaw === "yes" ? "paid" : "unknown",
                amenities: [
                  tags.changing_table === "yes" ? "Baby Changing" : "",
                  tags.drinking_water === "yes" ? "Drinking Water" : "",
                ].filter(Boolean),
                sourceAttribution: "OpenStreetMap Overpass",
                verificationStatus: "osm_reported" as const,
              } as PitstopFacility;
            }
          )
          .filter(Boolean) as PitstopFacility[];
      })
    );
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    if (isAdminConfigured() && req.headers.get("authorization")) {
      const authUser = await verifyBearerToken(req);
      if (!authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const { searchParams } = new URL(req.url);
    const placeQuery = (searchParams.get("query") || "").trim();
    const rawLat = searchParams.get("lat");
    const rawLng = searchParams.get("lng");
    const radiusKm = Math.min(25, Math.max(0.5, Number(searchParams.get("radiusKm") || 5)));
    const categoryFilter = (searchParams.get("category") || "all") as PitstopCategory | "all";
    const accessibleOnly = searchParams.get("accessibleOnly") === "1";

    let lat = rawLat ? Number(rawLat) : NaN;
    let lng = rawLng ? Number(rawLng) : NaN;
    let centerLabel = placeQuery || "Live Location";

    // Geocode place string if explicit lat/lng aren't already supplied
    if ((Number.isNaN(lat) || Number.isNaN(lng)) && placeQuery) {
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=3&q=${encodeURIComponent(
            placeQuery
          )}`,
          {
            headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (nomRes.ok) {
          const nomJson = await nomRes.json();
          if (Array.isArray(nomJson) && nomJson[0]) {
            lat = Number(nomJson[0].lat);
            lng = Number(nomJson[0].lon);
            centerLabel = String(nomJson[0].display_name || placeQuery).split(",")[0];
          }
        }
      } catch {
        // Fallback below
      }
    }

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        { error: "Select a suggested location or enable GPS to view stops." },
        { status: 400 }
      );
    }

    const radiusMeters = Math.round(radiusKm * 1000);
    const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}:${radiusMeters}:${categoryFilter}`;
    const cached = searchCache.get(cacheKey);
    let baseFacilities: PitstopFacility[] = [];
    let externalProviderAvailable = true;

    if (cached && cached.expiresAt > Date.now()) {
      baseFacilities = cached.facilities;
      externalProviderAvailable = cached.externalProviderAvailable;
    } else {
      // Run Overpass race AND Nominatim bounded POIs IN PARALLEL (~1.5-4.8s total!)
      const [overpassRes, nominatimRes] = await Promise.all([
        fetchOverpassFast(categoryFilter, lat, lng, radiusMeters),
        fetchNominatimBoundedPois(categoryFilter, lat, lng, radiusMeters),
      ]);

      const mergedExternal: PitstopFacility[] = [];
      if (Array.isArray(overpassRes)) {
        mergedExternal.push(...overpassRes);
      }
      for (const np of nominatimRes) {
        const dup = mergedExternal.some(
          (existing) =>
            haversineDistanceMeters(existing.lat, existing.lng, np.lat, np.lng) < 55
        );
        if (!dup) mergedExternal.push(np);
      }

      baseFacilities = mergedExternal;
      externalProviderAvailable = overpassRes !== null || nominatimRes.length > 0;

      searchCache.set(cacheKey, {
        expiresAt: Date.now() + 10 * 60 * 1000,
        center: { lat, lng, label: centerLabel },
        facilities: baseFacilities,
        externalProviderAvailable,
      });
    }

    // Merge community verification reports
    const adminDb = getAdminDb();
    const communityFacilities: PitstopFacility[] = [];
    if (adminDb) {
      const repSnap = await adminDb
        .collection("pitstop_reports")
        .limit(100)
        .get()
        .catch(() => null);

      if (repSnap) {
        for (const docSnap of repSnap.docs) {
          const r = docSnap.data();
          if (typeof r.lat !== "number" || typeof r.lng !== "number") continue;
          const dist = haversineDistanceMeters(lat, lng, r.lat, r.lng);
          if (dist > radiusMeters) continue;

          const existingIdx = baseFacilities.findIndex(
            (f) => f.id === r.facilityId
          );
          if (existingIdx >= 0) {
            baseFacilities[existingIdx] = {
              ...baseFacilities[existingIdx],
              verificationStatus: r.exists ? "community_reported" : "unverified",
              lastVerifiedAt: r.createdAt,
              accessible:
                typeof r.accessibleConfirmed === "boolean"
                  ? r.accessibleConfirmed
                  : baseFacilities[existingIdx].accessible,
              costType:
                typeof r.isFree === "boolean"
                  ? r.isFree
                    ? "free"
                    : "paid"
                  : baseFacilities[existingIdx].costType,
              reportCount: (baseFacilities[existingIdx].reportCount || 0) + 1,
            };
          } else if (r.exists) {
            communityFacilities.push({
              id: r.facilityId || `comm_${docSnap.id}`,
              name: String(r.facilityName || "Community Reported Facility"),
              category: (r.category as PitstopCategory) || "rest_area",
              lat: r.lat,
              lng: r.lng,
              distanceMeters: dist,
              estimatedDetourMinutes: estimateDetourMinutes(dist),
              accessible:
                typeof r.accessibleConfirmed === "boolean"
                  ? r.accessibleConfirmed
                  : null,
              costType:
                typeof r.isFree === "boolean"
                  ? r.isFree
                    ? "free"
                    : "paid"
                  : "unknown",
              sourceAttribution: "Community Report",
              verificationStatus: "community_reported",
              lastVerifiedAt: r.createdAt,
              reportCount: 1,
            });
          }
        }
      }
    }

    const merged = rankPitstopFacilities([...baseFacilities, ...communityFacilities], {
      categoryFilter,
      maxDetourMeters: radiusMeters,
      accessibleRequired: accessibleOnly,
    });

    return NextResponse.json({
      center: { lat, lng, label: centerLabel },
      externalProviderAvailable,
      facilities: merged.slice(0, 60),
    });
  } catch (error) {
    console.error("Pitstop search error:", error);
    return NextResponse.json(
      { error: "Failed to search essential facilities." },
      { status: 500 }
    );
  }
}
