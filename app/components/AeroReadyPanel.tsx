"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { ActivityReadiness, ReadinessStatus } from "../lib/adaptiveTypes";
import { emitAeroEvent } from "../lib/events";
import { sendGroupNotification } from "../lib/notifications";
import { formatMinutesTo12Hour, parseTimeToMinutes } from "../lib/timezone";
import {
  AlertTriangle,
  Bell,
  Clock,
  MapPin,
  Navigation,
  Users,
} from "lucide-react";

const STATUS_OPTIONS: Array<{
  value: ReadinessStatus;
  label: string;
  delayMins: number;
  tone: string;
}> = [
  { value: "ready", label: "Ready", delayMins: 0, tone: "emerald" },
  { value: "at_meeting_point", label: "At Meeting Point", delayMins: 0, tone: "emerald" },
  { value: "getting_ready", label: "Getting Ready", delayMins: 5, tone: "sky" },
  { value: "need_5m", label: "Need 5 min", delayMins: 5, tone: "amber" },
  { value: "need_10m", label: "Need 10 min", delayMins: 10, tone: "amber" },
  { value: "need_15m", label: "Need 15 min", delayMins: 15, tone: "amber" },
  { value: "running_late", label: "Running Late", delayMins: 20, tone: "rose" },
  { value: "joining_separately", label: "Joining Separately", delayMins: 0, tone: "zinc" },
  { value: "not_participating", label: "Not Participating", delayMins: 0, tone: "zinc" },
];

export interface ReadyTargetActivity {
  id: string;
  title: string;
  date: string;
  time: string;
  location?: string;
}

export default function AeroReadyPanel({
  tripId,
  user,
  members,
  memberNames,
  memberAvatars,
  activity,
  nextActivityAfter,
}: {
  tripId: string;
  user: FirebaseUser;
  members: string[];
  memberNames: Record<string, string>;
  memberAvatars?: Record<string, string>;
  activity: ReadyTargetActivity | null;
  nextActivityAfter?: ReadyTargetActivity | null;
}) {
  const [records, setRecords] = useState<Record<string, ActivityReadiness>>({});
  const [customMinutes, setCustomMinutes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [pingMessage, setPingMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!tripId || !activity?.id) return;
    const unsub = onSnapshot(
      collection(db, "trips", tripId, "readiness"),
      (snap) => {
        const next: Record<string, ActivityReadiness> = {};
        const cutoffMs = Date.now() - 12 * 60 * 60 * 1000; // Expire statuses older than 12h
        snap.docs.forEach((d) => {
          const data = d.data() as ActivityReadiness;
          if (data.activityId === activity.id) {
            const updatedMs = data.updatedAt ? new Date(data.updatedAt).getTime() : 0;
            if (!updatedMs || updatedMs >= cutoffMs) {
              next[data.uid] = data;
            }
          }
        });
        setRecords(next);
      }
    );
    return () => unsub();
  }, [tripId, activity?.id]);

  if (!activity) {
    return (
      <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-zinc-950/80 p-8 text-center">
        <Clock className="h-8 w-8 text-zinc-400 mx-auto mb-3" />
        <h3 className="text-lg font-black text-zinc-900 dark:text-white">
          AERO Ready
        </h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Add an upcoming itinerary activity to coordinate group departure readiness.
        </p>
      </div>
    );
  }

  const updateMyStatus = async (
    status: ReadinessStatus,
    overrideDelayMins?: number
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const option = STATUS_OPTIONS.find((o) => o.value === status);
      const delay =
        typeof overrideDelayMins === "number"
          ? overrideDelayMins
          : option?.delayMins ?? 0;

      const docId = `${activity.id}_${user.uid}`;
      const payload: ActivityReadiness = {
        uid: user.uid,
        activityId: activity.id,
        status,
        customDelayMinutes: delay,
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "trips", tripId, "readiness", docId), payload, {
        merge: true,
      });

      emitAeroEvent(
        "readiness.updated",
        { activityId: activity.id, status, delay },
        { tripId, actorUid: user.uid, dedupKey: `${activity.id}-${status}-${delay}` }
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const participatingMembers = members.filter((uid) => {
    const st = records[uid]?.status;
    return st !== "not_participating" && st !== "joining_separately";
  });

  const readyCount = participatingMembers.filter((uid) => {
    const st = records[uid]?.status;
    return st === "ready" || st === "at_meeting_point";
  }).length;

  const maxDelayMins = participatingMembers.reduce((max, uid) => {
    const r = records[uid];
    if (!r) return max;
    return Math.max(max, r.customDelayMinutes || 0);
  }, 0);

  const scheduledMins = parseTimeToMinutes(activity.time);
  const estimatedDepartureStr =
    scheduledMins !== null
      ? formatMinutesTo12Hour(scheduledMins + maxDelayMins)
      : activity.time || "TBD";

  // Check if delayed group departure risks missing the following activity
  const nextStartMins = nextActivityAfter
    ? parseTimeToMinutes(nextActivityAfter.time)
    : null;
  const risksNextConflict =
    scheduledMins !== null &&
    nextStartMins !== null &&
    scheduledMins + maxDelayMins + 45 > nextStartMins;

  const pendingResponses = participatingMembers.filter((uid) => !records[uid]).length;
  const progressPct =
    participatingMembers.length > 0
      ? Math.round((readyCount / participatingMembers.length) * 100)
      : 0;

  const handleSendReminder = async () => {
    const now = Date.now();
    if (now < cooldownUntil) {
      const secs = Math.ceil((cooldownUntil - now) / 1000);
      setPingMessage(`Please wait ${secs}s before sending another reminder.`);
      return;
    }
    setCooldownUntil(now + 60_000);
    const shortName = user.displayName?.split(" ")[0] || "Traveler";
    await sendGroupNotification(
      tripId,
      user.uid,
      shortName,
      `Readiness check for "${activity.title}" (${activity.time})`,
      "system"
    );
    setPingMessage("Gentle readiness check sent to group.");
    setTimeout(() => setPingMessage(null), 4000);
  };

  const myStatus = records[user.uid]?.status;

  return (
    <div className="rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-6 sm:p-7 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-1">
            AERO Ready • Departure Sync
          </p>
          <h3 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight">
            {activity.title}
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1.5">
            <span>
              Scheduled: <strong className="text-zinc-900 dark:text-white">{activity.time}</strong>
            </span>
            <span>•</span>
            <span>
              Est. Group Departure:{" "}
              <strong
                className={
                  maxDelayMins > 0 ? "text-amber-500" : "text-emerald-500"
                }
              >
                {estimatedDepartureStr}
              </strong>
              {maxDelayMins > 0 && ` (+${maxDelayMins}m)`}
            </span>
          </div>
          {activity.location && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(activity.location)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" /> {activity.location}
              <Navigation className="h-3 w-3 ml-0.5" />
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={handleSendReminder}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-emerald-500 hover:text-white dark:hover:text-zinc-950 border border-zinc-200 dark:border-white/10 text-xs font-bold transition-colors shrink-0"
        >
          <Bell className="h-3.5 w-3.5" /> Send Reminder
        </button>
      </div>

      {pingMessage && (
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-2xl">
          {pingMessage}
        </p>
      )}

      {risksNextConflict && nextActivityAfter && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3.5 flex items-start gap-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Current +{maxDelayMins}m departure estimate may squeeze transition time before{" "}
            <strong>{nextActivityAfter.title}</strong> ({nextActivityAfter.time}).
          </span>
        </div>
      )}

      {/* Progress Bar */}
      <div>
        <div className="flex items-center justify-between text-xs font-bold mb-2">
          <span className="text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-emerald-500" />
            {readyCount} of {participatingMembers.length} ready
          </span>
          {pendingResponses > 0 && (
            <span className="text-zinc-400">{pendingResponses} awaiting response</span>
          )}
        </div>
        <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Member Status List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {members.map((uid) => {
          const rec = records[uid];
          const name = memberNames[uid] || "Traveler";
          const avatar = memberAvatars?.[uid];
          const option = STATUS_OPTIONS.find((o) => o.value === rec?.status);
          const label = rec
            ? rec.customDelayMinutes &&
              !["need_5m", "need_10m", "need_15m"].includes(rec.status) &&
              rec.customDelayMinutes > 0
              ? `${option?.label || "Delayed"} (+${rec.customDelayMinutes}m)`
              : option?.label || rec.status
            : "Awaiting update";

          return (
            <div
              key={uid}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                  {avatar ? (
                    <img src={avatar} alt={name} className="h-full w-full object-cover" />
                  ) : (
                    name.charAt(0).toUpperCase()
                  )}
                </div>
                <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                  {name} {uid === user.uid ? "(You)" : ""}
                </span>
              </div>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shrink-0 ${
                  rec?.status === "ready" || rec?.status === "at_meeting_point"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : rec?.status?.startsWith("need_") || rec?.status === "running_late"
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {/* One-tap status controls */}
      <div className="pt-4 border-t border-zinc-200/80 dark:border-white/10 space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
          Update Your Status
        </p>
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={isUpdating}
              onClick={() => updateMyStatus(opt.value)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                myStatus === opt.value
                  ? "bg-emerald-500 text-white dark:text-zinc-950 border-emerald-500 shadow-sm"
                  : "bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10 hover:border-emerald-500/40"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const mins = Math.max(1, Math.min(180, Number(customMinutes) || 0));
            if (mins > 0) {
              updateMyStatus("running_late", mins);
              setCustomMinutes("");
            }
          }}
          className="flex items-center gap-2 pt-1 max-w-xs"
        >
          <input
            type="number"
            min="1"
            max="180"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            placeholder="Custom delay (mins)"
            className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-full px-4 py-2 text-xs font-semibold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!customMinutes || isUpdating}
            className="px-4 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-bold uppercase tracking-wider disabled:opacity-40"
          >
            Set
          </button>
        </form>
      </div>
    </div>
  );
}

