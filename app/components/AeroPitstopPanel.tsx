"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { User as FirebaseUser } from "firebase/auth";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../lib/firebase";
import { PitstopCategory, PitstopFacility } from "../lib/adaptiveTypes";
import {
  PITSTOP_CATEGORIES_LIST,
  PITSTOP_CATEGORY_META,
} from "../lib/pitstopMeta";
import PitstopVectorIcon from "./PitstopVectorIcon";
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ThumbsUp,
} from "lucide-react";

const PitstopLeafletMap = dynamic(() => import("./PitstopLeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[400px] rounded-3xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-xs text-zinc-500">
      Loading interactive map...
    </div>
  ),
});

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

const DEFAULT_MAP_CENTER: [number, number] = [20.5937, 78.9629];

export default function AeroPitstopPanel({
  user,
  tripTitle,
  itineraryLocations,
  defaultAccessibleOnly = false,
  initialCategory = "all",
}: {
  user: FirebaseUser;
  tripTitle: string;
  itineraryLocations: string[];
  defaultAccessibleOnly?: boolean;
  initialCategory?: PitstopCategory | "all";
}) {
  const cleanedInitial = (itineraryLocations[0] || tripTitle || "")
    .replace(/\b(trip|tour|vacation|holiday|boys|girls|family|adventure|202\d)\b/gi, "")
    .trim();

  const [queryText, setQueryText] = useState(cleanedInitial);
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

  const [showAddCommunity, setShowAddCommunity] = useState(false);
  const [commName, setCommName] = useState("");
  const [commCat, setCommCat] = useState<PitstopCategory>("toilet");
  const [commAccessible, setCommAccessible] = useState(false);
  const [commFree, setCommFree] = useState(true);

  const didAutoLocateRef = useRef(false);

  const executeSearch = async (options?: {
    coords?: { lat: number; lng: number };
    queryOverride?: string;
    overrideCategory?: PitstopCategory | "all";
    overrideRadiusKm?: string;
  }) => {
    const catToUse = options?.overrideCategory ?? category;
    const radToUse = options?.overrideRadiusKm ?? radiusKm;
    const coords = options?.coords;
    const textToUse = (options?.queryOverride ?? queryText).trim();

    if (!coords && !textToUse) {
      setError("Allow location access or type a city/area name above to load stops.");
      return;
    }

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

      const res = await fetch(`/api/pitstop/search?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setHasSearchedOnce(true);
      if (!res.ok) {
        setError(data.error || "Unable to search nearby facilities.");
      } else {
        setCenter([data.center.lat, data.center.lng]);
        setCenterLabel(data.center.label || textToUse || "Your Area");
        setFacilities(data.facilities || []);
        if (!data.externalProviderAvailable) {
          setProviderWarning(
            "OpenStreetMap Overpass is busy right now — try again shortly or expand radius."
          );
        }
      }
    } catch {
      setError("Network issue contacting Pitstop search.");
    } finally {
      setIsSearching(false);
    }
  };

  // Auto-locate user's GPS on mount so clicking Restrooms / Fuel Pumps from Dashboard immediately opens centered map!
  useEffect(() => {
    if (didAutoLocateRef.current) return;
    didAutoLocateRef.current = true;

    const fallbackCity = cleanedInitial;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setCenter([coords.lat, coords.lng]);
          setCenterLabel("Your Current Location");
          void executeSearch({ coords, overrideCategory: initialCategory });
        },
        () => {
          if (fallbackCity) {
            void executeSearch({
              queryOverride: fallbackCity,
              overrideCategory: initialCategory,
            });
          }
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
      );
    } else if (fallbackCity) {
      void executeSearch({
        queryOverride: fallbackCity,
        overrideCategory: initialCategory,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Also sync trip city later if user hadn't entered one yet and GPS wasn't centered
  useEffect(() => {
    if (!queryText && cleanedInitial) {
      setQueryText(cleanedInitial);
      if (!center && !isSearching) {
        void executeSearch({
          queryOverride: cleanedInitial,
          overrideCategory: category,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanedInitial]);

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Location access unavailable; enter a city or landmark manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCenter([coords.lat, coords.lng]);
        setCenterLabel("Your Current Location");
        void executeSearch({ coords });
      },
      () => setError("Location permission declined. Type your city or area name to search.")
    );
  };

  const handleSelectCategory = (nextCat: PitstopCategory | "all") => {
    setCategory(nextCat);
    if (center) {
      void executeSearch({
        coords: { lat: center[0], lng: center[1] },
        overrideCategory: nextCat,
      });
    } else if (queryText.trim()) {
      void executeSearch({ overrideCategory: nextCat });
    } else {
      handleUseCurrentGps();
    }
  };

  const handleVerifyFacility = async (fac: PitstopFacility) => {
    try {
      await addDoc(collection(db, "pitstop_reports"), {
        facilityId: fac.id,
        facilityName: fac.name,
        category: fac.category,
        lat: fac.lat,
        lng: fac.lng,
        exists: true,
        isOpen: true,
        accessibleConfirmed: fac.accessible === true,
        isFree: fac.costType === "free",
        reporterUid: user.uid,
        createdAt: new Date().toISOString(),
      });
      setVerifiedIdSuccess(fac.id);
    } catch (err) {
      console.error("Failed verifying facility:", err);
    }
  };

  const handleAddCommunityReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commName.trim() || !center) return;
    try {
      await addDoc(collection(db, "pitstop_reports"), {
        facilityId: `comm_${Date.now()}`,
        facilityName: commName.trim(),
        category: commCat,
        lat: center[0],
        lng: center[1],
        exists: true,
        isOpen: true,
        accessibleConfirmed: commAccessible,
        isFree: commFree,
        reporterUid: user.uid,
        createdAt: new Date().toISOString(),
      });
      setCommName("");
      setShowAddCommunity(false);
      void executeSearch({ coords: { lat: center[0], lng: center[1] } });
    } catch (err) {
      console.error("Failed adding community pitstop:", err);
    }
  };

  const activeCategoryLabel =
    category === "all"
      ? "Essential Stops"
      : PITSTOP_CATEGORY_META[category]?.label || "Essential Stops";

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Clean Search Bar + View Switcher */}
      <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
              {activeCategoryLabel} {centerLabel ? `near ${centerLabel}` : "Nearby"}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Tap any category icon below to view verified nearby stops and walking directions on the map.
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
            void executeSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search city, area, station, or landmark (e.g. Connaught Place, Delhi)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            aria-label="Search detour radius"
            className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-medium"
          >
            <option value="2">Within 2 km</option>
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
            <option value="15">Within 15 km</option>
          </select>
          <button
            type="button"
            onClick={handleUseCurrentGps}
            className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-sm font-medium flex items-center justify-center gap-1.5 hover:border-emerald-500/40"
          >
            <MapPin className="h-4 w-4 text-emerald-500" /> Use My GPS
          </button>
          <button
            type="submit"
            disabled={isSearching || !queryText.trim()}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={accessibleOnly}
              onChange={(e) => setAccessibleOnly(e.target.checked)}
              className="rounded text-emerald-500"
            />
            <Accessibility className="h-4 w-4 text-sky-500" /> Wheelchair / accessible friendly only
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
            Show all stop categories
          </button>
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

      {/* Live Map Always Accessible Right Upfront */}
      {(viewMode === "map" || viewMode === "both") && (
        <div className="relative">
          {isSearching && (
            <div className="absolute top-3 right-3 z-10 rounded-full bg-zinc-950/90 text-white px-3.5 py-1.5 text-xs font-bold flex items-center gap-2 shadow-lg border border-white/10">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" /> Finding {activeCategoryLabel.toLowerCase()}...
            </div>
          )}
          <PitstopLeafletMap
            center={center || DEFAULT_MAP_CENTER}
            hasActiveLocation={Boolean(center)}
            facilities={facilities}
          />
        </div>
      )}

      {/* Empty Search Fallback Helper */}
      {hasSearchedOnce && !isSearching && facilities.length === 0 && center && (
        <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-bold text-zinc-900 dark:text-white">
              No {activeCategoryLabel.toLowerCase()} mapped on OpenStreetMap within {radiusKm} km.
            </p>
            <p className="text-xs text-zinc-500">
              Try expanding your search radius or checking another nearby landmark.
            </p>
          </div>
          {Number(radiusKm) < 15 && (
            <button
              type="button"
              onClick={() => {
                setRadiusKm("15");
                void executeSearch({
                  coords: { lat: center[0], lng: center[1] },
                  overrideRadiusKm: "15",
                });
              }}
              className="px-4 py-2 rounded-full bg-emerald-500 text-zinc-950 text-xs font-bold shrink-0 self-start sm:self-auto"
            >
              Expand to 15 km
            </button>
          )}
        </div>
      )}

      {/* Results List */}
      {(viewMode === "list" || viewMode === "both") && facilities.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-zinc-500">
              {facilities.length} {activeCategoryLabel} Found
            </h3>
            <button
              type="button"
              onClick={() => setShowAddCommunity((v) => !v)}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              {showAddCommunity ? "Cancel" : "+ Add unlisted stop here"}
            </button>
          </div>

          {facilities.map((fac) => {
            const meta =
              PITSTOP_CATEGORY_META[fac.category] || PITSTOP_CATEGORY_META.rest_area;
            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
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
                      {fac.estimatedDetourMinutes}m detour) • {fac.sourceAttribution}
                    </p>
                    {fac.staleWarning && (
                      <p className="text-[11px] text-amber-500 font-medium">
                        Reported over 30 days ago — verify on arrival.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleVerifyFacility(fac)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-medium flex items-center gap-1"
                  >
                    {verifiedIdSuccess === fac.id ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified
                      </>
                    ) : (
                      <>
                        <ThumbsUp className="h-3.5 w-3.5" /> Open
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
