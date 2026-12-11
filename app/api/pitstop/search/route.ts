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

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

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
    let centerLabel = placeQuery || "Your Area";

    // Geocode location name via Nominatim if coordinates aren't provided
    if ((Number.isNaN(lat) || Number.isNaN(lng)) && placeQuery) {
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(placeQuery)}`,
          {
            headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
            signal: AbortSignal.timeout(7000),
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
        // Handled cleanly below
      }
    }

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        { error: "Provide a city/landmark or enable GPS to search nearby stops." },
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

      let fetchedOk = false;
      for (const endpoint of OVERPASS_ENDPOINTS) {
        try {
          const osmRes = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              "User-Agent": "AERO-Adaptive-Travel-OS/1.0",
            },
            body: `data=${encodeURIComponent(overpassQuery)}`,
            signal: AbortSignal.timeout(9000),
          });

          if (osmRes.ok) {
            const osmJson = await osmRes.json();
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
                  if (typeof elLat !== "number" || typeof elLng !== "number") {
                    return null;
                  }
                  const tags = el.tags || {};
                  const detectedCat =
                    categoryFilter !== "all"
                      ? categoryFilter
                      : mapOsmTagsToCategory(tags);
                  const dist = haversineDistanceMeters(lat, lng, elLat, elLng);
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

            fetchedOk = true;
            break;
          }
        } catch {
          // Try next Overpass mirror
        }
      }

      externalProviderAvailable = fetchedOk;
      searchCache.set(cacheKey, {
        expiresAt: Date.now() + 10 * 60 * 1000,
        center: { lat, lng, label: centerLabel },
        facilities: baseFacilities,
        externalProviderAvailable,
      });
    }

    // Merge community reports from Firestore pitstop_reports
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
              sourceAttribution: "Community Report (Unverified Guarantee)",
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
