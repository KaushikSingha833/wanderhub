import { describe, expect, it } from "vitest";
import { evaluateTripReality } from "../app/lib/realityCheck";
import { calculateWithdrawalImpact } from "../app/lib/commitMath";
import {
  formatMinutesTo12Hour,
  getTripLifecycleMode,
  parseTimeToMinutes,
} from "../app/lib/timezone";

describe("Phase 1: AERO Reality Check Engine", () => {
  it("flags overlapping activities, tight flight transfer, and early hotel check-in with actionable patches", () => {
    const report = evaluateTripReality({
      tripStartDate: "2026-11-10",
      tripEndDate: "2026-11-15",
      activities: [
        {
          id: "a1",
          title: "City Museum Walk",
          type: "activity",
          date: "2026-11-11",
          time: "10:00 AM",
          location: "Old Quarter",
        },
        {
          id: "a2",
          title: "Harbor Boat Tour",
          type: "activity",
          date: "2026-11-11",
          time: "10:45 AM",
          location: "Marina Pier",
        },
        {
          id: "a3",
          title: "Early Check-in at Grand Hotel",
          type: "hotel",
          date: "2026-11-11",
          time: "12:30 PM",
          location: "Downtown",
        },
        {
          id: "a4",
          title: "Evening Domestic Flight",
          type: "flight",
          date: "2026-11-11",
          time: "01:30 PM",
          location: "Terminal 2",
        },
      ],
      packingCount: 5,
      uncheckedPackingCount: 2,
      vaultDocCount: 1,
      totalExpensesMajor: 12000,
      budgetCapMajor: 30000,
      travelStyle: "balanced",
    });

    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain("overlap-a1-a2");
    expect(ids).toContain("buffer-a3-a4");
    expect(ids).toContain("hotel-flight-a3");

    const overlapIssue = report.issues.find((i) => i.id === "overlap-a1-a2");
    expect(overlapIssue?.severity).toBe("critical");
    expect(overlapIssue?.proposedPatch?.activityId).toBe("a2");
    expect(overlapIssue?.proposedPatch?.time).toBeTruthy();

    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThan(100);
  });

  it("separates incomplete/unknown data and never assumes empty trip data is safe", () => {
    const report = evaluateTripReality({
      tripStartDate: "2026-11-10",
      tripEndDate: "2026-11-12",
      activities: [
        {
          id: "f1",
          title: "Morning Flight",
          type: "flight",
          date: "2026-11-10",
          time: "08:00 AM",
        },
      ],
      packingCount: 0,
      uncheckedPackingCount: 0,
      vaultDocCount: 0,
      accessibleRequired: true,
    });

    expect(report.unknownItems.length).toBeGreaterThanOrEqual(3);
    expect(report.unknownItems.some((u) => u.includes("missing booking reference"))).toBe(true);
    expect(report.unknownItems.some((u) => u.includes("Travel Vault"))).toBe(true);
    expect(report.unknownItems.some((u) => u.includes("budget cap not configured"))).toBe(true);
    expect(report.unknownItems.some((u) => u.includes("accessibility verification"))).toBe(true);
    expect(report.issues.some((i) => i.id === "empty-packing")).toBe(true);
  });

  it("detects budget overruns and short overnight sleep windows", () => {
    const report = evaluateTripReality({
      tripStartDate: "2026-11-10",
      tripEndDate: "2026-11-12",
      activities: [
        {
          id: "late",
          title: "Late Night Concert",
          type: "activity",
          date: "2026-11-10",
          time: "10:30 PM",
          location: "Arena",
        },
        {
          id: "early",
          title: "Sunrise Hike",
          type: "activity",
          date: "2026-11-11",
          time: "04:00 AM",
          location: "Ridge Trail",
        },
      ],
      packingCount: 4,
      uncheckedPackingCount: 0,
      vaultDocCount: 2,
      totalExpensesMajor: 35000,
      budgetCapMajor: 25000,
    });

    expect(report.issues.some((i) => i.id === "sleep-2026-11-10-2026-11-11")).toBe(true);
    const budgetIssue = report.issues.find((i) => i.id === "budget-overrun");
    expect(budgetIssue?.severity).toBe("critical");
  });
});

describe("Phase 1: AERO Commit Withdrawal Math (Integer Minor Units)", () => {
  // Acceptance criteria: 6-person trip with ₹24,000 (2,400,000 paise) non-refundable shared expenses
  const TOTAL_MINOR = 2_400_000;

  it("calculates exact withdrawal impact when departing member covers non-refundable share", () => {
    const res = calculateWithdrawalImpact({
      originalParticipants: 6,
      withdrawingCount: 1,
      totalCommittedMinor: TOTAL_MINOR,
      refundableMinor: 0,
      nonRefundableMinor: TOTAL_MINOR,
      rule: "departing_covers_nonrefundable",
    });

    expect(res.originalPerPersonMinor).toBe(400_000);
    expect(res.remainingParticipants).toBe(5);
    expect(res.departingMemberOwesMinor).toBe(400_000);
    expect(res.remainingPerPersonMinor).toBe(400_000);
    expect(res.additionalPerRemainingMinor).toBe(0);
    expect(res.uncoveredShortfallMinor).toBe(0);
  });

  it("redistributes balance across remaining 5 travelers under voluntary split", () => {
    const res = calculateWithdrawalImpact({
      originalParticipants: 6,
      withdrawingCount: 1,
      totalCommittedMinor: TOTAL_MINOR,
      refundableMinor: 0,
      nonRefundableMinor: TOTAL_MINOR,
      rule: "split_remaining_voluntary",
    });

    expect(res.remainingParticipants).toBe(5);
    expect(res.departingMemberOwesMinor).toBe(0);
    expect(res.remainingPerPersonMinor).toBe(480_000); // ₹4,800 each
    expect(res.additionalPerRemainingMinor).toBe(80_000); // +₹800 extra each
  });

  it("handles replacement traveler contribution accurately", () => {
    const res = calculateWithdrawalImpact({
      originalParticipants: 6,
      withdrawingCount: 1,
      totalCommittedMinor: TOTAL_MINOR,
      refundableMinor: 0,
      nonRefundableMinor: TOTAL_MINOR,
      replacementContributionMinor: 400_000,
      rule: "replacement_assumes",
    });

    expect(res.remainingPerPersonMinor).toBe(400_000);
    expect(res.additionalPerRemainingMinor).toBe(0);
    expect(res.uncoveredShortfallMinor).toBe(0);
  });

  it("applies agreed emergency reserve before calculating remaining shortfall", () => {
    const partialReserve = calculateWithdrawalImpact({
      originalParticipants: 6,
      withdrawingCount: 1,
      totalCommittedMinor: TOTAL_MINOR,
      refundableMinor: 0,
      nonRefundableMinor: TOTAL_MINOR,
      emergencyReserveMinor: 150_000, // ₹1,500 reserve covers part of ₹4,000 share
      rule: "emergency_reserve",
    });

    expect(partialReserve.uncoveredShortfallMinor).toBe(250_000);
    expect(partialReserve.departingMemberOwesMinor).toBe(250_000);
  });

  it("safely handles zero participant edge cases", () => {
    const res = calculateWithdrawalImpact({
      originalParticipants: 0,
      totalCommittedMinor: 100_000,
      refundableMinor: 0,
      nonRefundableMinor: 100_000,
      rule: "departing_covers_nonrefundable",
    });
    expect(res.remainingParticipants).toBe(0);
    expect(res.departingMemberOwesMinor).toBe(0);
  });
});

describe("Phase 1: AERO Now & Ready Scheduling Helpers", () => {
  it("parses and formats 12-hour and 24-hour times consistently", () => {
    expect(parseTimeToMinutes("09:30 AM")).toBe(570);
    expect(parseTimeToMinutes("13:45")).toBe(825);
    expect(formatMinutesTo12Hour(825)).toBe("01:45 PM");
  });

  it("derives lifecycle modes based on trip dates", () => {
    expect(getTripLifecycleMode({ startDate: "2099-01-01", endDate: "2099-01-05" })).toBe("pre_trip");
    expect(getTripLifecycleMode({ startDate: "2000-01-01", endDate: "2000-01-05" })).toBe("post_trip");
  });
});
