"use client";

import { useEffect, useMemo, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  PolicyVerificationStatus,
  RefundGuardBooking,
  RefundStatus,
} from "../lib/adaptiveTypes";
import { classifyRefundGuardBooking } from "../lib/refundGuardMath";
import {
  formatMinorUnits,
  fromMinorUnits,
  toMinorUnits,
} from "../lib/currency";
import { emitAeroEvent } from "../lib/events";
import {
  AlertTriangle,
  Bell,
  Clock,
  FileSearch,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

const REFUND_STATUS_OPTIONS: Array<{ value: RefundStatus; label: string }> = [
  { value: "eligible", label: "Eligible" },
  { value: "cancellation_requested", label: "Cancellation Requested" },
  { value: "refund_requested", label: "Refund Requested" },
  { value: "processing", label: "Processing" },
  { value: "partially_received", label: "Partially Received" },
  { value: "received", label: "Received" },
  { value: "rejected", label: "Rejected" },
  { value: "requires_followup", label: "Requires Follow-up" },
];

export default function AeroRefundGuardPanel({
  tripId,
  user,
  currency = "INR",
}: {
  tripId: string;
  user: FirebaseUser;
  currency?: string;
}) {
  const [bookings, setBookings] = useState<RefundGuardBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Extraction drawer state
  const [rawConfirmation, setRawConfirmation] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionConfidence, setExtractionConfidence] = useState<number | null>(
    null
  );
  const [verificationStatus, setVerificationStatus] =
    useState<PolicyVerificationStatus>("manual_unverified");

  // Booking form fields
  const [provider, setProvider] = useState("");
  const [title, setTitle] = useState("");
  const [reservationRef, setReservationRef] = useState("");
  const [amountMajor, setAmountMajor] = useState("");
  const [paidMajor, setPaidMajor] = useState("");
  const [nonRefMajor, setNonRefMajor] = useState("");
  const [chargeMajor, setChargeMajor] = useState("");
  const [freeCancelDeadline, setFreeCancelDeadline] = useState("");
  const [partialDeadline, setPartialDeadline] = useState("");
  const [paymentDeadline, setPaymentDeadline] = useState("");
  const [policyText, setPolicyText] = useState("");
  const [reminderHours, setReminderHours] = useState<number[]>([168, 72, 24, 3]);
  const [isSaving, setIsSaving] = useState(false);
  const [viewingPolicyId, setViewingPolicyId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "refund_guard"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setBookings(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RefundGuardBooking, "id">),
        }))
      );
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const summary = useMemo(() => {
    let atRisk = 0;
    let recoverable = 0;
    let urgentCount = 0;
    for (const b of bookings) {
      const c = classifyRefundGuardBooking(b);
      atRisk += c.moneyAtRiskMinor;
      recoverable += c.recoverableNowMinor;
      if (c.urgentHoursRemaining !== null && c.urgentHoursRemaining <= 72) {
        urgentCount += 1;
      }
    }
    return { atRisk, recoverable, urgentCount };
  }, [bookings]);

  const handleExtractText = async () => {
    if (rawConfirmation.trim().length < 10 || isExtracting) return;
    setIsExtracting(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/refundguard/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: rawConfirmation }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.provider) setProvider(data.provider);
        if (data.title) setTitle(data.title);
        if (data.reservationRef) setReservationRef(data.reservationRef);
        if (data.detectedAmountMajor) {
          setAmountMajor(String(data.detectedAmountMajor));
          setPaidMajor(String(data.amountPaidMajor ?? data.detectedAmountMajor));
        }
        if (data.freeCancellationDeadline)
          setFreeCancelDeadline(data.freeCancellationDeadline);
        if (data.partialRefundDeadline)
          setPartialDeadline(data.partialRefundDeadline);
        if (data.paymentDeadline) setPaymentDeadline(data.paymentDeadline);
        if (data.nonRefundableMajor)
          setNonRefMajor(String(data.nonRefundableMajor));
        if (data.cancellationChargeMajor)
          setChargeMajor(String(data.cancellationChargeMajor));
        setPolicyText(rawConfirmation.trim());
        setExtractionConfidence(
          typeof data.confidence === "number" ? data.confidence : 0.6
        );
        setVerificationStatus(
          data.verificationStatus || "ai_extracted_unconfirmed"
        );
      }
    } catch (err) {
      console.error("Failed extracting confirmation:", err);
    } finally {
      setIsExtracting(false);
    }
  };

  const toggleReminderHour = (hr: number) => {
    setReminderHours((prev) =>
      prev.includes(hr) ? prev.filter((x) => x !== hr) : [...prev, hr]
    );
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;
    setIsSaving(true);
    try {
      const totalMinor = toMinorUnits(Number(amountMajor) || 0, currency);
      const paidMinor = toMinorUnits(Number(paidMajor) || 0, currency);
      const remainingMinor = Math.max(0, totalMinor - paidMinor);
      const nowIso = new Date().toISOString();

      await addDoc(collection(db, "trips", tripId, "refund_guard"), {
        tripId,
        ownerUid: user.uid,
        provider: provider.trim() || "Direct / Provider",
        title: title.trim(),
        reservationRef: reservationRef.trim(),
        currency,
        bookingAmountMinor: totalMinor,
        amountPaidMinor: paidMinor,
        remainingPaymentMinor: remainingMinor,
        paymentDeadline: paymentDeadline || "",
        freeCancellationDeadline: freeCancelDeadline || "",
        partialRefundDeadline: partialDeadline || "",
        nonRefundableMinor: toMinorUnits(Number(nonRefMajor) || 0, currency),
        cancellationChargeMinor: toMinorUnits(Number(chargeMajor) || 0, currency),
        originalPolicyText: policyText.trim(),
        policySource: rawConfirmation ? "Pasted confirmation" : "Manual entry",
        verificationStatus:
          verificationStatus === "ai_extracted_unconfirmed"
            ? "verified"
            : verificationStatus,
        extractionConfidence: extractionConfidence ?? undefined,
        reminderIntervalsHours: reminderHours,
        refundStatus: "eligible" as RefundStatus,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      emitAeroEvent("booking.updated", { title: title.trim() }, { tripId, actorUid: user.uid });
      setShowAddForm(false);
      setRawConfirmation("");
      setTitle("");
      setProvider("");
      setReservationRef("");
      setAmountMajor("");
      setPaidMajor("");
      setNonRefMajor("");
      setChargeMajor("");
      setFreeCancelDeadline("");
      setPartialDeadline("");
      setPaymentDeadline("");
      setPolicyText("");
      setExtractionConfidence(null);
    } catch (err) {
      console.error("Failed saving RefundGuard booking:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStatus = async (bookingId: string, status: RefundStatus) => {
    try {
      await updateDoc(doc(db, "trips", tripId, "refund_guard", bookingId), {
        refundStatus: status,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed updating refund status:", err);
    }
  };

  const handleConfirmPolicy = async (bookingId: string) => {
    try {
      await updateDoc(doc(db, "trips", tripId, "refund_guard", bookingId), {
        verificationStatus: "verified",
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed confirming policy:", err);
    }
  };

  const handleDeleteBooking = async (bookingId: string) => {
    try {
      await deleteDoc(doc(db, "trips", tripId, "refund_guard", bookingId));
    } catch (err) {
      console.error("Failed deleting booking:", err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl border border-emerald-500/25 bg-emerald-500/[0.06] p-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Recoverable Now
          </p>
          <p className="text-2xl font-black text-zinc-900 dark:text-white mt-1">
            {formatMinorUnits(summary.recoverable, currency)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Based on active free/partial windows
          </p>
        </div>

        <div className="rounded-3xl border border-rose-500/25 bg-rose-500/[0.06] p-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 dark:text-rose-400">
            Money at Risk
          </p>
          <p className="text-2xl font-black text-zinc-900 dark:text-white mt-1">
            {formatMinorUnits(summary.atRisk, currency)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Non-refundable or unpaid exposure
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
              Urgent Deadlines (&le;72h)
            </p>
            <p className="text-2xl font-black text-zinc-900 dark:text-white mt-1">
              {summary.urgentCount}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-colors flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Add Booking
          </button>
        </div>
      </div>

      {/* Add + AI Policy Extractor Form */}
      {showAddForm && (
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/95 p-6 shadow-2xl space-y-5">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <FileSearch className="h-4 w-4" /> Paste Booking Confirmation / Policy
              </p>
              {extractionConfidence !== null && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white dark:bg-black border border-emerald-500/30">
                  Confidence: {Math.round(extractionConfidence * 100)}%
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={rawConfirmation}
              onChange={(e) => setRawConfirmation(e.target.value)}
              placeholder="Paste booking email text here (e.g. Booking.com PNR ABC123, ₹18,500, Free cancellation until 2026-11-08)..."
              className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 p-3 text-xs outline-none focus:border-emerald-500"
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-zinc-500">
                Extracted terms preserve the original text and require your confirmation.
              </p>
              <button
                type="button"
                onClick={handleExtractText}
                disabled={isExtracting || rawConfirmation.trim().length < 10}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50"
              >
                {isExtracting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Extract Policy
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveBooking} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Booking Title (e.g. Seafront Resort)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Provider (e.g. MakeMyTrip / Indigo)"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Reference / PNR"
                value={reservationRef}
                onChange={(e) => setReservationRef(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Total ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={amountMajor}
                  onChange={(e) => setAmountMajor(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Paid ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={paidMajor}
                  onChange={(e) => setPaidMajor(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Non-Refundable ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={nonRefMajor}
                  onChange={(e) => setNonRefMajor(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Cancel Fee ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={chargeMajor}
                  onChange={(e) => setChargeMajor(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Free Cancellation Deadline
                </label>
                <input
                  type="datetime-local"
                  value={freeCancelDeadline}
                  onChange={(e) => setFreeCancelDeadline(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Partial Refund Deadline
                </label>
                <input
                  type="datetime-local"
                  value={partialDeadline}
                  onChange={(e) => setPartialDeadline(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Balance Payment Deadline
                </label>
                <input
                  type="datetime-local"
                  value={paymentDeadline}
                  onChange={(e) => setPaymentDeadline(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5 text-emerald-500" /> Reminders:
                </span>
                {[
                  { hr: 168, label: "7d" },
                  { hr: 72, label: "3d" },
                  { hr: 24, label: "24h" },
                  { hr: 3, label: "3h" },
                ].map((opt) => (
                  <button
                    key={opt.hr}
                    type="button"
                    onClick={() => toggleReminderHour(opt.hr)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      reminderHours.includes(opt.hr)
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                        : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-white/10 text-zinc-500"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest"
              >
                {isSaving ? "Saving..." : "Confirm & Save Protection"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Booking Refund Cards */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-zinc-500 py-8">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading RefundGuard bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/10 p-10 text-center">
          <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
            No bookings tracked in RefundGuard yet
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Add hotel or transport bookings to track free-cancellation countdowns and refund states.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const info = classifyRefundGuardBooking(b);
            const isPolicyOpen = viewingPolicyId === b.id;

            return (
              <div
                key={b.id}
                className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-5 shadow-md space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                          info.phase === "free_cancellation"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : info.phase === "non_refundable" ||
                              info.phase === "overdue_refund"
                            ? "bg-rose-500/15 text-rose-500"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {info.statusLabel}
                      </span>
                      <span className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {info.countdownLabel}
                      </span>
                      {b.verificationStatus !== "verified" && (
                        <button
                          type="button"
                          onClick={() => handleConfirmPolicy(b.id)}
                          className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"
                        >
                          <AlertTriangle className="h-3 w-3" /> Unconfirmed • Tap to verify
                        </button>
                      )}
                    </div>
                    <h4 className="text-lg font-black text-zinc-900 dark:text-white">
                      {b.title}
                    </h4>
                    <p className="text-xs text-zinc-500">
                      {b.provider}
                      {b.reservationRef ? ` • Ref: ${b.reservationRef}` : ""} • Paid{" "}
                      {formatMinorUnits(b.amountPaidMinor, b.currency || currency)} /{" "}
                      {formatMinorUnits(b.bookingAmountMinor, b.currency || currency)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Refund status for ${b.title}`}
                      value={b.refundStatus}
                      onChange={(e) =>
                        handleUpdateStatus(b.id, e.target.value as RefundStatus)
                      }
                      className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-xs font-semibold"
                    >
                      {REFUND_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteBooking(b.id)}
                      title="Delete booking record"
                      className="p-2 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-zinc-50 dark:bg-white/[0.03] rounded-2xl p-3 border border-zinc-200/70 dark:border-white/5">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                      Recoverable Now
                    </span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      {formatMinorUnits(info.recoverableNowMinor, b.currency || currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                      At Risk
                    </span>
                    <span className="font-black text-rose-500">
                      {formatMinorUnits(info.moneyAtRiskMinor, b.currency || currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                      Remaining Due
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-white">
                      {fromMinorUnits(b.remainingPaymentMinor, b.currency || currency)}{" "}
                      {b.currency || currency}
                    </span>
                  </div>
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setViewingPolicyId(isPolicyOpen ? null : b.id)
                      }
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {isPolicyOpen ? "Hide Policy Source" : "View Policy Source"}
                    </button>
                  </div>
                </div>

                {isPolicyOpen && (
                  <div className="rounded-xl bg-zinc-100 dark:bg-zinc-900 p-3 text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                    <p className="font-bold text-[10px] uppercase tracking-widest text-zinc-500">
                      Source: {b.policySource}
                    </p>
                    <p className="whitespace-pre-wrap">
                      {b.originalPolicyText || "No raw policy text archived."}
                    </p>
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

