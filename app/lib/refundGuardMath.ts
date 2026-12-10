import { RefundGuardBooking } from "./adaptiveTypes";

export type RefundProtectionPhase =
  | "free_cancellation"
  | "partial_refund"
  | "non_refundable"
  | "payment_due_soon"
  | "refund_in_progress"
  | "overdue_refund"
  | "settled";

export interface RefundBookingClassification {
  phase: RefundProtectionPhase;
  statusLabel: string;
  countdownLabel: string;
  moneyAtRiskMinor: number;
  recoverableNowMinor: number;
  nextDeadlineIso: string | null;
  urgentHoursRemaining: number | null;
}

/**
 * Classifies live deadline & refund state for a booking in RefundGuard without inventing policy terms.
 */
export function classifyRefundGuardBooking(
  booking: RefundGuardBooking,
  nowDate: Date = new Date()
): RefundBookingClassification {
  const nowMs = nowDate.getTime();

  if (booking.refundStatus === "received") {
    return {
      phase: "settled",
      statusLabel: "Refund Received",
      countdownLabel: "Completed",
      moneyAtRiskMinor: 0,
      recoverableNowMinor: 0,
      nextDeadlineIso: null,
      urgentHoursRemaining: null,
    };
  }

  if (
    booking.refundStatus === "cancellation_requested" ||
    booking.refundStatus === "refund_requested" ||
    booking.refundStatus === "processing"
  ) {
    return {
      phase: "refund_in_progress",
      statusLabel:
        booking.refundStatus === "processing"
          ? "Refund Processing"
          : "Cancellation Requested",
      countdownLabel: booking.refundProcessingDays
        ? `Est. ${booking.refundProcessingDays}d processing`
        : "Follow up as needed",
      moneyAtRiskMinor: Math.max(
        0,
        booking.amountPaidMinor - (booking.recoveredAmountMinor || 0)
      ),
      recoverableNowMinor: Math.max(
        0,
        booking.amountPaidMinor - booking.nonRefundableMinor
      ),
      nextDeadlineIso: null,
      urgentHoursRemaining: null,
    };
  }

  if (booking.refundStatus === "requires_followup") {
    return {
      phase: "overdue_refund",
      statusLabel: "Overdue / Follow-up Required",
      countdownLabel: "Action needed",
      moneyAtRiskMinor: Math.max(
        0,
        booking.amountPaidMinor - (booking.recoveredAmountMinor || 0)
      ),
      recoverableNowMinor: Math.max(
        0,
        booking.amountPaidMinor - booking.nonRefundableMinor
      ),
      nextDeadlineIso: null,
      urgentHoursRemaining: null,
    };
  }

  const parseDeadline = (iso?: string): number | null => {
    if (!iso) return null;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? null : ms;
  };

  const freeMs = parseDeadline(booking.freeCancellationDeadline);
  const partialMs = parseDeadline(booking.partialRefundDeadline);
  const payMs = parseDeadline(booking.paymentDeadline);

  const formatDiff = (targetMs: number): { label: string; hours: number } => {
    const diffHours = Math.max(0, Math.round((targetMs - nowMs) / 3600000));
    if (diffHours >= 48) {
      return { label: `${Math.floor(diffHours / 24)}d left`, hours: diffHours };
    }
    return { label: `${diffHours}h left`, hours: diffHours };
  };

  // Payment due alert if remaining payment > 0 and deadline <= 72h away
  if (booking.remainingPaymentMinor > 0 && payMs !== null && payMs > nowMs) {
    const diff = formatDiff(payMs);
    if (diff.hours <= 72) {
      return {
        phase: "payment_due_soon",
        statusLabel: "Balance Payment Due Soon",
        countdownLabel: diff.label,
        moneyAtRiskMinor: booking.remainingPaymentMinor + booking.nonRefundableMinor,
        recoverableNowMinor: Math.max(0, booking.amountPaidMinor - booking.nonRefundableMinor),
        nextDeadlineIso: booking.paymentDeadline || null,
        urgentHoursRemaining: diff.hours,
      };
    }
  }

  if (freeMs !== null && freeMs > nowMs) {
    const diff = formatDiff(freeMs);
    return {
      phase: "free_cancellation",
      statusLabel: "Free Cancellation Active",
      countdownLabel: diff.label,
      moneyAtRiskMinor: Math.max(0, booking.nonRefundableMinor),
      recoverableNowMinor: Math.max(0, booking.amountPaidMinor - booking.nonRefundableMinor),
      nextDeadlineIso: booking.freeCancellationDeadline || null,
      urgentHoursRemaining: diff.hours,
    };
  }

  if (partialMs !== null && partialMs > nowMs) {
    const diff = formatDiff(partialMs);
    const recoverable = Math.max(
      0,
      booking.amountPaidMinor - booking.nonRefundableMinor - booking.cancellationChargeMinor
    );
    return {
      phase: "partial_refund",
      statusLabel: "Partial Refund Window",
      countdownLabel: diff.label,
      moneyAtRiskMinor: Math.max(0, booking.amountPaidMinor - recoverable),
      recoverableNowMinor: recoverable,
      nextDeadlineIso: booking.partialRefundDeadline || null,
      urgentHoursRemaining: diff.hours,
    };
  }

  // If free or partial deadlines both passed (or non-refundable amount equals paid)
  if (
    (freeMs !== null && freeMs <= nowMs) ||
    booking.nonRefundableMinor >= booking.amountPaidMinor
  ) {
    return {
      phase: "non_refundable",
      statusLabel: "Non-Refundable Window",
      countdownLabel: "Deadline passed",
      moneyAtRiskMinor: booking.amountPaidMinor,
      recoverableNowMinor: 0,
      nextDeadlineIso: null,
      urgentHoursRemaining: null,
    };
  }

  return {
    phase: "free_cancellation",
    statusLabel: "Policy Unverified",
    countdownLabel: "No deadline recorded",
    moneyAtRiskMinor: booking.amountPaidMinor,
    recoverableNowMinor: 0,
    nextDeadlineIso: null,
    urgentHoursRemaining: null,
  };
}

/**
 * Deterministic fallback parser for pasted booking confirmation text.
 * Never invents missing policies; extracts explicit dates, reference IDs, and currency amounts only when found.
 */
export function parseConfirmationDeterministic(rawText: string): {
  provider: string;
  reservationRef: string;
  detectedAmountMajor: number | null;
  currency: string;
  freeCancellationDeadline: string;
  nonRefundableDetected: boolean;
  confidence: number;
} {
  const clean = rawText.slice(0, 6000);
  const pnrMatch = clean.match(
    /(?:PNR|Booking\s*(?:Ref|ID|Reference|#)|Confirmation\s*(?:#|Code|No\.?))\s*[:#-]?\s*([A-Z0-9-]{5,18})/i
  );
  const amountMatch = clean.match(
    /(?:₹|INR|Rs\.?|USD|\$|EUR|€)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  const dateMatch = clean.match(
    /(?:free\s+cancel(?:lation)?(?:\s+until|\s+before|\s+by)?\s*[:\-]?\s*)(\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i
  );
  const providerMatch = clean.match(
    /(MakeMyTrip|Goibibo|Booking\.com|Airbnb|Agoda|Expedia|IndiGo|Air\s*India|Vistara|IRCTC|Akasa|SpiceJet)/i
  );

  let isoDate = "";
  if (dateMatch?.[1]) {
    const parsed = new Date(dateMatch[1]);
    if (!Number.isNaN(parsed.getTime())) {
      isoDate = parsed.toISOString().slice(0, 16);
    }
  }

  const lower = clean.toLowerCase();
  const nonRefundableDetected =
    lower.includes("non-refundable") || lower.includes("non refundable");

  let currency = "INR";
  if (lower.includes("usd") || clean.includes("$")) currency = "USD";
  if (lower.includes("eur") || clean.includes("€")) currency = "EUR";

  const detectedAmountMajor = amountMatch?.[1]
    ? Number(amountMatch[1].replace(/,/g, ""))
    : null;

  let signals = 0;
  if (pnrMatch) signals += 1;
  if (detectedAmountMajor !== null) signals += 1;
  if (isoDate) signals += 1;
  if (providerMatch) signals += 1;

  return {
    provider: providerMatch?.[1] || "",
    reservationRef: pnrMatch?.[1] || "",
    detectedAmountMajor:
      detectedAmountMajor !== null && Number.isFinite(detectedAmountMajor)
        ? detectedAmountMajor
        : null,
    currency,
    freeCancellationDeadline: isoDate,
    nonRefundableDetected,
    confidence: Math.min(0.9, 0.2 + signals * 0.18),
  };
}

