import { NextResponse } from "next/server";
import { verifyBearerToken } from "@/app/lib/firebaseAdmin";

export interface PlaceSuggestion {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
}

export async function GET(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");

    if (q.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    const suggestions: PlaceSuggestion[] = [];

    // 1. Fast Photon autocomplete (great for streets, colonies, squares, landmarks)
    try {
      const bias =
        latParam && lngParam
          ? `&lat=${encodeURIComponent(latParam)}&lon=${encodeURIComponent(lngParam)}`
          : "";
      const phRes = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8${bias}`,
        {
          headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (phRes.ok) {
        const phJson = await phRes.json();
        const features = Array.isArray(phJson?.features) ? phJson.features : [];
        for (const f of features) {
          const coords = f?.geometry?.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const p = f.properties || {};
          const titleParts = [p.name, p.street].filter(Boolean);
          const subParts = [
            p.district || p.suburb || p.locality,
            p.city || p.town || p.village,
            p.state,
            p.country,
          ].filter(Boolean);
          suggestions.push({
            id: `ph_${p.osm_id || `${coords[1]}_${coords[0]}`}`,
            title: titleParts.join(", ") || String(subParts[0] || q),
            subtitle: Array.from(new Set(subParts)).join(", "),
            lat: Number(coords[1]),
            lng: Number(coords[0]),
          });
        }
      }
    } catch {
      // Fall through cleanly to Nominatim
    }

    // 2. Fallback / supplement via Nominatim if Photon returned fewer than 4 matches
    if (suggestions.length < 4) {
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`,
          {
            headers: { "User-Agent": "AERO-Adaptive-Travel-OS/1.0" },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (nomRes.ok) {
          const nomJson = await nomRes.json();
          if (Array.isArray(nomJson)) {
            for (const item of nomJson) {
              const lat = Number(item.lat);
              const lng = Number(item.lon);
              if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
              const parts = String(item.display_name || "").split(",").map((s: string) => s.trim());
              const title = parts[0] || q;
              const subtitle = parts.slice(1, 5).join(", ");
              const duplicate = suggestions.some(
                (s) => Math.abs(s.lat - lat) < 0.002 && Math.abs(s.lng - lng) < 0.002
              );
              if (!duplicate) {
                suggestions.push({
                  id: `nom_${item.place_id}`,
                  title,
                  subtitle,
                  lat,
                  lng,
                });
              }
            }
          }
        }
      } catch {
        // Return whatever suggestions succeeded
      }
    }

    return NextResponse.json({ suggestions: suggestions.slice(0, 8) });
  } catch (error) {
    console.error("Pitstop autocomplete error:", error);
    return NextResponse.json({ suggestions: [] });
  }
}

