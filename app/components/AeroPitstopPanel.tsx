"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { User as FirebaseUser } from "firebase/auth";
import { PitstopCategory, PitstopFacility } from "../lib/adaptiveTypes";
import {
  buildOverpassFilter,
  mapOsmTagsToCategory,
  PITSTOP_CATEGORIES_LIST,
  PITSTOP_CATEGORY_META,
} from "../lib/pitstopMeta";
import {
  estimateDetourMinutes,
  haversineDistanceMeters,
  rankPitstopFacilities,
} from "../lib/pitstopMath";
import PitstopVectorIcon from "./PitstopVectorIcon";
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  ThumbsUp,
  X,
} from "lucide-react";

const PitstopLeafletMap = dynamic(() => import("./PitstopLeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[420px] rounded-3xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-xs text-zinc-500">
      Loading interactive map...
    </div>
  ),
});

interface PlaceSuggestion {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
}

const HERO_CATEGORIES: Array<{ id: PitstopCategory; title: string }> = [
  { id: "toilet", title: "Restrooms" },
  { id: "pharmacy", title: "Pharmacies" },
  { id: "atm", title: "ATMs & Cash" },
  { id: "drinking_water", title: "Drinking Water" },
];

const SECONDARY_CATEGORIES: PitstopCategory[] = [
  "accessible_toilet",
  "hospital",
  "charging",
  "ev_charging",
  "fuel",
  "luggage_storage",
  "parking",
  "wifi",
  "rest_area",
  "baby_changing",
  "vehicle_repair",
  "convenience",
];

const DEFAULT_WORLD_VIEW: [number, number] = [20.5937, 78.9629];

export default function AeroPitstopPanel({
  user,
  itineraryLocations = [],
  defaultAccessibleOnly = false,
  initialCategory = "all",
}: {
  user: FirebaseUser;
  tripTitle?: string;
  itineraryLocations?: string[];
  defaultAccessibleOnly?: boolean;
  initialCategory?: PitstopCategory | "all";
}) {
  // Always starts clean/empty unless user types a place or accepts live GPS
  const [queryText, setQueryText] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const suppressNextAutocompleteRef = useRef(false);

  const [category, setCategory] = useState<PitstopCategory | "all">(
    initialCategory
  );
  const [radiusKm, setRadiusKm] = useState("5");
  const [accessibleOnly, setAccessibleOnly] = useState(defaultAccessibleOnly);
  const [viewMode, setViewMode] = useState<"both" | "list" | "map">("both");

  const [isSearching, setIsSearching] = useState(false);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [centerLabel, setCenterLabel] = useState<string>("");
  const [facilities, setFacilities] = useState<PitstopFacility[]>([]);
  const [providerWarning, setProviderWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifiedIdSuccess, setVerifiedIdSuccess] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [focusedFacility, setFocusedFacility] = useState<{
    id: string;
    lat: number;
    lng: number;
  } | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const [showAddCommunity, setShowAddCommunity] = useState(false);
  const [commName, setCommName] = useState("");
  const [commCat, setCommCat] = useState<PitstopCategory>("fuel");
  const [commAccessible, setCommAccessible] = useState(false);
  const [commFree, setCommFree] = useState(true);

  const didAutoGpsRef = useRef(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const executeSearch = async (options?: {
    coords?: { lat: number; lng: number };
    labelOverride?: string;
    queryOverride?: string;
    overrideCategory?: PitstopCategory | "all";
    overrideRadiusKm?: string;
  }) => {
    const catToUse = options?.overrideCategory ?? category;
    const radToUse = options?.overrideRadiusKm ?? radiusKm;
    const coords = options?.coords;
    const textToUse = (options?.queryOverride ?? queryText).trim();

    if (!coords && !textToUse) {
      setError("Search any street, colony, square, or tap Live GPS to locate nearby stops.");
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearching(true);
    setError(null);
    setProviderWarning(null);
    try {
      const token = await user.getIdToken();
      const params = new URLSearchParams({
        radiusKm: radToUse,
        category: catToUse,
        accessibleOnly: accessibleOnly ? "1" : "0",
      });
      if (coords) {
        params.set("lat", String(coords.lat));
        params.set("lng", String(coords.lng));
      } else {
        params.set("query", textToUse);
      }

      let resolvedCenter = coords
        ? { lat: coords.lat, lng: coords.lng, label: options?.labelOverride || textToUse || "Live Location" }
        : { lat: center?.[0] ?? 20.5937, lng: center?.[1] ?? 78.9629, label: centerLabel };
      let loadedFacilities: PitstopFacility[] = [];
      let providerOk = false;
      let serverFailed = false;

      try {
        const res = await fetch(`/api/pitstop/search?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const raw = await res.text();
        let data: Record<string, unknown> = {};
        try {
          data = JSON.parse(raw);
        } catch {
          serverFailed = true;
        }
        if (!res.ok || serverFailed) {
          serverFailed = true;
        } else {
          const dataCenter = data.center as { lat?: number; lng?: number; label?: string } | undefined;
          if (typeof dataCenter?.lat === "number" && typeof dataCenter?.lng === "number") {
            resolvedCenter = {
              lat: dataCenter.lat,
              lng: dataCenter.lng,
              label: options?.labelOverride || dataCenter.label || textToUse || "Live Location",
            };
          }
          loadedFacilities = Array.isArray(data.facilities)
            ? (data.facilities as PitstopFacility[])
            : [];
          providerOk = Boolean(data.externalProviderAvailable);
        }
      } catch (fetchErr) {
        if (fetchErr instanceof Error && fetchErr.name === "AbortError") {
          throw fetchErr;
        }
        serverFailed = true;
      }

      // Direct browser fallback if Vercel's IP is throttled or hits a 504 timeout
      if (serverFailed || (!providerOk && loadedFacilities.length === 0)) {
        let targetLat = coords?.lat ?? resolvedCenter.lat;
        let targetLng = coords?.lng ?? resolvedCenter.lng;
        let targetLabel = resolvedCenter.label;

        if (!coords && textToUse) {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
              textToUse
            )}`,
            { signal: controller.signal }
          ).catch(() => null);
          if (geoRes && geoRes.ok) {
            const geoList = await geoRes.json().catch(() => []);
            if (Array.isArray(geoList) && geoList[0]) {
              const gLat = Number(geoList[0].lat);
              const gLng = Number(geoList[0].lon);
              if (!Number.isNaN(gLat) && !Number.isNaN(gLng)) {
                targetLat = gLat;
                targetLng = gLng;
                targetLabel = options?.labelOverride || String(geoList[0].display_name || textToUse).split(",")[0];
              }
            }
          }
        }

        const radiusMeters = Math.max(1000, Math.min(25000, Number(radToUse) * 1000 || 5000));
        const bodyFilter = buildOverpassFilter(catToUse, radiusMeters, targetLat, targetLng);
        const overpassQuery = `[out:json][timeout:8];(${bodyFilter});out center 80;`;

        const browserEndpoints = [
          "https://overpass-api.de/api/interpreter",
          "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
          "https://overpass.kumi.systems/api/interpreter",
        ];

        const nomTerms: Array<{ term: string; cat: PitstopCategory }> =
          catToUse === "all"
            ? [
                { term: "hospital", cat: "hospital" },
                { term: "fuel", cat: "fuel" },
                { term: "atm", cat: "atm" },
                { term: "pharmacy", cat: "pharmacy" },
                { term: "toilets", cat: "toilet" },
              ]
            : [{ term: catToUse.replace(/_/g, " "), cat: catToUse }];

        const degDelta = (radiusMeters / 111_000) * 1.15;
        const viewbox = `${targetLng - degDelta},${targetLat + degDelta},${
          targetLng + degDelta
        },${targetLat - degDelta}`;

        const [osmJson, nomBatches] = await Promise.all([
          Promise.any(
            browserEndpoints.map(async (endpoint) => {
              const osmRes = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: `data=${encodeURIComponent(overpassQuery)}`,
                signal: controller.signal,
              });
              if (!osmRes.ok) throw new Error(`HTTP ${osmRes.status}`);
              const text = await osmRes.text();
              if (text.trim().startsWith("<")) throw new Error("HTML mirror returned");
              const parsed = JSON.parse(text);
              if (parsed?.error || !Array.isArray(parsed?.elements)) {
                throw new Error(parsed?.error || "Invalid Overpass payload");
              }
              return parsed;
            })
          ).catch(() => null),
          Promise.allSettled(
            nomTerms.map(async ({ term, cat }) => {
              const nomRes = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&limit=25&bounded=1&viewbox=${encodeURIComponent(
                  viewbox
                )}&q=${encodeURIComponent(term)}`,
                { signal: controller.signal }
              );
              if (!nomRes.ok) return [] as PitstopFacility[];
              const items = await nomRes.json().catch(() => []);
              if (!Array.isArray(items)) return [] as PitstopFacility[];
              const out: PitstopFacility[] = [];
              for (const item of items) {
                const elLat = Number(item.lat);
                const elLng = Number(item.lon);
                if (Number.isNaN(elLat) || Number.isNaN(elLng)) continue;
                const dist = haversineDistanceMeters(targetLat, targetLng, elLat, elLng);
                if (dist > radiusMeters) continue;
                out.push({
                  id: `nom_${item.osm_type || "poi"}_${item.osm_id || item.place_id}`,
                  name:
                    item.name ||
                    String(item.display_name || "").split(",")[0] ||
                    term.replace(/\b\w/g, (c) => c.toUpperCase()),
                  category: cat,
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
              return out;
            })
          ),
        ]);

        const mapped: PitstopFacility[] = [];
        if (osmJson && Array.isArray(osmJson.elements)) {
          for (const el of osmJson.elements) {
            const elLat = typeof el.lat === "number" ? el.lat : el.center?.lat;
            const elLng = typeof el.lon === "number" ? el.lon : el.center?.lon;
            if (typeof elLat !== "number" || typeof elLng !== "number") continue;
            const tags = el.tags || {};
            const detectedCat =
              catToUse !== "all" ? catToUse : mapOsmTagsToCategory(tags);
            const dist = haversineDistanceMeters(targetLat, targetLng, elLat, elLng);
            if (dist > radiusMeters) continue;
            const feeRaw = String(tags.fee || "").toLowerCase();
            mapped.push({
              id: `osm_${el.type || "node"}_${el.id}`,
              name:
                tags.name ||
                tags.brand ||
                tags.operator ||
                detectedCat.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
              category: detectedCat,
              lat: elLat,
              lng: elLng,
              distanceMeters: dist,
              estimatedDetourMinutes: estimateDetourMinutes(dist),
              address: tags["addr:street"] || tags["addr:full"] || "",
              openingHours: tags.opening_hours || undefined,
              accessible:
                tags.wheelchair === "yes" ? true : tags.wheelchair === "no" ? false : null,
              costType: feeRaw === "no" ? "free" : feeRaw === "yes" ? "paid" : "unknown",
              amenities: [],
              sourceAttribution: "OpenStreetMap Overpass",
              verificationStatus: "osm_reported",
            });
          }
        }

        let nomSucceeded = false;
        for (const res of nomBatches) {
          if (res.status === "fulfilled") {
            nomSucceeded = true;
            for (const item of res.value) {
              const dup = mapped.some(
                (m) => haversineDistanceMeters(m.lat, m.lng, item.lat, item.lng) < 55
              );
              if (!dup) mapped.push(item);
            }
          }
        }

        if ((osmJson && Array.isArray(osmJson.elements)) || nomSucceeded) {
          resolvedCenter = { lat: targetLat, lng: targetLng, label: targetLabel };
          loadedFacilities = rankPitstopFacilities(mapped, {
            categoryFilter: catToUse,
            maxDetourMeters: radiusMeters,
            accessibleRequired: accessibleOnly,
          }).slice(0, 60);
          providerOk = true;
          serverFailed = false;
        }
      }

      setHasSearchedOnce(true);
      if (serverFailed && loadedFacilities.length === 0) {
        setError("Unable to reach OpenStreetMap right now. Please try again.");
      } else {
        setCenter([resolvedCenter.lat, resolvedCenter.lng]);
        setCenterLabel(resolvedCenter.label);
        setFacilities(loadedFacilities);
        if (!providerOk) {
          setProviderWarning(
            "OpenStreetMap providers were slow — try again or expand radius."
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError("Network issue contacting Pitstop search.");
    } finally {
      if (searchAbortRef.current === controller) {
        setIsSearching(false);
      }
    }
  };

  // Auto-detect user's REAL live GPS coordinates on open (never defaults to Delhi!)
  useEffect(() => {
    if (didAutoGpsRef.current) return;
    didAutoGpsRef.current = true;

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setCenter([coords.lat, coords.lng]);
          setCenterLabel("Your Live Location");
          void executeSearch({
            coords,
            labelOverride: "Your Live Location",
            overrideCategory: initialCategory,
          });
        },
        () => {
          // Wait cleanly for user to search their street/colony/square if GPS is blocked
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced street / colony / square / town place autocomplete
  useEffect(() => {
    if (suppressNextAutocompleteRef.current) {
      suppressNextAutocompleteRef.current = false;
      return;
    }

    const q = queryText.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoadingSuggestions(true);
      try {
        const token = await user.getIdToken();
        const bias = center
          ? `&lat=${encodeURIComponent(center[0])}&lng=${encodeURIComponent(center[1])}`
          : "";
        const res = await fetch(
          `/api/pitstop/autocomplete?q=${encodeURIComponent(q)}${bias}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
          setShowSuggestions(true);
        }
      } catch {
        // Ignore transient suggestion failures
      } finally {
        setIsLoadingSuggestions(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [queryText, user, center]);

  const handleUseLiveGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Live GPS unavailable in this browser. Search your street or town above.");
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        suppressNextAutocompleteRef.current = true;
        setQueryText("");
        setShowSuggestions(false);
        setCenter([coords.lat, coords.lng]);
        setCenterLabel("Your Live Location");
        void executeSearch({ coords, labelOverride: "Your Live Location" });
      },
      () => setError("GPS permission denied. Type your street, colony, or town above instead.")
    );
  };

  const handlePickSuggestion = (sug: PlaceSuggestion) => {
    suppressNextAutocompleteRef.current = true;
    const label = sug.subtitle ? `${sug.title}, ${sug.subtitle}` : sug.title;
    setQueryText(label);
    setShowSuggestions(false);
    setSuggestions([]);
    setCenter([sug.lat, sug.lng]);
    setCenterLabel(sug.title);
    void executeSearch({
      coords: { lat: sug.lat, lng: sug.lng },
      labelOverride: sug.title,
    });
  };

  const handleSelectCategory = (nextCat: PitstopCategory | "all") => {
    setCategory(nextCat);
    if (center) {
      void executeSearch({
        coords: { lat: center[0], lng: center[1] },
        labelOverride: centerLabel,
        overrideCategory: nextCat,
      });
    } else if (queryText.trim()) {
      void executeSearch({ overrideCategory: nextCat });
    }
  };

  const handleSelectRadius = (nextRadiusKm: string) => {
    setRadiusKm(nextRadiusKm);
    if (center) {
      void executeSearch({
        coords: { lat: center[0], lng: center[1] },
        labelOverride: centerLabel,
        overrideRadiusKm: nextRadiusKm,
      });
    } else if (queryText.trim()) {
      void executeSearch({ overrideRadiusKm: nextRadiusKm });
    }
  };

  const handleVerifyFacility = async (fac: PitstopFacility) => {
    if (verifyingId) return;
    setVerifyingId(fac.id);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/pitstop/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          facilityId: fac.id,
          facilityName: fac.name,
          category: fac.category,
          lat: fac.lat,
          lng: fac.lng,
          exists: true,
          isOpen: true,
          accessibleConfirmed: fac.accessible === true,
          isFree: fac.costType === "free",
        }),
      });
      if (res.ok) {
        setVerifiedIdSuccess(fac.id);
      } else {
        const data = await res.json().catch(() => null);
        setError(data?.error || "Could not submit open verification right now.");
      }
    } catch {
      setError("Network issue confirming facility status.");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleOpenOnMap = (fac: PitstopFacility) => {
    setFocusedFacility({ id: fac.id, lat: fac.lat, lng: fac.lng });
    if (viewMode === "list") setViewMode("both");
    mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleAddCommunityReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commName.trim() || !center) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/pitstop/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          facilityId: `comm_${Date.now()}`,
          facilityName: commName.trim(),
          category: commCat,
          lat: center[0],
          lng: center[1],
          exists: true,
          isOpen: true,
          accessibleConfirmed: commAccessible,
          isFree: commFree,
        }),
      });
      if (!res.ok) {
        setError("Failed saving community stop report.");
        return;
      }
      setCommName("");
      setShowAddCommunity(false);
      void executeSearch({
        coords: { lat: center[0], lng: center[1] },
        labelOverride: centerLabel,
      });
    } catch {
      setError("Network issue adding community facility.");
    }
  };

  const activeCategoryLabel =
    category === "all"
      ? "Essential Stops"
      : PITSTOP_CATEGORY_META[category]?.label || "Essential Stops";

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Search Box + Live Street/Colony/Square Autocomplete */}
      <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
              {activeCategoryLabel}{" "}
              {centerLabel ? `near ${centerLabel}` : "Finder"}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Search any street, colony, chhak/square, or town — or tap Live GPS to load stops in your selected radius.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1 self-start">
            {(["both", "map", "list"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  viewMode === m
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
                    : "text-zinc-500"
                }`}
              >
                {m === "both" ? "Map & List" : m}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setShowSuggestions(false);
            if (suggestions.length > 0 && !center) {
              handlePickSuggestion(suggestions[0]);
            } else {
              void executeSearch();
            }
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={queryText}
              onFocus={() => {
                if (suggestions.length > 0) setShowSuggestions(true);
              }}
              onChange={(e) => {
                setQueryText(e.target.value);
              }}
              placeholder="Search any street, colony, square, or town..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-sm outline-none focus:border-emerald-500"
            />
            {queryText && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQueryText("");
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                className="absolute right-2.5 top-2.5 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Autocomplete Suggestions Dropdown */}
            {showSuggestions && (suggestions.length > 0 || isLoadingSuggestions) && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden max-h-72 overflow-y-auto">
                {isLoadingSuggestions && suggestions.length === 0 ? (
                  <div className="p-3 text-xs text-zinc-500 flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Finding streets &amp; landmarks...
                  </div>
                ) : (
                  suggestions.map((sug) => (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => handlePickSuggestion(sug)}
                      className="w-full text-left px-4 py-2.5 hover:bg-emerald-500/10 border-b last:border-b-0 border-zinc-100 dark:border-white/5 flex items-start gap-2.5 transition-colors"
                    >
                      <MapPin className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                          {sug.title}
                        </p>
                        {sug.subtitle && (
                          <p className="text-xs text-zinc-500 truncate">{sug.subtitle}</p>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleUseLiveGps}
            className="px-4 py-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-500/20"
          >
            <LocateFixed className="h-4 w-4" /> Live GPS
          </button>

          <button
            type="submit"
            disabled={isSearching || !queryText.trim()}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </button>
        </form>

        {/* Quick Radius Chips + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-500 mr-1">Radius:</span>
            {["1", "2", "5", "10", "15"].map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => handleSelectRadius(km)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                  radiusKm === km
                    ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-transparent"
                    : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300"
                }`}
              >
                {km} km
              </button>
            ))}

            {itineraryLocations.slice(0, 2).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => {
                  setQueryText(loc);
                  void executeSearch({ queryOverride: loc });
                }}
                className="ml-1 px-3 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500/40"
              >
                {loc}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={accessibleOnly}
                onChange={(e) => setAccessibleOnly(e.target.checked)}
                className="rounded text-emerald-500"
              />
              <Accessibility className="h-4 w-4 text-sky-500" /> Wheelchair accessible only
            </label>
            <button
              type="button"
              onClick={() => handleSelectCategory("all")}
              className={`font-semibold ${
                category === "all"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              }`}
            >
              Show all stop types
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs font-medium text-rose-500">
            {error}
          </div>
        )}
        {providerWarning && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs font-medium text-amber-600 dark:text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {providerWarning}
          </div>
        )}
      </div>

      {/* Interactive Map */}
      {(viewMode === "map" || viewMode === "both") && (
        <div ref={mapSectionRef} className="relative">
          {isSearching && (
            <div className="absolute top-3 right-3 z-10 rounded-full bg-zinc-950/90 text-white px-3.5 py-1.5 text-xs font-bold flex items-center gap-2 shadow-lg border border-white/10">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" /> Finding {activeCategoryLabel.toLowerCase()}...
            </div>
          )}
          <PitstopLeafletMap
            center={center || DEFAULT_WORLD_VIEW}
            hasActiveLocation={Boolean(center)}
            radiusKm={Number(radiusKm) || 5}
            facilities={facilities}
            focusedFacility={focusedFacility}
          />
        </div>
      )}

      {/* Helpful empty helper if selected radius returned 0 */}
      {hasSearchedOnce && !isSearching && facilities.length === 0 && center && (
        <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-bold text-zinc-900 dark:text-white">
              No {activeCategoryLabel.toLowerCase()} mapped within {radiusKm} km of {centerLabel}.
            </p>
            <p className="text-xs text-zinc-500">
              Try expanding radius to 10 km or add a community stop so other travelers can see it.
            </p>
          </div>
          <div className="flex gap-2 shrink-0 self-start sm:self-auto">
            {Number(radiusKm) < 10 && (
              <button
                type="button"
                onClick={() => handleSelectRadius("10")}
                className="px-4 py-2 rounded-full bg-emerald-500 text-zinc-950 text-xs font-bold"
              >
                Search 10 km
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddCommunity(true)}
              className="px-4 py-2 rounded-full border border-zinc-300 dark:border-white/15 text-xs font-bold"
            >
              + Add Missing Stop
            </button>
          </div>
        </div>
      )}

      {/* Results List */}
      {(viewMode === "list" || viewMode === "both") && facilities.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-zinc-500">
              {facilities.length} {activeCategoryLabel} within {radiusKm} km
            </h3>
            <button
              type="button"
              onClick={() => setShowAddCommunity((v) => !v)}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              {showAddCommunity ? "Cancel" : "+ Report a missing stop here"}
            </button>
          </div>

          {facilities.map((fac) => {
            const meta =
              PITSTOP_CATEGORY_META[fac.category] || PITSTOP_CATEGORY_META.rest_area;
            const isSelected = focusedFacility?.id === fac.id;
            return (
              <div
                key={fac.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  isSelected
                    ? "border-emerald-500/60 bg-emerald-500/[0.05] dark:bg-emerald-950/20"
                    : "border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-200/80 dark:border-white/10 flex items-center justify-center shrink-0">
                      <PitstopVectorIcon
                        category={
                          fac.accessible === true && fac.category === "toilet"
                            ? "accessible_toilet"
                            : fac.category
                        }
                        className="h-8 w-8 text-zinc-800 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-bold text-sm text-zinc-900 dark:text-white">
                        {fac.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {meta.label} • {(fac.distanceMeters / 1000).toFixed(2)} km (~
                        {fac.estimatedDetourMinutes}m) • {fac.sourceAttribution}
                      </p>
                      {fac.staleWarning && (
                        <p className="text-[11px] text-amber-500 font-medium">
                          Reported over 30 days ago — verify on arrival.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenOnMap(fac)}
                      className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 hover:border-emerald-500/50 text-xs font-semibold flex items-center gap-1"
                    >
                      <MapPin className="h-3.5 w-3.5 text-emerald-500" /> View on Map
                    </button>
                    <button
                      type="button"
                      disabled={verifyingId === fac.id}
                      onClick={() => handleVerifyFacility(fac)}
                      className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 hover:border-emerald-500/50 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
                    >
                      {verifyingId === fac.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : verifiedIdSuccess === fac.id ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified
                        </>
                      ) : (
                        <>
                          <ThumbsUp className="h-3.5 w-3.5" /> Confirm Open
                        </>
                      )}
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${fac.lat},${fac.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Directions
                    </a>
                  </div>
                </div>

                {isSelected && (
                  <div className="rounded-xl bg-zinc-50 dark:bg-black/40 border border-zinc-200/80 dark:border-white/10 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300 space-y-1">
                    {fac.address && (
                      <p>
                        <span className="font-bold">Address:</span> {fac.address}
                      </p>
                    )}
                    <p>
                      <span className="font-bold">Coordinates:</span>{" "}
                      {fac.lat.toFixed(5)}, {fac.lng.toFixed(5)}
                      {fac.openingHours ? ` • Hours: ${fac.openingHours}` : ""}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAddCommunity && center && (
        <form
          onSubmit={handleAddCommunityReport}
          className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950 p-4 flex flex-wrap gap-2 items-center"
        >
          <input
            type="text"
            required
            placeholder="Facility name (e.g. IndianOil Petrol Pump)"
            value={commName}
            onChange={(e) => setCommName(e.target.value)}
            className="flex-1 min-w-[200px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
          />
          <select
            value={commCat}
            onChange={(e) => setCommCat(e.target.value as PitstopCategory)}
            className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
          >
            {PITSTOP_CATEGORIES_LIST.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <label className="text-xs flex items-center gap-1">
            <input
              type="checkbox"
              checked={commAccessible}
              onChange={(e) => setCommAccessible(e.target.checked)}
            />
            Accessible
          </label>
          <label className="text-xs flex items-center gap-1">
            <input
              type="checkbox"
              checked={commFree}
              onChange={(e) => setCommFree(e.target.checked)}
            />
            Free
          </label>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold"
          >
            Submit
          </button>
        </form>
      )}

      {/* MakeMyTrip-Inspired Category Picker Cards */}
      <div className="space-y-4 pt-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {HERO_CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectCategory(item.id)}
                className={`group rounded-2xl p-5 flex flex-col items-center justify-center gap-2.5 border transition-all text-center ${
                  active
                    ? "bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-500 shadow-md"
                    : "bg-white dark:bg-zinc-950/90 border-zinc-200 dark:border-white/10 hover:border-emerald-500/40 hover:-translate-y-0.5 shadow-sm"
                }`}
              >
                <PitstopVectorIcon
                  category={item.id}
                  className="h-12 w-12 text-zinc-800 dark:text-zinc-100 group-hover:scale-105 transition-transform"
                />
                <span className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-5 sm:p-6 shadow-sm">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4">
            {SECONDARY_CATEGORIES.map((catId) => {
              const meta = PITSTOP_CATEGORY_META[catId];
              const active = category === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => handleSelectCategory(catId)}
                  className={`group flex flex-col items-center text-center gap-2 rounded-2xl p-2.5 transition-all ${
                    active
                      ? "bg-emerald-500/10 ring-1 ring-emerald-500/50"
                      : "hover:bg-zinc-50 dark:hover:bg-white/5"
                  }`}
                >
                  <PitstopVectorIcon
                    category={catId}
                    className="h-9 w-9 text-zinc-800 dark:text-zinc-100 group-hover:scale-105 transition-transform"
                  />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 leading-tight">
                    {meta.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
