"use client";

import { useEffect, useMemo, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  CommitmentCancellationRule,
  FinancialCommitment,
} from "../lib/adaptiveTypes";
import { calculateWithdrawalImpact } from "../lib/commitMath";
import {
  formatMinorUnits,
  fromMinorUnits,
  toMinorUnits,
} from "../lib/currency";
import { emitAeroEvent } from "../lib/events";
import {
  Calculator,
  CheckCircle2,
  FileCheck2,
  History,
  Loader2,
  Plus,
  ShieldCheck,
} from "lucide-react";

const RULE_LABELS: Record<CommitmentCancellationRule, string> = {
  departing_covers_nonrefundable: "Departing member covers their non-refundable share",
  split_remaining_voluntary: "Remaining crew voluntarily splits balance",
  replacement_assumes: "Replacement traveler assumes eligible costs",
  emergency_reserve: "Use agreed trip emergency reserve first",
  custom: "Custom negotiated settlement",
};

export default function AeroCommitPanel({
  tripId,
  user,
  members,
  memberNames,
  isAdmin,
  currency = "INR",
}: {
  tripId: string;
  user: FirebaseUser;
  members: string[];
  memberNames: Record<string, string>;
  isAdmin: boolean;
  currency?: string;
}) {
  const [versions, setVersions] = useState<FinancialCommitment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showProposeForm, setShowProposeForm] = useState(false);

  // Proposal form state (major units in UI, stored as integer minor units)
  const [estTotalMajor, setEstTotalMajor] = useState("");
  const [nonRefMajor, setNonRefMajor] = useState("");
  const [depositMajor, setDepositMajor] = useState("");
  const [deadline, setDeadline] = useState("");
  const [rule, setRule] = useState<CommitmentCancellationRule>(
    "departing_covers_nonrefundable"
  );
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Interactive withdrawal simulator state
  const [simRule, setSimRule] = useState<CommitmentCancellationRule>(
    "departing_covers_nonrefundable"
  );
  const [simWithdrawingCount, setSimWithdrawingCount] = useState(1);
  const [simRefundableMajor, setSimRefundableMajor] = useState("0");
  const [simReplacementMajor, setSimReplacementMajor] = useState("0");
  const [simReserveMajor, setSimReserveMajor] = useState("0");

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "commitments"),
      orderBy("version", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as FinancialCommitment[];
      setVersions(list);
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const latest = versions[0] || null;
  const latestRule = latest?.cancellationRule;

  useEffect(() => {
    if (latestRule) {
      setSimRule(latestRule);
    }
  }, [latest?.id, latestRule]);

  const handleProposeCommitment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const nextVersion = latest ? latest.version + 1 : 1;
      const estimatedTotalMinor = toMinorUnits(Number(estTotalMajor) || 0, currency);
      const nonRefundableMinor = toMinorUnits(Number(nonRefMajor) || 0, currency);
      const depositMinor = toMinorUnits(Number(depositMajor) || 0, currency);

      await addDoc(collection(db, "trips", tripId, "commitments"), {
        tripId,
        version: nextVersion,
        currency,
        estimatedTotalMinor,
        nonRefundableMinor,
        depositMinor,
        paymentDeadline: deadline,
        cancellationRule: rule,
        notes: notes.trim(),
        participantUids: members,
        acknowledgedBy: { [user.uid]: new Date().toISOString() },
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      });

      emitAeroEvent(
        "commitment.updated",
        { version: nextVersion },
        { tripId, actorUid: user.uid, dedupKey: `commit-v${nextVersion}` }
      );

      setShowProposeForm(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAcknowledge = async () => {
    if (!latest) return;
    await updateDoc(doc(db, "trips", tripId, "commitments", latest.id), {
      [`acknowledgedBy.${user.uid}`]: new Date().toISOString(),
    });
    emitAeroEvent(
      "commitment.updated",
      { version: latest.version, acknowledgedBy: user.uid },
      { tripId, actorUid: user.uid, dedupKey: `ack-${latest.id}-${user.uid}` }
    );
  };

  const simulatorResult = useMemo(() => {
    const baseTotalMinor =
      latest?.estimatedTotalMinor ||
      latest?.nonRefundableMinor ||
      toMinorUnits(24000, currency);
    const baseNonRefMinor =
      latest?.nonRefundableMinor || toMinorUnits(24000, currency);
    const participantCount =
      latest?.participantUids?.length || members.length || 6;

    return calculateWithdrawalImpact({
      originalParticipants: participantCount,
      withdrawingCount: simWithdrawingCount,
      totalCommittedMinor: baseTotalMinor,
      refundableMinor: toMinorUnits(Number(simRefundableMajor) || 0, currency),
      nonRefundableMinor: baseNonRefMinor,
      emergencyReserveMinor: toMinorUnits(Number(simReserveMajor) || 0, currency),
      replacementContributionMinor: toMinorUnits(
        Number(simReplacementMajor) || 0,
        currency
      ),
      rule: simRule,
    });
  }, [
    latest,
    members.length,
    currency,
    simWithdrawingCount,
    simRefundableMajor,
    simReserveMajor,
    simReplacementMajor,
    simRule,
  ]);

  const activeCurrency = latest?.currency || currency;
  const ackCount = latest
    ? Object.keys(latest.acknowledgedBy || {}).filter((uid) =>
        latest.participantUids.includes(uid)
      ).length
    : 0;
  const hasAcknowledged = Boolean(latest?.acknowledgedBy?.[user.uid]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Current Agreement */}
      <div className="rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" /> AERO Commit
            </div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              Group Financial Commitments
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Clear pre-trip cost rules acknowledged by every participant before non-refundable bookings.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (latest && !showProposeForm) {
                  setEstTotalMajor(
                    String(fromMinorUnits(latest.estimatedTotalMinor, activeCurrency))
                  );
                  setNonRefMajor(
                    String(fromMinorUnits(latest.nonRefundableMinor, activeCurrency))
                  );
                  setDepositMajor(
                    String(fromMinorUnits(latest.depositMinor, activeCurrency))
                  );
                  setDeadline(latest.paymentDeadline || "");
                  setRule(latest.cancellationRule);
                  setNotes(latest.notes || "");
                }
                setShowProposeForm(!showProposeForm);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest hover:opacity-90 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {showProposeForm
                ? "Close"
                : latest
                ? `Propose v${latest.version + 1}`
                : "Create Agreement"}
            </button>
          )}
        </div>

        {showProposeForm && (
          <form
            onSubmit={handleProposeCommitment}
            className="mb-6 p-5 rounded-3xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-white/10 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                  Est. Shared Total ({activeCurrency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={estTotalMajor}
                  onChange={(e) => setEstTotalMajor(e.target.value)}
                  placeholder="24000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                  Non-Refundable Amount
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={nonRefMajor}
                  onChange={(e) => setNonRefMajor(e.target.value)}
                  placeholder="24000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                  Booking Deposit
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={depositMajor}
                  onChange={(e) => setDepositMajor(e.target.value)}
                  placeholder="6000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                  Payment Deadline
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500 dark:[color-scheme:dark]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                Default Cancellation Rule
              </label>
              <select
                value={rule}
                onChange={(e) =>
                  setRule(e.target.value as CommitmentCancellationRule)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-semibold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
              >
                {Object.entries(RULE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                Terms &amp; Refund Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe deposit deadlines, replacement rules, or split exceptions..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emerald-500 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest hover:bg-emerald-400 disabled:opacity-50"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Publish Commitment v{latest ? latest.version + 1 : 1}
              </button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="h-6 w-6 text-emerald-500 animate-spin" />
          </div>
        ) : !latest ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center">
            <FileCheck2 className="h-8 w-8 text-zinc-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-zinc-900 dark:text-white">
              No group financial agreement published yet
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Admins can publish a shared cost &amp; cancellation commitment for members to acknowledge.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Agreed Shared Estimate (v{latest.version})
                </p>
                <p className="text-xl font-black text-zinc-900 dark:text-white mt-1">
                  {formatMinorUnits(latest.estimatedTotalMinor, activeCurrency)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Non-Refundable Committed
                </p>
                <p className="text-xl font-black text-rose-500 mt-1">
                  {formatMinorUnits(latest.nonRefundableMinor, activeCurrency)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Member Acknowledgements
                </p>
                <p className="text-xl font-black text-emerald-500 mt-1">
                  {ackCount} / {latest.participantUids.length}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-white/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-zinc-900 dark:text-white">
                  Agreed Cancellation Rule: {RULE_LABELS[latest.cancellationRule]}
                </p>
                {latest.paymentDeadline && (
                  <p className="text-xs text-zinc-500">
                    Payment deadline: <strong>{latest.paymentDeadline}</strong>
                  </p>
                )}
                {latest.notes && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {latest.notes}
                  </p>
                )}
              </div>

              {hasAcknowledged ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold shrink-0">
                  <CheckCircle2 className="h-4 w-4" /> Acknowledged
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleAcknowledge}
                  className="px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest transition-all shrink-0"
                >
                  Acknowledge Terms
                </button>
              )}
            </div>

            {/* Member Acknowledgement Badges */}
            <div className="flex flex-wrap gap-2">
              {latest.participantUids.map((uid) => {
                const acked = Boolean(latest.acknowledgedBy?.[uid]);
                return (
                  <span
                    key={uid}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                      acked
                        ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                        : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-500"
                    }`}
                  >
                    {acked && <CheckCircle2 className="h-3 w-3" />}
                    {memberNames[uid] || "Traveler"}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Withdrawal Impact Simulator */}
      <div className="rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-lg font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Calculator className="h-5 w-5 text-emerald-500" />
              Cancellation Impact Simulator
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Proposed scenarios only — never imposes new financial obligations automatically.
            </p>
          </div>
          {versions.length > 1 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              <History className="h-3.5 w-3.5" /> {versions.length} versions archived
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
              Settlement Scenario
            </label>
            <select
              value={simRule}
              onChange={(e) =>
                setSimRule(e.target.value as CommitmentCancellationRule)
              }
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
            >
              {Object.entries(RULE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
              Members Withdrawing
            </label>
            <input
              type="number"
              min="1"
              max={Math.max(1, (latest?.participantUids.length || members.length || 2) - 1)}
              value={simWithdrawingCount}
              onChange={(e) =>
                setSimWithdrawingCount(Math.max(1, Number(e.target.value) || 1))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
              Refundable Amount ({activeCurrency})
            </label>
            <input
              type="number"
              min="0"
              value={simRefundableMajor}
              onChange={(e) => setSimRefundableMajor(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
              {simRule === "emergency_reserve"
                ? `Emergency Reserve (${activeCurrency})`
                : `Replacement Covers (${activeCurrency})`}
            </label>
            <input
              type="number"
              min="0"
              value={
                simRule === "emergency_reserve"
                  ? simReserveMajor
                  : simReplacementMajor
              }
              onChange={(e) =>
                simRule === "emergency_reserve"
                  ? setSimReserveMajor(e.target.value)
                  : setSimReplacementMajor(e.target.value)
              }
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Original Per Person
            </p>
            <p className="text-lg font-black text-zinc-900 dark:text-white mt-1">
              {formatMinorUnits(simulatorResult.originalPerPersonMinor, activeCurrency)}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Revised Remaining ({simulatorResult.remainingParticipants} left)
            </p>
            <p className="text-lg font-black text-emerald-500 mt-1">
              {formatMinorUnits(simulatorResult.remainingPerPersonMinor, activeCurrency)}
              {simulatorResult.additionalPerRemainingMinor > 0 && (
                <span className="text-xs font-bold text-amber-500 ml-1.5">
                  (+{formatMinorUnits(simulatorResult.additionalPerRemainingMinor, activeCurrency)})
                </span>
              )}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Departing Member Proposed Share
            </p>
            <p className="text-lg font-black text-rose-500 mt-1">
              {formatMinorUnits(simulatorResult.departingMemberOwesMinor, activeCurrency)}
            </p>
          </div>
        </div>

        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {simulatorResult.summary}
        </p>
      </div>
    </div>
  );
}
