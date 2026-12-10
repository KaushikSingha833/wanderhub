"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  DisruptionSeverity,
  DisruptionType,
  ItinerarySnapshotActivity,
  RecoveryStrategyKey,
  RefundGuardBooking,
  TravelStyleIntensity,
  TripDisruption,
} from "../lib/adaptiveTypes";
import {
  generateRescueRecoveryPlans,
  isDisruptionApproved,
} from "../lib/rescueEngine";
import { formatMinorUnits } from "../lib/currency";
import { emitAeroEvent } from "../lib/events";
import { sendGroupNotification } from "../lib/notifications";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  LifeBuoy,
  Loader2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";

const DISRUPTION_LABELS: Record<DisruptionType, string> = {
  train_delay: "Train Delay",
  flight_delay: "Flight Delay",
  train_cancellation: "Train Cancellation",
  flight_cancellation: "Flight Cancellation",
  missed_connection: "Missed Transport Connection",
  hotel_cancellation: "Hotel Cancellation",
  hotel_checkin_delay: "Hotel Check-in Delay",
  attraction_closure: "Attraction Closure",
  bad_weather: "Severe Weather Alert",
  road_closure: "Road Closure",
  traffic_delay: "Heavy Traffic Delay",
  member_late: "Group Member Running Late",
  budget_change: "Unexpected Budget Change",
  missed_activity: "Missed Activity",
  emergency: "Traveler Emergency / Safety",
  personal_schedule_change: "Personal Schedule Change",
};

export default function AeroRescuePanel({
  tripId,
  tripStartDate,
  tripEndDate,
  user,
  members,
  memberNames,
  adminUid,
  isAdmin,
  activities,
  travelStyle,
  currency = "INR",
}: {
  tripId: string;
  tripStartDate?: string;
  tripEndDate?: string;
  user: FirebaseUser;
  members: string[];
  memberNames: Record<string, string>;
  adminUid?: string;
  isAdmin: boolean;
  activities: ItinerarySnapshotActivity[];
  travelStyle?: TravelStyleIntensity;
  currency?: string;
}) {
  const [disruptions, setDisruptions] = useState<TripDisruption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showReportForm, setShowReportForm] = useState(false);

  // Report disruption state
  const [type, setType] = useState<DisruptionType>("train_delay");
  const [severity, setSeverity] = useState<DisruptionSeverity>("high");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetActivityId, setTargetActivityId] = useState<string>("");
  const [delayMinutes, setDelayMinutes] = useState("180");
  const [approvalPolicy, setApprovalPolicy] = useState<
    "admin_or_majority" | "majority" | "admin_only"
  >("admin_or_majority");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyDisruptionId, setBusyDisruptionId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "disruptions"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setDisruptions(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TripDisruption, "id">),
        }))
      );
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const handleReportDisruption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const targetAct = activities.find((a) => a.id === targetActivityId) || activities[0];
      const delayNum = Math.max(0, Number(delayMinutes) || 0);

      let recoveryResult: ReturnType<typeof generateRescueRecoveryPlans> | null = null;

      // Try server API first when online, fall back cleanly to local deterministic Rescue Engine
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/rescue/propose", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tripId,
            type,
            severity,
            targetActivityId: targetAct?.id,
            targetDate: targetAct?.date,
            delayMinutes: delayNum,
          }),
        });
        if (res.ok) {
          recoveryResult = await res.json();
        }
      } catch {
        // Fallback below
      }

      if (!recoveryResult) {
        const rgSnap = await getDocs(
          collection(db, "trips", tripId, "refund_guard")
        ).catch(() => null);
        const refundBookings: RefundGuardBooking[] = rgSnap
          ? rgSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<RefundGuardBooking, "id">),
            }))
          : [];

        recoveryResult = generateRescueRecoveryPlans({
          tripStartDate,
          tripEndDate,
          type,
          severity,
          targetActivityId: targetAct?.id,
          targetDate: targetAct?.date,
          delayMinutes: delayNum,
          activities,
          refundBookings,
          travelStyle,
        });
      }

      const nowIso = new Date().toISOString();
      const computedTitle =
        title.trim() ||
        `${DISRUPTION_LABELS[type]}${delayNum > 0 ? ` (+${delayNum}m)` : ""}`;

      await addDoc(collection(db, "trips", tripId, "disruptions"), {
        tripId,
        type,
        source: "manual",
        severity,
        title: computedTitle,
        description:
          description.trim() ||
          `Impact analysis computed across ${recoveryResult.affectedActivityIds.length} dependent timeline event(s).`,
        targetActivityId: targetAct?.id || "",
        delayMinutes: delayNum,
        affectedActivityIds: recoveryResult.affectedActivityIds,
        recoveryPlans: recoveryResult.plans,
        selectedPlanStrategy: recoveryResult.plans[0]?.strategy || "best_overall",
        approvals: { [user.uid]: "approved" },
        approvalPolicy,
        status: "proposed",
        createdBy: user.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      emitAeroEvent(
        "disruption.created",
        { type, severity, title: computedTitle },
        { tripId, actorUid: user.uid, dedupKey: `${type}:${computedTitle}` }
      );
      emitAeroEvent(
        "recovery.proposed",
        { plansCount: recoveryResult.plans.length },
        { tripId, actorUid: user.uid }
      );

      await sendGroupNotification(
        tripId,
        user.uid,
        user.displayName?.split(" ")[0] || "Rescue",
        `AERO Rescue: ${computedTitle} — review recovery plans.`,
        "system"
      );

      setShowReportForm(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      console.error("Failed reporting disruption:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectStrategy = async (
    disruptionId: string,
    strategy: RecoveryStrategyKey
  ) => {
    try {
      await updateDoc(doc(db, "trips", tripId, "disruptions", disruptionId), {
        selectedPlanStrategy: strategy,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed selecting recovery plan:", err);
    }
  };

  const handleVoteApproval = async (
    disruption: TripDisruption,
    vote: "approved" | "rejected"
  ) => {
    try {
      await updateDoc(doc(db, "trips", tripId, "disruptions", disruption.id), {
        [`approvals.${user.uid}`]: vote,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed voting on Rescue revision:", err);
    }
  };

  const handleApplyRecoveryPlan = async (disruption: TripDisruption) => {
    if (busyDisruptionId) return;
    const plan =
      disruption.recoveryPlans.find(
        (p) => p.strategy === disruption.selectedPlanStrategy
      ) || disruption.recoveryPlans[0];
    if (!plan) return;

    setBusyDisruptionId(disruption.id);
    try {
      // 1. Preserve immutable original itinerary version before atomic changes
      const verSnap = await getDocs(
        collection(db, "trips", tripId, "itinerary_versions")
      );
      let maxVer = 0;
      verSnap.docs.forEach((d) => {
        const v = Number(d.data().versionNumber || 0);
        if (v > maxVer) maxVer = v;
      });
      const backupVersionNumber = maxVer + 1;

      await addDoc(collection(db, "trips", tripId, "itinerary_versions"), {
        tripId,
        versionNumber: backupVersionNumber,
        label: `Before Rescue: ${disruption.title}`,
        createdBy: user.uid,
        createdByName: user.displayName || "AERO Rescue",
        createdAt: new Date().toISOString(),
        snapshotActivities: activities.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          date: a.date,
          time: a.time,
          location: a.location || "",
          notes: a.notes || "",
          trackingNumber: a.trackingNumber || "",
          dependsOnActivityIds: a.dependsOnActivityIds || [],
        })),
      });

      // 2. Apply recovery plan changes atomically via writeBatch
      const batch = writeBatch(db);
      for (const chg of plan.changes) {
        const actRef = doc(db, "activities", chg.activityId);
        if (chg.action === "removed") {
          batch.delete(actRef);
        } else if (chg.action === "rescheduled" || chg.action === "replaced") {
          const updateFields: Record<string, string> = {};
          if (chg.proposedDate) updateFields.date = chg.proposedDate;
          if (chg.proposedTime) updateFields.time = chg.proposedTime;
          if (chg.replacementTitle) updateFields.title = chg.replacementTitle;
          batch.update(actRef, updateFields);
        }
      }

      batch.update(doc(db, "trips", tripId, "disruptions", disruption.id), {
        status: "applied",
        backupVersionNumber,
        updatedAt: new Date().toISOString(),
      });

      await batch.commit();

      emitAeroEvent(
        "recovery.approved",
        { disruptionId: disruption.id, strategy: plan.strategy, backupVersionNumber },
        { tripId, actorUid: user.uid }
      );
      emitAeroEvent(
        "itinerary.updated",
        { source: "rescue", strategy: plan.strategy },
        { tripId, actorUid: user.uid }
      );
    } catch (err) {
      console.error("Failed applying Rescue recovery plan:", err);
    } finally {
      setBusyDisruptionId(null);
    }
  };

  const handleRollbackDisruption = async (disruption: TripDisruption) => {
    if (!disruption.backupVersionNumber || busyDisruptionId) return;
    setBusyDisruptionId(disruption.id);
    try {
      const verSnap = await getDocs(
        collection(db, "trips", tripId, "itinerary_versions")
      );
      const targetDoc = verSnap.docs.find(
        (d) => Number(d.data().versionNumber) === disruption.backupVersionNumber
      );
      if (!targetDoc) return;

      const snapshot = (targetDoc.data().snapshotActivities || []) as ItinerarySnapshotActivity[];
      const batch = writeBatch(db);
      for (const curr of activities) {
        batch.delete(doc(db, "activities", curr.id));
      }
      for (const prev of snapshot) {
        const ref = doc(collection(db, "activities"));
        batch.set(ref, { ...prev, id: ref.id, tripId });
      }
      batch.update(doc(db, "trips", tripId, "disruptions", disruption.id), {
        status: "rolled_back",
        updatedAt: new Date().toISOString(),
      });
      await batch.commit();

      emitAeroEvent(
        "itinerary.updated",
        { source: "rescue_rollback", restoredVersion: disruption.backupVersionNumber },
        { tripId, actorUid: user.uid }
      );
    } catch (err) {
      console.error("Failed rolling back Rescue recovery plan:", err);
    } finally {
      setBusyDisruptionId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-rose-500 bg-rose-500/10 border border-rose-500/20 px-3 py-1 rounded-full mb-2">
            <LifeBuoy className="h-3.5 w-3.5" /> Disruption Recovery Engine
          </div>
          <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
            AERO Rescue Center
          </h3>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Propagates delays across dependent bookings, evaluates RefundGuard &amp; Reality Check impact, and lets your crew approve recovery plans safely.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReportForm((v) => !v)}
          className="px-5 py-3 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-black uppercase tracking-widest transition-colors flex items-center gap-2 shrink-0 self-start sm:self-auto shadow-lg shadow-rose-500/20"
        >
          <Plus className="h-4 w-4" /> Report Disruption
        </button>
      </div>

      {showReportForm && (
        <form
          onSubmit={handleReportDisruption}
          className="rounded-[2rem] border border-rose-500/30 bg-white dark:bg-zinc-950/95 p-6 shadow-2xl space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Disruption Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as DisruptionType)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-xs font-bold"
              >
                {Object.entries(DISRUPTION_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Affected Itinerary Event
              </label>
              <select
                value={targetActivityId}
                onChange={(e) => setTargetActivityId(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-xs"
              >
                <option value="">First / Auto-detect</option>
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.date} {a.time})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                Delay Duration (minutes)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={delayMinutes}
                  onChange={(e) => setDelayMinutes(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-bold"
                />
                {[60, 120, 180].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDelayMinutes(String(m))}
                    className="px-2.5 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-[10px] font-bold"
                  >
                    +{m / 60}h
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Summary title (optional, e.g. Rajdhani delayed 3h)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-xs"
            />
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as DisruptionSeverity)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-xs font-semibold"
            >
              <option value="low">Severity: Low</option>
              <option value="medium">Severity: Medium</option>
              <option value="high">Severity: High</option>
              <option value="critical">Severity: Critical</option>
            </select>
            <select
              value={approvalPolicy}
              onChange={(e) =>
                setApprovalPolicy(
                  e.target.value as "admin_or_majority" | "majority" | "admin_only"
                )
              }
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-xs font-semibold"
            >
              <option value="admin_or_majority">Approval: Admin OR Majority</option>
              <option value="majority">Approval: Group Majority</option>
              <option value="admin_only">Approval: Organizer Only</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-zinc-500">
              AERO Rescue never cancels or purchases external reservations automatically.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest flex items-center gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-emerald-500" />
              )}
              Generate 3 Recovery Plans
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-zinc-500 py-8">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading Rescue Center...
        </div>
      ) : disruptions.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/10 p-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
            No active trip disruptions
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            If a train/flight delays, hotel shifts, or weather hits, click &ldquo;Report Disruption&rdquo; to simulate 3 validated recovery options.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {disruptions.map((d) => {
            const selectedPlan =
              d.recoveryPlans.find((p) => p.strategy === d.selectedPlanStrategy) ||
              d.recoveryPlans[0];
            const approvedCount = Object.values(d.approvals || {}).filter(
              (v) => v === "approved"
            ).length;
            const isApproved = isDisruptionApproved({
              approvals: d.approvals || {},
              memberCount: Math.max(1, members.length),
              adminUid,
              policy: d.approvalPolicy || "admin_or_majority",
            });
            const canApply = isApproved && (isAdmin || d.approvalPolicy === "majority");

            return (
              <div
                key={d.id}
                className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                          d.severity === "critical" || d.severity === "high"
                            ? "bg-rose-500 text-white"
                            : "bg-amber-500 text-zinc-950"
                        }`}
                      >
                        {d.severity}
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300">
                        {d.status.replace("_", " ")}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {new Date(d.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h4 className="text-xl font-black text-zinc-900 dark:text-white">
                      {d.title}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-0.5">{d.description}</p>
                  </div>

                  {d.status === "applied" && d.backupVersionNumber && (
                    <button
                      type="button"
                      disabled={busyDisruptionId === d.id}
                      onClick={() => handleRollbackDisruption(d)}
                      className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-black flex items-center gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore Pre-Rescue Plan (v{d.backupVersionNumber})
                    </button>
                  )}
                </div>

                {/* 3 Recovery Strategy Selector Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {d.recoveryPlans.map((plan) => {
                    const active = selectedPlan?.strategy === plan.strategy;
                    return (
                      <button
                        key={plan.strategy}
                        type="button"
                        disabled={d.status === "applied"}
                        onClick={() => handleSelectStrategy(d.id, plan.strategy)}
                        className={`text-left rounded-2xl border p-4 transition-all ${
                          active
                            ? "border-emerald-500 bg-emerald-500/[0.08] shadow-md"
                            : "border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] hover:border-zinc-400"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-black text-zinc-900 dark:text-white">
                            {plan.label}
                          </span>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                            {plan.postRecoveryRealityScore}/100
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-300 line-clamp-2">
                          {plan.whyRecommended}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-2.5 text-[10px] font-bold text-zinc-500">
                          <span>
                            Extra: {formatMinorUnits(plan.estimatedAdditionalCostMinor, currency)}
                          </span>
                          <span>•</span>
                          <span>
                            Refund loss: {formatMinorUnits(plan.potentialRefundLossMinor, currency)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Before vs After Side-by-Side Comparison */}
                {selectedPlan && (
                  <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-black uppercase tracking-widest text-zinc-500">
                        Before vs After Comparison — {selectedPlan.label}
                      </p>
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {selectedPlan.whatChangedSummary}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {selectedPlan.changes.map((chg) => (
                        <div
                          key={chg.activityId}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/5 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                                  chg.action === "preserved"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : chg.action === "removed"
                                    ? "bg-rose-500/15 text-rose-500"
                                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                }`}
                              >
                                {chg.action}
                              </span>
                              <span className="font-bold text-zinc-900 dark:text-white truncate">
                                {chg.replacementTitle || chg.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5">{chg.reason}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold">
                            <span className="text-zinc-500 line-through">
                              {chg.action !== "preserved" ? chg.originalTime : ""}
                            </span>
                            {chg.action !== "preserved" && (
                              <ArrowRight className="h-3 w-3 text-zinc-400" />
                            )}
                            <span
                              className={
                                chg.action === "removed"
                                  ? "text-rose-500"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }
                            >
                              {chg.action === "removed"
                                ? "Removed"
                                : chg.proposedTime || chg.originalTime}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {selectedPlan.unverifiedInfo.length > 0 && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-700 dark:text-amber-300 space-y-1">
                        <p className="font-black uppercase tracking-widest text-[10px] flex items-center gap-1">
                          <ShieldAlert className="h-3.5 w-3.5" /> Unverified External Conditions
                        </p>
                        {selectedPlan.unverifiedInfo.map((u, idx) => (
                          <p key={idx}>• {u}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Group Approval Bar */}
                {d.status === "proposed" && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-white/10">
                    <div className="text-xs text-zinc-600 dark:text-zinc-300 flex items-center gap-2 flex-wrap">
                      <Clock className="h-4 w-4 text-emerald-500" />
                      <span className="font-bold">
                        Approvals ({approvedCount}/{Math.max(1, members.length)}):
                      </span>
                      <span>
                        {Object.entries(d.approvals || {})
                          .filter(([, v]) => v === "approved")
                          .map(([uid]) => memberNames[uid]?.split(" ")[0] || "Member")
                          .join(", ") || "Pending"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleVoteApproval(d, "rejected")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${
                          d.approvals?.[user.uid] === "rejected"
                            ? "bg-rose-500/20 border-rose-500/40 text-rose-500"
                            : "border-zinc-200 dark:border-white/10 text-zinc-500"
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVoteApproval(d, "approved")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${
                          d.approvals?.[user.uid] === "approved"
                            ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                            : "border-zinc-200 dark:border-white/10 text-zinc-500"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> Approve
                      </button>

                      <button
                        type="button"
                        disabled={!canApply || busyDisruptionId === d.id}
                        onClick={() => handleApplyRecoveryPlan(d)}
                        className="px-5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white disabled:opacity-40 flex items-center gap-1.5"
                      >
                        {busyDisruptionId === d.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <AlertOctagon className="h-3.5 w-3.5" />
                        )}
                        Apply Approved Plan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

