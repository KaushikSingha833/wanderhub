import { describe, expect, it } from "vitest";
import {
  calculateParticipantExpenseAllocation,
  evaluateGroupCompatibility,
} from "../app/lib/fairTripMath";
import { evaluateBranchReunionRisk } from "../app/lib/branchMath";
import {
  classifyRefundGuardBooking,
  parseConfirmationDeterministic,
} from "../app/lib/refundGuardMath";
import { evaluateTripReality } from "../app/lib/realityCheck";
import { PrivateBudgetPreference, RefundGuardBooking } from "../app/lib/adaptiveTypes";

function makePrivateBudget(
  uid: string,
  maxMajor: number,
  prefMaxMajor: number,
  accomMajor = 8000
): PrivateBudgetPreference {
  return {
    uid,
    tripId: "trip_1",
    currency: "INR",
    maxBudgetMinor: maxMajor * 100,
    preferredMinMinor: Math.round(prefMaxMajor * 0.7) * 100,
    preferredMaxMinor: prefMaxMajor * 100,
    accommodationMinor: accomMajor * 100,
    foodMinor: 3000 * 100,
    transportMinor: 4000 * 100,
    activityMinor: 3000 * 100,
    emergencyReserveMinor: 2000 * 100,
    optionalActivityMinor: 2000 * 100,
    comfortableExceeding: false,
    updatedAt: "2026-11-01T00:00:00Z",
  };
}

describe("Phase 2: AERO FairTrip Privacy-Preserving Evaluation", () => {
  it("suppresses exact respondent counts on small groups (< 3) and hides individual caps", () => {
    const res = evaluateGroupCompatibility({
      proposedPerPersonMinor: 16000 * 100,
      memberBudgets: [
        makePrivateBudget("u1", 20000, 18000),
        makePrivateBudget("u2", 12000, 10000),
      ],
    });

    expect(res.status).toBe("consider_lower_cost");
    expect(res.suppressedForSmallGroup).toBe(true);
    expect(res.respondentCount).toBe(0);
    expect(res.headline).not.toContain("12000");
    expect(res.guidance).not.toContain("u2");
  });

  it("recommends making premium activities optional when core expenses fit everyone", () => {
    const res = evaluateGroupCompatibility({
      proposedPerPersonMinor: 18000 * 100,
      optionalActivityTotalMinor: 4000 * 100,
      memberBudgets: [
        makePrivateBudget("u1", 25000, 22000),
        makePrivateBudget("u2", 15000, 14000),
        makePrivateBudget("u3", 16000, 15000),
      ],
    });

    expect(res.status).toBe("make_activities_optional");
    expect(res.suppressedForSmallGroup).toBe(false);
    expect(res.respondentCount).toBe(3);
  });

  it("allocates branch-specific expenses strictly to participating UIDs", () => {
    const members = ["u1", "u2", "u3", "u4", "u5", "u6"];
    const alloc = calculateParticipantExpenseAllocation(
      [
        // Shared dinner across all 6 (₹6,000)
        { amountMinor: 6000_00, paidById: "u1" },
        // Diving branch across only u2 and u3 (₹4,000)
        { amountMinor: 4000_00, paidById: "u2", participantUids: ["u2", "u3"] },
      ],
      members
    );

    expect(alloc["u1"].owedShareMinor).toBe(1000_00);
    expect(alloc["u4"].owedShareMinor).toBe(1000_00);
    expect(alloc["u2"].owedShareMinor).toBe(3000_00);
    expect(alloc["u3"].owedShareMinor).toBe(3000_00);
  });
});

describe("Phase 2: AERO Branch Reunion Timing", () => {
  it("flags late arrival risk when branch end + delay + return transit eats reunion buffer", () => {
    const evalRisk = evaluateBranchReunionRisk({
      id: "b1",
      name: "Scuba Branch",
      endTime: "06:00 PM",
      reunionTime: "07:00 PM",
      reunionArrivalBufferMins: 20,
      estimatedReturnDurationMins: 40,
      delayMinutes: 15,
    });

    expect(evalRisk.atRisk).toBe(true);
    expect(evalRisk.projectedArrivalLabel).toBe("06:55 PM");
    expect(evalRisk.lateByMinutes).toBe(15);
  });

  it("marks branch safe when ETA arrives before reunion buffer cutoff", () => {
    const evalSafe = evaluateBranchReunionRisk({
      id: "b2",
      name: "Cafe Shopping",
      endTime: "05:30 PM",
      reunionTime: "07:00 PM",
      reunionArrivalBufferMins: 15,
      estimatedReturnDurationMins: 25,
      delayMinutes: 0,
    });

    expect(evalSafe.atRisk).toBe(false);
    expect(evalSafe.lateByMinutes).toBe(0);
  });
});

describe("Phase 2: AERO RefundGuard Classification & Extraction", () => {
  const baseBooking: RefundGuardBooking = {
    id: "rb1",
    tripId: "t1",
    ownerUid: "u1",
    provider: "Booking.com",
    title: "Coastal Stay",
    reservationRef: "BK-9981",
    currency: "INR",
    bookingAmountMinor: 20000_00,
    amountPaidMinor: 20000_00,
    remainingPaymentMinor: 0,
    freeCancellationDeadline: "2026-12-20T12:00",
    nonRefundableMinor: 0,
    cancellationChargeMinor: 1000_00,
    originalPolicyText: "Free cancellation until 2026-12-20",
    policySource: "Confirmation email",
    verificationStatus: "verified",
    reminderIntervalsHours: [168, 72, 24],
    refundStatus: "eligible",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  it("identifies free_cancellation and transitions cleanly once deadline passes", () => {
    const before = classifyRefundGuardBooking(
      baseBooking,
      new Date("2026-12-10T12:00:00Z")
    );
    expect(before.phase).toBe("free_cancellation");
    expect(before.recoverableNowMinor).toBe(20000_00);
    expect(before.moneyAtRiskMinor).toBe(0);

    const after = classifyRefundGuardBooking(
      baseBooking,
      new Date("2026-12-22T12:00:00Z")
    );
    expect(after.phase).toBe("non_refundable");
    expect(after.recoverableNowMinor).toBe(0);
    expect(after.moneyAtRiskMinor).toBe(20000_00);
  });

  it("extracts explicit PNR, currency amount, provider, and deadline deterministically", () => {
    const parsed = parseConfirmationDeterministic(
      "MakeMyTrip Confirmation # MMT88412 | Total: ₹14,500 | Free cancellation until 2026-12-18"
    );
    expect(parsed.provider.toLowerCase()).toContain("makemytrip");
    expect(parsed.reservationRef).toBe("MMT88412");
    expect(parsed.detectedAmountMajor).toBe(14500);
    expect(parsed.currency).toBe("INR");
    expect(parsed.freeCancellationDeadline).toContain("2026-12-18");
  });
});

describe("Phase 2: Advanced Reality Check", () => {
  it("detects closed attraction timing, prerequisite order, missing permits, and heavy walking", () => {
    const report = evaluateTripReality({
      tripStartDate: "2026-11-10",
      tripEndDate: "2026-11-14",
      activities: [
        {
          id: "checkin",
          title: "Hotel Drop-off & Check-in",
          type: "hotel",
          date: "2026-11-11",
          time: "01:00 PM",
          location: "Center",
          estimatedWalkMins: 80,
        },
        {
          id: "museum",
          title: "National Heritage Museum",
          type: "activity",
          date: "2026-11-11",
          time: "08:00 AM",
          location: "Fort District",
          openingTime: "10:00 AM",
          closingTime: "05:00 PM",
          dependsOnActivityIds: ["checkin"],
          estimatedWalkMins: 95,
          requiresPermit: true,
          hasPermit: false,
        },
      ],
      packingCount: 5,
      uncheckedPackingCount: 0,
      vaultDocCount: 1,
      budgetCapMajor: 30000,
      totalExpensesMajor: 5000,
    });

    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain("closed-early-museum");
    expect(ids).toContain("dep-order-checkin-museum");
    expect(ids).toContain("permit-missing-museum");
    expect(ids).toContain("heavy-walk-2026-11-11");
  });
});

