"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { User as FirebaseUser } from "firebase/auth";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../lib/firebase";
import { PitstopCategory, PitstopFacility } from "../lib/adaptiveTypes";
import {
  PITSTOP_CATEGORIES_LIST,
  PITSTOP_CATEGORY_META,
} from "../lib/pitstopMeta";
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ThumbsUp,
} from "lucide-react";

const PitstopLeafletMap = dynamic(() => import("./PitstopLeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[380px] rounded-3xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-xs text-zinc-500">
      Loading facility map...
    </div>
  ),
});

export default function AeroPitstopPanel({
  user,
  tripTitle,
  itineraryLocations,
  defaultAccessibleOnly = false,
}: {
  user: FirebaseUser;
  tripTitle: string;
  itineraryLocations: string[];
  defaultAccessibleOnly?: boolean;
}) {
  const [queryText, setQueryText] = useState(
    itineraryLocations[0] || tripTitle || ""
  );
  const [category, setCategory] = useState<PitstopCategory | "all">("all");
  const [radiusKm, setRadiusKm] = useState("3");
  const [accessibleOnly, setAccessibleOnly] = useState(defaultAccessibleOnly);
  const [viewMode, setViewMode] = useState<"both" | "list" | "map">("both");

  const [isSearching, setIsSearching] = useState(false);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [facilities, setFacilities] = useState<PitstopFacility[]>([]);
  const [providerWarning, setProviderWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifiedIdSuccess, setVerifiedIdSuccess] = useState<string | null>(null);

  const [showAddCommunity, setShowAddCommunity] = useState(false);
  const [commName, setCommName] = useState("");
  const [commCat, setCommCat] = useState<PitstopCategory>("toilet");
  const [commAccessible, setCommAccessible] = useState(false);
  const [commFree, setCommFree] = useState(true);

  const executeSearch = async (options?: {
    coords?: { lat: number; lng: number };
    overrideCategory?: PitstopCategory | "all";
  }) => {
    if (isSearching) return;
    const catToUse = options?.overrideCategory ?? category;
    const coords = options?.coords;
    if (!coords && !queryText.trim()) {
      setError("Enter a city, landmark, or click 'Use GPS' to load nearby stops.");
      return;
    }

    setIsSearching(true);
    setError(null);
    setProviderWarning(null);
    try {
      const token = await user.getIdToken();
      const params = new URLSearchParams({
        radiusKm,
        category: catToUse,
        accessibleOnly: accessibleOnly ? "1" : "0",
      });
      if (coords) {
        params.set("lat", String(coords.lat));
        params.set("lng", String(coords.lng));
      } else {
        params.set("query", queryText.trim());
      }

      const res = await fetch(`/api/pitstop/search?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to search nearby facilities.");
      } else {
        setCenter([data.center.lat, data.center.lng]);
        setFacilities(data.facilities || []);
        if (!data.externalProviderAvailable) {
          setProviderWarning(
            "OpenStreetMap Overpass is temporarily unreachable — showing community-verified reports only."
          );
        }
      }
    } catch {
      setError("Network issue contacting Pitstop search.");
    } finally {
      setIsSearching(false);
    }
  };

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
        void executeSearch({ coords });
      },
      () => setError("Location permission declined. Search manually by area name.")
    );
  };

  const handleSelectChip = (nextCat: PitstopCategory | "all") => {
    setCategory(nextCat);
    if (center) {
      void executeSearch({
        coords: { lat: center[0], lng: center[1] },
        overrideCategory: nextCat,
      });
    } else if (queryText.trim()) {
      void executeSearch({ overrideCategory: nextCat });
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

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight flex items-center gap-2">
              <Compass className="h-6 w-6 text-emerald-500" /> AERO Pitstop — Essential Stops &amp; Symbols
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Tap any essential stop symbol below or search an area to view Toilets, Water, Pharmacies, ATMs, Charging, Luggage &amp; Medical pins on the map.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1 self-start">
            {(["both", "map", "list"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                  viewMode === m
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                    : "text-zinc-500"
                }`}
              >
                {m === "both" ? "Map + List" : m}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Symbol Chips Grid */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSelectChip("all")}
            className={`px-3 py-2 rounded-2xl text-xs font-black border transition-all flex items-center gap-1.5 ${
              category === "all"
                ? "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-sm"
                : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40"
            }`}
          >
            <span>🧭</span>
            <span>All Stops</span>
          </button>
          {PITSTOP_CATEGORIES_LIST.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectChip(cat.id)}
                className={`px-3 py-2 rounded-2xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                  active
                    ? "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-sm font-black"
                    : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40"
                }`}
              >
                <span aria-hidden="true">{cat.symbol}</span>
                <span>{cat.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input + Radius */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Area, city, hotel, or landmark..."
            className="sm:col-span-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm"
          />
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            aria-label="Search detour radius"
            className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-xs font-bold"
          >
            <option value="1">Max Detour: 1 km</option>
            <option value="3">Max Detour: 3 km</option>
            <option value="5">Max Detour: 5 km</option>
            <option value="10">Max Detour: 10 km</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={accessibleOnly}
                onChange={(e) => setAccessibleOnly(e.target.checked)}
                className="rounded text-emerald-500"
              />
              <Accessibility className="h-3.5 w-3.5 text-sky-500" />
              Accessible friendly only
            </label>

            {itineraryLocations.slice(0, 3).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setQueryText(loc)}
                className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500/40"
              >
                Near: {loc}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="px-3.5 py-2 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-[11px] font-bold flex items-center gap-1.5"
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-500" /> Use GPS
            </button>
            <button
              type="button"
              onClick={() => executeSearch()}
              disabled={isSearching || !queryText.trim()}
              className="px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSearching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              Find Pitstops
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs font-semibold text-rose-500">
            {error}
          </div>
        )}
        {providerWarning && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {providerWarning}
          </div>
        )}
      </div>

      {center && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowAddCommunity((v) => !v)}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            {showAddCommunity
              ? "Cancel community entry"
              : "+ Report an unlisted essential facility near here"}
          </button>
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
            placeholder="Facility name (e.g. Clean drinking tap near Gate 2)"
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
                {o.symbol} {o.label}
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
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase"
          >
            Submit Report
          </button>
        </form>
      )}

      {(viewMode === "map" || viewMode === "both") && center && (
        <PitstopLeafletMap center={center} facilities={facilities} />
      )}

      {(viewMode === "list" || viewMode === "both") && facilities.length > 0 && (
        <div className="space-y-3">
          {facilities.map((fac) => {
            const meta =
              PITSTOP_CATEGORY_META[fac.category] || PITSTOP_CATEGORY_META.rest_area;
            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="h-11 w-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border border-white/20 shadow-sm"
                    style={{ backgroundColor: `${meta.colorHex}20` }}
                    aria-hidden="true"
                  >
                    {fac.accessible === true && fac.category === "toilet"
                      ? "♿"
                      : meta.symbol}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        {meta.label}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-500">
                        {(fac.distanceMeters / 1000).toFixed(2)} km • ~{fac.estimatedDetourMinutes}m detour
                      </span>
                      {fac.accessible === true && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-500">
                          ♿ Accessible
                        </span>
                      )}
                      <span className="text-[10px] text-zinc-400">
                        Source: {fac.sourceAttribution}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-zinc-900 dark:text-white">
                      {fac.name}
                    </p>
                    {fac.staleWarning && (
                      <p className="text-[10px] text-amber-500 font-semibold">
                        Community verification over 30 days old — confirm on arrival.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleVerifyFacility(fac)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-[11px] font-bold flex items-center gap-1"
                  >
                    {verifiedIdSuccess === fac.id ? (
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
                    className="px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black flex items-center gap-1"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Navigate
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
