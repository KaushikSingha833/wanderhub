import { NextResponse } from "next/server";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";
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

interface CacheEntry {
  expiresAt: number;
  center: { lat: number; lng: number; label: string };
  facilities: PitstopFacility[];
  externalProviderAvailable: boolean;
}

const searchCache = new Map<string, CacheEntry>();

// Verified working Overpass mirrors (maps.mail.ru responds cleanly with JSON when overpass-api.de throttles)
const OVERPASS_ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

const NOMINATIM_CATEGORY_TERMS: Partial<Record<PitstopCategory, string[]>> = {
  fuel: ["fuel", "petrol pump"],
  toilet: ["toilets", "public toilet"],
  accessible_toilet: ["toilets"],
  drinking_water: ["drinking water"],
  charging: ["charging station"],
  ev_charging: ["ev charging", "charging station"],
  atm: ["atm", "bank"],
  pharmacy: ["pharmacy", "medical store"],
  hospital: ["hospital", "clinic"],
  luggage_storage: ["luggage storage"],
  baby_changing: ["baby changing"],
  rest_area: ["rest area"],
  vehicle_repair: ["car repair", "garage"],
  parking: ["parking"],
  wifi: ["wifi"],
  convenience: ["convenience store", "supermarket"],
};

async function fetchNominatimBoundedPois(
  category: PitstopCategory | "all",
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<PitstopFacility[]> {
  if (category === "all") return [];
  const terms = NOMINATIM_CATEGORY_TERMS[category] || [];
  if (terms.length === 0) return [];

  const degDelta = (radiusMeters / 111_000) * 1.15;
  const viewbox = `${lng - degDelta},${lat + degDelta},${lng + degDelta},${lat - degDelta}`;
  const results: PitstopFacility[] = [];

  for (const term of terms.slice(0, 2)) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=25&bounded=1&viewbox=${encodeURIComponent(
          viewbox
        )}&q=${encodeURIComponent(term)}`,
        {
          headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const elLat = Number(item.lat);
        const elLng = Number(item.lon);
        if (Number.isNaN(elLat) || Number.isNaN(elLng)) continue;
        const dist = haversineDistanceMeters(lat, lng, elLat, elLng);
        if (dist > radiusMeters) continue;

        results.push({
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
      if (results.length > 0) break;
    } catch {
      // Try next term
    }
  }
  return results;
}

export async function GET(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const placeQuery = (searchParams.get("query") || "").trim();
    const rawLat = searchParams.get("lat");
    const rawLng = searchParams.get("lng");
    const radiusKm = Math.min(20, Math.max(0.5, Number(searchParams.get("radiusKm") || 5)));
    const categoryFilter = (searchParams.get("category") || "all") as PitstopCategory | "all";
    const accessibleOnly = searchParams.get("accessibleOnly") === "1";

    let lat = rawLat ? Number(rawLat) : NaN;
    let lng = rawLng ? Number(rawLng) : NaN;
    let centerLabel = placeQuery || "Live Location";

    // Geocode place string if explicit lat/lng aren't already supplied
    if ((Number.isNaN(lat) || Number.isNaN(lng)) && placeQuery) {
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
            placeQuery
          )}`,
          {
            headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
            signal: AbortSignal.timeout(6000),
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
      const bodyFilter = buildOverpassFilter(categoryFilter, radiusMeters, lat, lng);
      const overpassQuery = `[out:json][timeout:10];(${bodyFilter});out center 80;`;

      let fetchedOverpass = false;
      for (const endpoint of OVERPASS_ENDPOINTS) {
        try {
          const osmRes = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              "User-Agent": "AERO-Adaptive-Travel-OS/1.0",
            },
            body: `data=${encodeURIComponent(overpassQuery)}`,
            signal: AbortSignal.timeout(8500),
          });

          if (!osmRes.ok) continue;
          const rawText = await osmRes.text();
          if (rawText.trim().startsWith("<")) continue; // Reject HTML error/rate-limit pages
          const osmJson = JSON.parse(rawText);
          const elements = Array.isArray(osmJson?.elements) ? osmJson.elements : [];

          baseFacilities = elements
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
                  sourceAttribution: "OpenStreetMap",
                  verificationStatus: "osm_reported" as const,
                } as PitstopFacility;
              }
            )
            .filter(Boolean) as PitstopFacility[];

          fetchedOverpass = true;
          break;
        } catch {
          // Try next endpoint
        }
      }

      // Bounded Nominatim POI supplement/fallback guarantees local Indian POIs even if Overpass returns empty/504
      if (categoryFilter !== "all" && baseFacilities.length < 3) {
        const nomPois = await fetchNominatimBoundedPois(
          categoryFilter,
          lat,
          lng,
          radiusMeters
        );
        for (const np of nomPois) {
          const dup = baseFacilities.some(
            (existing) =>
              haversineDistanceMeters(existing.lat, existing.lng, np.lat, np.lng) < 60
          );
          if (!dup) baseFacilities.push(np);
        }
        if (nomPois.length > 0) fetchedOverpass = true;
      }

      externalProviderAvailable = fetchedOverpass;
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
