"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User as FirebaseUser } from "firebase/auth";
import AeroReadyPanel from "./AeroReadyPanel";
import { FeasibilityReport } from "../lib/adaptiveTypes";
import {
  getDateStrInTimeZone,
  getTripLifecycleMode,
  parseTimeToMinutes,
  TripLifecycleMode,
} from "../lib/timezone";
import {
  BatteryLow,
  Calendar,
  CloudSun,
  CreditCard,
  FolderLock,
  Hotel,
  MapPin,
  MessageSquare,
  Navigation,
  Plane,
  Radio,
  ShieldAlert,
  Ticket,
  Utensils,
} from "lucide-react";

export interface NowActivity {
  id: string;
  title: string;
  type: string;
  date: string;
  time: string;
  location?: string;
  notes?: string;
  trackingNumber?: string;
}

export default function AeroNowView({
  tripId,
  tripTitle,
  startDate,
  endDate,
  timeZone,
  user,
  members,
  memberNames,
  memberAvatars,
  activities,
  vaultDocCount,
  uncheckedPackingCount,
  realityReport,
  lowPowerMode,
  onToggleLowPower,
  onOpenVault,
  onOpenRealityCheck,
  onOpenAddActivity,
  onOpenRescue,
  onOpenOfflineCapsule,
  activeDisruptionCount = 0,
  isOnline = true,
}: {
  tripId: string;
  tripTitle: string;
  startDate: string;
  endDate: string;
  timeZone?: string;
  user: FirebaseUser;
  members: string[];
  memberNames: Record<string, string>;
  memberAvatars?: Record<string, string>;
  activities: NowActivity[];
  vaultDocCount: number;
  uncheckedPackingCount: number;
  realityReport?: FeasibilityReport;
  lowPowerMode: boolean;
  onToggleLowPower: () => void;
  onOpenVault: () => void;
  onOpenRealityCheck?: () => void;
  onOpenAddActivity: () => void;
  onOpenRescue?: () => void;
  onOpenOfflineCapsule?: () => void;
  activeDisruptionCount?: number;
  isOnline?: boolean;
}) {
  const [overrideMode, setOverrideMode] = useState<TripLifecycleMode | null>(null);
  const [weatherInfo, setWeatherInfo] = useState<string | null>(null);
  const [weatherStatus, setWeatherStatus] = useState<"idle" | "loaded" | "unavailable">(
    "idle"
  );

  const autoMode = getTripLifecycleMode({ startDate, endDate, timeZone });
  const activeMode = getTripLifecycleMode({
    startDate,
    endDate,
    timeZone,
    overrideMode,
  });

  const todayStr = getDateStrInTimeZone(timeZone);

  // Compute Day X of Y
  const computeDayCounter = () => {
    if (!startDate || !endDate) return null;
    const s = new Date(startDate);
    const e = new Date(endDate);
    const t = new Date(todayStr);
    const totalDays = Math.max(
      1,
      Math.round((e.getTime() - s.getTime()) / 86400000) + 1
    );
    const currentDay = Math.round((t.getTime() - s.getTime()) / 86400000) + 1;
    return {
      currentDay: Math.max(1, Math.min(totalDays, currentDay)),
      totalDays,
      daysUntilStart: Math.round((s.getTime() - t.getTime()) / 86400000),
    };
  };
  const dayStats = computeDayCounter();

  // Sort activities chronologically and select next actionable event
  const sortedActivities = [...activities].sort((a, b) => {
    const dCmp = (a.date || "").localeCompare(b.date || "");
    if (dCmp !== 0) return dCmp;
    return (parseTimeToMinutes(a.time) ?? 9999) - (parseTimeToMinutes(b.time) ?? 9999);
  });

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const nextIndex = sortedActivities.findIndex((act) => {
    if (!act.date) return false;
    if (act.date > todayStr) return true;
    if (act.date === todayStr) {
      const m = parseTimeToMinutes(act.time);
      return m === null || m >= nowMinutes - 30;
    }
    return false;
  });

  const nextActivity =
    nextIndex >= 0 ? sortedActivities[nextIndex] : sortedActivities[0] || null;
  const followingActivity =
    nextIndex >= 0 && nextIndex + 1 < sortedActivities.length
      ? sortedActivities[nextIndex + 1]
      : null;

  // Fetch live weather gently (skipped when Low-Power Mode is active)
  const cleanWeatherCity = (tripTitle || "")
    .replace(/\b(trip|tour|vacation|holiday|boys|girls|family|adventure|202\d)\b/gi, "")
    .trim();

  useEffect(() => {
    if (lowPowerMode || !cleanWeatherCity) return;
    let cancelled = false;

    fetch(`/api/weather?city=${encodeURIComponent(cleanWeatherCity)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data) && data.length > 0) {
          const item = data[0];
          const temp = Math.round(item?.main?.temp ?? 0);
          const desc = item?.weather?.[0]?.main || "Clear";
          setWeatherInfo(`${cleanWeatherCity}: ${temp}°C • ${desc}`);
          setWeatherStatus("loaded");
        } else {
          setWeatherStatus("unavailable");
        }
      })
      .catch(() => {
        if (!cancelled) setWeatherStatus("unavailable");
      });

    return () => {
      cancelled = true;
    };
  }, [cleanWeatherCity, lowPowerMode]);

  const computeDepartureText = () => {
    if (!nextActivity?.date) return "Schedule pending";
    if (nextActivity.date > todayStr) {
      const diff = Math.round(
        (new Date(nextActivity.date).getTime() - new Date(todayStr).getTime()) /
          86400000
      );
      return diff === 1 ? `Tomorrow • ${nextActivity.time}` : `In ${diff} days • ${nextActivity.time}`;
    }
    const mins = parseTimeToMinutes(nextActivity.time);
    if (mins === null) return `Today • ${nextActivity.time}`;
    const diffMins = mins - nowMinutes;
    if (diffMins <= 0) return `Happening now (${nextActivity.time})`;
    if (diffMins < 60) return `In ${diffMins} min`;
    const hrs = Math.floor(diffMins / 60);
    const rem = diffMins % 60;
    return `In ${hrs}h ${rem}m`;
  };

  const renderContextActions = () => {
    if (!nextActivity) return null;
    const type = nextActivity.type?.toLowerCase();
    const mapsUrl = nextActivity.location
      ? `https://maps.google.com/?q=${encodeURIComponent(nextActivity.location)}`
      : null;

    return (
      <div className="flex flex-wrap gap-2.5 pt-4 border-t border-zinc-200/80 dark:border-white/10">
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider transition-colors"
          >
            <Navigation className="h-3.5 w-3.5" />
            {type === "hotel"
              ? "Navigate to Hotel"
              : type === "flight"
              ? "Airport / Station"
              : "Navigate"}
          </a>
        )}
        <button
          type="button"
          onClick={onOpenVault}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold border border-zinc-200 dark:border-white/10 transition-colors"
        >
          <Ticket className="h-3.5 w-3.5 text-emerald-500" />
          {type === "hotel"
            ? "Check Reservation"
            : type === "flight"
            ? "View Ticket"
            : "Trip Docs"}
        </button>
        <Link
          href="/expenses"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold border border-zinc-200 dark:border-white/10 transition-colors"
        >
          <CreditCard className="h-3.5 w-3.5 text-emerald-500" /> Add Expense
        </Link>
        <Link
          href={`/chat/${tripId}`}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold border border-zinc-200 dark:border-white/10 transition-colors"
        >
          <MessageSquare className="h-3.5 w-3.5 text-emerald-500" /> Crew Chat
        </Link>
        {onOpenRescue && (
          <button
            type="button"
            onClick={onOpenRescue}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-500/25 transition-colors"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Report Delay
          </button>
        )}
        {onOpenOfflineCapsule && (
          <button
            type="button"
            onClick={onOpenOfflineCapsule}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold border border-zinc-200 dark:border-white/10 transition-colors"
          >
            Offline Capsule
          </button>
        )}
      </div>
    );
  };

  const criticalCount = realityReport
    ? realityReport.issues.filter((i) => i.severity === "critical").length
    : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Mode & Low-Power Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-widest">
            <Radio className="h-3 w-3" />
            {activeMode === "active"
              ? dayStats
                ? `Live • Day ${dayStats.currentDay} of ${dayStats.totalDays}`
                : "Live Execution Mode"
              : activeMode === "pre_trip"
              ? dayStats && dayStats.daysUntilStart > 0
                ? `Pre-Trip • T-${dayStats.daysUntilStart}d`
                : "Pre-Trip Planning"
              : "Post-Trip Recap"}
          </span>

          <button
            type="button"
            onClick={() =>
              setOverrideMode((prev) =>
                prev === "active" ? null : "active"
              )
            }
            className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-zinc-200 dark:border-white/10 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            {overrideMode === "active"
              ? `Auto (${autoMode.replace("_", "-")})`
              : "Preview Live View"}
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleLowPower}
          aria-pressed={lowPowerMode}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${
            lowPowerMode
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
              : "bg-zinc-100 dark:bg-zinc-900 text-zinc-500 border-zinc-200 dark:border-white/10"
          }`}
        >
          <BatteryLow className="h-3.5 w-3.5" />
          Low-Power: {lowPowerMode ? "ON" : "OFF"}
        </button>
      </div>

      {/* Contextual Rescue Disruption Banner */}
      {activeDisruptionCount > 0 && onOpenRescue && (
        <div className="rounded-3xl border border-rose-500/35 bg-rose-500/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-rose-600 dark:text-rose-400">
                Active Disruption Alert ({activeDisruptionCount})
              </p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                Recovery proposals are ready for group approval inside AERO Rescue.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenRescue}
            className="px-4 py-2 rounded-full bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest shrink-0 self-start sm:self-auto"
          >
            Open Rescue Center
          </button>
        </div>
      )}

      {!isOnline && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>You are offline — showing downloaded state. Changes stay local until sync.</span>
          {onOpenOfflineCapsule && (
            <button
              type="button"
              onClick={onOpenOfflineCapsule}
              className="underline font-bold"
            >
              Offline Capsule
            </button>
          )}
        </div>
      )}

      {/* Next Activity Hero Card */}
      {nextActivity ? (
        <div
          className={`rounded-3xl bg-white/90 dark:bg-zinc-950/90 border border-zinc-200 dark:border-white/10 p-6 sm:p-8 shadow-sm ${
            lowPowerMode ? "" : "backdrop-blur-xl"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                Up Next • {computeDepartureText()}
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
                {nextActivity.title}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                  {nextActivity.date} • {nextActivity.time}
                </span>
                {nextActivity.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                    {nextActivity.location}
                  </span>
                )}
                {nextActivity.trackingNumber && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-bold">
                    Ref: {nextActivity.trackingNumber}
                  </span>
                )}
              </div>
              {nextActivity.notes && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                  {nextActivity.notes}
                </p>
              )}
            </div>

            <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              {nextActivity.type === "flight" ? (
                <Plane className="h-5 w-5" />
              ) : nextActivity.type === "hotel" ? (
                <Hotel className="h-5 w-5" />
              ) : nextActivity.type === "food" ? (
                <Utensils className="h-5 w-5" />
              ) : (
                <MapPin className="h-5 w-5" />
              )}
            </div>
          </div>

          {renderContextActions()}
        </div>
      ) : (
        <div className="rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-8 text-center space-y-3">
          <Calendar className="h-8 w-8 text-zinc-400 mx-auto" />
          <h3 className="text-xl font-black text-zinc-900 dark:text-white">
            No scheduled events yet
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Add your first flight, hotel, or sightseeing stop to activate live departure countdowns.
          </p>
          <button
            type="button"
            onClick={onOpenAddActivity}
            className="px-6 py-2.5 rounded-full bg-emerald-500 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest"
          >
            Add First Activity
          </button>
        </div>
      )}

      {/* Quick Status Strip: Weather, Feasibility, Vault, Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5">
            <CloudSun className="h-3.5 w-3.5 text-emerald-500" /> Weather
          </p>
          <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1.5 truncate">
            {lowPowerMode
              ? "Paused (Low-Power)"
              : weatherStatus === "loaded" && weatherInfo
              ? weatherInfo
              : weatherStatus === "unavailable"
              ? "Forecast unavailable"
              : "Checking..."}
          </p>
        </div>

        {realityReport && onOpenRealityCheck && (
        <button
          type="button"
          onClick={onOpenRealityCheck}
          className="text-left rounded-2xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 hover:border-emerald-500/40 p-4 transition-colors"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-emerald-500" /> Reality Check
          </p>
          <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1.5">
            {realityReport.score}/100
            {criticalCount > 0 && (
              <span className="text-rose-500 ml-2">({criticalCount} critical)</span>
            )}
          </p>
        </button>
        )}

        <button
          type="button"
          onClick={onOpenVault}
          className="text-left rounded-2xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 hover:border-emerald-500/40 p-4 transition-colors"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5">
            <FolderLock className="h-3.5 w-3.5 text-emerald-500" /> Travel Vault
          </p>
          <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1.5">
            {vaultDocCount} {vaultDocCount === 1 ? "document" : "documents"} stored
          </p>
        </button>

        <div className="rounded-2xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Bag Readiness
          </p>
          <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1.5">
            {uncheckedPackingCount === 0
              ? "All items packed"
              : `${uncheckedPackingCount} unchecked left`}
          </p>
        </div>
      </div>

      {/* Live Group Readiness Panel */}
      <AeroReadyPanel
        tripId={tripId}
        user={user}
        members={members}
        memberNames={memberNames}
        memberAvatars={memberAvatars}
        activity={nextActivity}
        nextActivityAfter={followingActivity}
      />
    </div>
  );
}
