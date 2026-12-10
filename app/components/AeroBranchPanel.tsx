"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { TripBranch } from "../lib/adaptiveTypes";
import { evaluateBranchReunionRisk } from "../lib/branchMath";
import { emitAeroEvent } from "../lib/events";
import { sendGroupNotification } from "../lib/notifications";
import {
  AlertTriangle,
  Clock,
  GitBranch,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Receipt,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";

const COLOR_STYLES: Record<TripBranch["colorTag"], string> = {
  emerald: "border-emerald-500/35 bg-emerald-500/[0.06]",
  sky: "border-sky-500/35 bg-sky-500/[0.06]",
  amber: "border-amber-500/35 bg-amber-500/[0.06]",
  violet: "border-violet-500/35 bg-violet-500/[0.06]",
  rose: "border-rose-500/35 bg-rose-500/[0.06]",
};

export default function AeroBranchPanel({
  tripId,
  user,
  memberNames,
  isAdmin,
  defaultDate,
}: {
  tripId: string;
  user: FirebaseUser;
  memberNames: Record<string, string>;
  isAdmin: boolean;
  defaultDate?: string;
}) {
  const [branches, setBranches] = useState<TripBranch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [name, setName] = useState("");
  const [colorTag, setColorTag] = useState<TripBranch["colorTag"]>("emerald");
  const [date, setDate] = useState(defaultDate || "");
  const [startTime, setStartTime] = useState("10:00 AM");
  const [endTime, setEndTime] = useState("05:00 PM");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [reunionLocation, setReunionLocation] = useState("");
  const [reunionTime, setReunionTime] = useState("07:00 PM");
  const [reunionBufferMins, setReunionBufferMins] = useState("20");
  const [returnTransitMins, setReturnTransitMins] = useState("30");
  const [reunionFallback, setReunionFallback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Branch activity & expense inline forms
  const [activeStopBranchId, setActiveStopBranchId] = useState<string | null>(null);
  const [stopTitle, setStopTitle] = useState("");
  const [stopTime, setStopTime] = useState("");
  const [activeExpenseBranchId, setActiveExpenseBranchId] = useState<string | null>(null);
  const [branchExpTitle, setBranchExpTitle] = useState("");
  const [branchExpAmount, setBranchExpAmount] = useState("");

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "branches"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setBranches(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TripBranch, "id">),
        }))
      );
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !date || isSaving) return;
    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, "trips", tripId, "branches"), {
        tripId,
        name: name.trim(),
        colorTag,
        organizerUid: user.uid,
        participantUids: [user.uid],
        date,
        startTime,
        endTime,
        meetingLocation: meetingLocation.trim() || "TBD",
        reunionLocation: reunionLocation.trim() || "Main Hotel / Dinner Spot",
        reunionTime,
        reunionArrivalBufferMins: Number(reunionBufferMins) || 20,
        reunionFallbackLocation: reunionFallback.trim(),
        estimatedReturnDurationMins: Number(returnTransitMins) || 30,
        delayMinutes: 0,
        activities: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      emitAeroEvent("branch.updated", { action: "created", name: name.trim() }, { tripId, actorUid: user.uid });
      setShowCreate(false);
      setName("");
      setMeetingLocation("");
      setReunionLocation("");
    } catch (err) {
      console.error("Failed creating branch:", err);
    } finally {
      setIsSaving(false);
    }
  };

  // Transactional membership toggle prevents race conditions on simultaneous joins/leaves
  const handleToggleJoin = async (branchId: string) => {
    const branchRef = doc(db, "trips", tripId, "branches", branchId);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(branchRef);
        if (!snap.exists()) return;
        const current = (snap.data().participantUids as string[]) || [];
        const exists = current.includes(user.uid);
        const updated = exists
          ? current.filter((uid) => uid !== user.uid)
          : [...current, user.uid];
        tx.update(branchRef, {
          participantUids: updated,
          updatedAt: new Date().toISOString(),
        });
      });
      emitAeroEvent("branch.updated", { branchId, action: "membership" }, { tripId, actorUid: user.uid });
    } catch (err) {
      console.error("Transactional join/leave failed:", err);
    }
  };

  const handleReportDelay = async (branch: TripBranch, addMinutes: number) => {
    const nextDelay = Math.max(0, (branch.delayMinutes || 0) + addMinutes);
    try {
      await updateDoc(doc(db, "trips", tripId, "branches", branch.id), {
        delayMinutes: nextDelay,
        updatedAt: new Date().toISOString(),
      });
      const evalRes = evaluateBranchReunionRisk({
        ...branch,
        delayMinutes: nextDelay,
      });
      if (evalRes.atRisk) {
        await sendGroupNotification(
          tripId,
          user.uid,
          user.displayName?.split(" ")[0] || "Branch",
          `${branch.name} reported +${nextDelay}m delay (ETA ${evalRes.projectedArrivalLabel}).`,
          "system"
        );
      }
      emitAeroEvent("branch.updated", { branchId: branch.id, delayMinutes: nextDelay }, { tripId, actorUid: user.uid });
    } catch (err) {
      console.error("Failed reporting branch delay:", err);
    }
  };

  const handleAddStop = async (e: React.FormEvent, branch: TripBranch) => {
    e.preventDefault();
    if (!stopTitle.trim()) return;
    try {
      const nextActivities = [
        ...(branch.activities || []),
        {
          id: `stop_${Date.now()}`,
          title: stopTitle.trim(),
          time: stopTime.trim() || branch.startTime,
        },
      ];
      await updateDoc(doc(db, "trips", tripId, "branches", branch.id), {
        activities: nextActivities,
        updatedAt: new Date().toISOString(),
      });
      setStopTitle("");
      setStopTime("");
      setActiveStopBranchId(null);
    } catch (err) {
      console.error("Failed adding branch stop:", err);
    }
  };

  const handleLogBranchExpense = async (e: React.FormEvent, branch: TripBranch) => {
    e.preventDefault();
    const amountNum = Number(branchExpAmount);
    if (!branchExpTitle.trim() || !Number.isFinite(amountNum) || amountNum <= 0) return;
    const participants =
      branch.participantUids.length > 0 ? branch.participantUids : [user.uid];
    try {
      await addDoc(collection(db, "expenses"), {
        tripId,
        title: `[${branch.name}] ${branchExpTitle.trim()}`,
        amount: amountNum,
        category: "Activities",
        payerName: user.displayName?.split(" ")[0] || "Traveler",
        paidById: user.uid,
        branchId: branch.id,
        participantUids: participants,
        createdAt: new Date(),
      });
      emitAeroEvent("expense.created", { branchId: branch.id, amount: amountNum }, { tripId, actorUid: user.uid });
      setBranchExpTitle("");
      setBranchExpAmount("");
      setActiveExpenseBranchId(null);
    } catch (err) {
      console.error("Failed logging branch expense:", err);
    }
  };

  const handleDeleteBranch = async (branch: TripBranch) => {
    if (branch.organizerUid !== user.uid && !isAdmin) return;
    try {
      await deleteDoc(doc(db, "trips", tripId, "branches", branch.id));
    } catch (err) {
      console.error("Failed deleting branch:", err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight flex items-center gap-2">
            <GitBranch className="h-6 w-6 text-emerald-500" /> AERO Branch — Subgroup Tracks
          </h3>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Split into parallel activities with isolated branch expenses, then coordinate reunion ETAs cleanly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Visual branch cards view"
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                viewMode === "cards"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                  : "text-zinc-500"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Visual
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="Accessible list view"
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                viewMode === "list"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                  : "text-zinc-500"
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-4 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-colors flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> New Branch
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateBranch}
          className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/95 p-6 shadow-xl space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Branch Name (e.g. Cliff Diving Crew)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-bold"
            />
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm"
            />
            <select
              aria-label="Branch color tag"
              value={colorTag}
              onChange={(e) => setColorTag(e.target.value as TripBranch["colorTag"])}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-semibold"
            >
              <option value="emerald">Emerald</option>
              <option value="sky">Sky Blue</option>
              <option value="amber">Amber</option>
              <option value="violet">Violet</option>
              <option value="rose">Rose</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Start Time
              </label>
              <input
                type="text"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Branch End Time
              </label>
              <input
                type="text"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Reunion Time
              </label>
              <input
                type="text"
                value={reunionTime}
                onChange={(e) => setReunionTime(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Return Transit (min)
              </label>
              <input
                type="number"
                min={0}
                value={returnTransitMins}
                onChange={(e) => setReturnTransitMins(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Branch Meeting Point"
              value={meetingLocation}
              onChange={(e) => setMeetingLocation(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Reunion Location"
              value={reunionLocation}
              onChange={(e) => setReunionLocation(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Fallback Location (Optional)"
              value={reunionFallback}
              onChange={(e) => setReunionFallback(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="text-xs text-zinc-500 flex items-center gap-2">
              Arrival buffer before reunion (min):
              <input
                type="number"
                min={0}
                value={reunionBufferMins}
                onChange={(e) => setReunionBufferMins(e.target.value)}
                className="w-16 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2 py-1 text-xs font-bold"
              />
            </label>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-full bg-emerald-500 text-zinc-950 text-xs font-black uppercase tracking-widest"
            >
              {isSaving ? "Creating..." : "Launch Branch"}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-zinc-500 py-8">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading subgroup branches...
        </div>
      ) : branches.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/10 p-10 text-center">
          <GitBranch className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
            No subgroup branches yet
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Split cleanly for shopping, diving, or rest without duplicating the main timeline.
          </p>
        </div>
      ) : (
        <div
          className={
            viewMode === "cards"
              ? "grid grid-cols-1 md:grid-cols-2 gap-5"
              : "space-y-3"
          }
        >
          {branches.map((branch) => {
            const joined = branch.participantUids.includes(user.uid);
            const risk = evaluateBranchReunionRisk(branch);
            const canDelete = branch.organizerUid === user.uid || isAdmin;

            return (
              <div
                key={branch.id}
                className={`rounded-3xl border p-5 space-y-4 ${
                  COLOR_STYLES[branch.colorTag || "emerald"]
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                      {branch.date} • {branch.startTime} → {branch.endTime}
                    </span>
                    <h4 className="text-lg font-black text-zinc-900 dark:text-white mt-0.5">
                      {branch.name}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleJoin(branch.id)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-colors flex items-center gap-1 ${
                        joined
                          ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                          : "bg-white/80 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-white/10"
                      }`}
                    >
                      <UserCheck className="h-3 w-3" />
                      {joined ? "Joined" : "Join"}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBranch(branch)}
                        title="Delete branch"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Reunion Coordination Banner */}
                <div
                  className={`rounded-2xl p-3 text-xs border ${
                    risk.atRisk
                      ? "bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300"
                      : "bg-white/70 dark:bg-black/30 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      {risk.atRisk ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      )}
                      Reunion: {branch.reunionLocation} @ {branch.reunionTime}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider">
                      ETA {risk.projectedArrivalLabel}
                    </span>
                  </div>
                  {risk.warningMessage && (
                    <p className="mt-1 text-[11px] font-semibold">{risk.warningMessage}</p>
                  )}
                </div>

                {/* Crew & Delay Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                    <Users className="h-3.5 w-3.5" />
                    <span className="font-semibold">
                      {branch.participantUids
                        .map((uid) => memberNames[uid]?.split(" ")[0] || "Traveler")
                        .join(", ") || "Open crew"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleReportDelay(branch, 15)}
                      className="px-2 py-1 rounded-lg bg-white/80 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-[10px] font-bold hover:border-amber-500/50"
                    >
                      <Clock className="h-3 w-3 inline mr-1" />
                      +15m Delay
                    </button>
                    {(branch.delayMinutes || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => handleReportDelay(branch, -(branch.delayMinutes || 0))}
                        className="px-2 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-[10px] font-bold"
                      >
                        Reset ({branch.delayMinutes}m)
                      </button>
                    )}
                  </div>
                </div>

                {/* Stops list */}
                {branch.activities && branch.activities.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {branch.activities.map((stop) => (
                      <div
                        key={stop.id}
                        className="flex items-center justify-between rounded-xl bg-white/70 dark:bg-black/30 px-3 py-1.5 text-xs"
                      >
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {stop.title}
                        </span>
                        <span className="text-[11px] text-zinc-500">{stop.time}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Actions: Add Stop or Log Branch Expense */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveStopBranchId(
                        activeStopBranchId === branch.id ? null : branch.id
                      )
                    }
                    className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10"
                  >
                    + Branch Stop
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveExpenseBranchId(
                        activeExpenseBranchId === branch.id ? null : branch.id
                      )
                    }
                    className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 flex items-center gap-1"
                  >
                    <Receipt className="h-3 w-3 text-emerald-500" /> Log Branch Expense
                  </button>
                </div>

                {activeStopBranchId === branch.id && (
                  <form
                    onSubmit={(e) => handleAddStop(e, branch)}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Subgroup stop name"
                      value={stopTitle}
                      onChange={(e) => setStopTitle(e.target.value)}
                      className="flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="11:30 AM"
                      value={stopTime}
                      onChange={(e) => setStopTime(e.target.value)}
                      className="w-24 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[10px] font-black uppercase"
                    >
                      Add
                    </button>
                  </form>
                )}

                {activeExpenseBranchId === branch.id && (
                  <form
                    onSubmit={(e) => handleLogBranchExpense(e, branch)}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Expense item (splits among branch crew only)"
                      value={branchExpTitle}
                      onChange={(e) => setBranchExpTitle(e.target.value)}
                      className="flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      placeholder="Amount"
                      value={branchExpAmount}
                      onChange={(e) => setBranchExpAmount(e.target.value)}
                      className="w-24 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 text-zinc-950 text-[10px] font-black uppercase"
                    >
                      Save
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
