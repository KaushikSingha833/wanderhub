import {
  DisruptionSeverity,
  DisruptionType,
  ItinerarySnapshotActivity,
  RecoveryActivityChange,
  RecoveryPlan,
  RefundGuardBooking,
  TravelStyleIntensity,
} from "./adaptiveTypes";
import { classifyRefundGuardBooking } from "./refundGuardMath";
import { evaluateTripReality } from "./realityCheck";
import { formatMinutesTo12Hour, parseTimeToMinutes } from "./timezone";

export interface RescueEngineInput {
  tripStartDate?: string;
  tripEndDate?: string;
  type: DisruptionType;
  severity: DisruptionSeverity;
  targetActivityId?: string;
  targetDate?: string;
  delayMinutes: number;
  activities: ItinerarySnapshotActivity[];
  refundBookings?: RefundGuardBooking[];
  packingCount?: number;
  uncheckedPackingCount?: number;
  vaultDocCount?: number;
  travelStyle?: TravelStyleIntensity;
  accessibleRequired?: boolean;
}

const DURATIONS: Record<string, number> = {
  flight: 120,
  hotel: 45,
  food: 60,
  activity: 90,
};

function getDur(type: string): number {
  return DURATIONS[type?.toLowerCase()] ?? 60;
}

/**
 * Generates up to 3 validated recovery plans (min_cost, min_disruption, best_overall)
 * combining dependency propagation, Reality Check feasibility scoring, and RefundGuard loss estimates.
 */
export function generateRescueRecoveryPlans(
  input: RescueEngineInput
): { affectedActivityIds: string[]; plans: RecoveryPlan[] } {
  const sorted = [...input.activities].sort((a, b) => {
    const dc = (a.date || "").localeCompare(b.date || "");
    if (dc !== 0) return dc;
    return (parseTimeToMinutes(a.time) ?? 9999) - (parseTimeToMinutes(b.time) ?? 9999);
  });

  const targetAct =
    sorted.find((a) => a.id === input.targetActivityId) ||
    sorted.find((a) => !input.targetDate || a.date === input.targetDate) ||
    sorted[0];

  if (!targetAct) {
    return {
      affectedActivityIds: [],
      plans: [
        {
          strategy: "best_overall",
          label: "Manual Contingency Note",
          whyRecommended: "No scheduled activities matched this disruption.",
          whatChangedSummary: "No itinerary changes required yet.",
          preservedCount: 0,
          changedCount: 0,
          estimatedAdditionalCostMinor: 0,
          potentialRefundLossMinor: 0,
          estimatedTimeImpactMinutes: Math.max(0, input.delayMinutes),
          postRecoveryRealityScore: 100,
          unverifiedInfo: ["No activities on itinerary to reschedule."],
          changes: [],
        },
      ],
    };
  }

  const targetDate = input.targetDate || targetAct.date;
  const targetStart = parseTimeToMinutes(targetAct.time) ?? 600;
  const delay = Math.max(0, input.delayMinutes || 0);
  const delayedEnd =
    input.type === "flight_cancellation" ||
    input.type === "train_cancellation" ||
    input.type === "hotel_cancellation" ||
    input.type === "attraction_closure"
      ? targetStart + 180
      : targetStart + Math.max(delay, 60);

  // Estimate potential RefundGuard impact for same-date / affected bookings
  const activeRefundExposureMinor = (input.refundBookings || []).reduce(
    (sum, rb) => {
      const cls = classifyRefundGuardBooking(rb);
      return sum + cls.moneyAtRiskMinor;
    },
    0
  );

  // Build simulated activity lists & change logs for each strategy
  const computeStrategy = (
    strategy: "min_disruption" | "min_cost" | "best_overall"
  ): RecoveryPlan => {
    const changes: RecoveryActivityChange[] = [];
    const revisedActivities: ItinerarySnapshotActivity[] = [];
    let cursorEndMins = targetStart;
    let additionalCostMinor = 0;
    let refundLossMinor = 0;
    let totalTimeShift = 0;

    const isWeatherOrClosure =
      input.type === "bad_weather" || input.type === "attraction_closure";
    const isCancel =
      input.type === "flight_cancellation" ||
      input.type === "train_cancellation" ||
      input.type === "hotel_cancellation";

    for (const act of sorted) {
      const actStart = parseTimeToMinutes(act.time);

      if (act.id === targetAct.id) {
        if (isCancel || isWeatherOrClosure) {
          if (strategy === "min_cost" && act.type !== "hotel") {
            changes.push({
              activityId: act.id,
              title: act.title,
              action: "removed",
              originalDate: act.date,
              originalTime: act.time,
              reason:
                input.type === "bad_weather"
                  ? "Paused due to severe weather alert without paid rebooking."
                  : "Removed after cancellation/closure to avoid rebooking surcharge.",
            });
            refundLossMinor += Math.round(activeRefundExposureMinor * 0.25);
            continue;
          }

          const altTime = formatMinutesTo12Hour(Math.min(1260, targetStart + 120));
          const replacementLabel =
            input.type === "bad_weather"
              ? `Indoor Alternative: ${act.title}`
              : `Rescheduled / Alternate: ${act.title}`;
          revisedActivities.push({
            ...act,
            title: strategy === "best_overall" ? replacementLabel : act.title,
            time: altTime,
          });
          cursorEndMins =
            (parseTimeToMinutes(altTime) ?? targetStart + 120) + getDur(act.type);
          if (strategy !== "min_cost" && isCancel) {
            additionalCostMinor += 1500_00; // conservative buffer for alternate transport/stay
          }
          totalTimeShift += 120;
          changes.push({
            activityId: act.id,
            title: act.title,
            action: strategy === "best_overall" ? "replaced" : "rescheduled",
            originalDate: act.date,
            originalTime: act.time,
            proposedDate: act.date,
            proposedTime: altTime,
            replacementTitle:
              strategy === "best_overall" ? replacementLabel : undefined,
            reason: isWeatherOrClosure
              ? "Swapped / shifted to avoid weather or closure disruption."
              : "Shifted to next feasible departure or replacement slot.",
          });
          continue;
        }

        // Delay case (e.g., 3-hour train delay at 10 AM -> shifts to 1 PM)
        const shiftedStart = Math.min(1320, targetStart + delay);
        const shiftedTime = formatMinutesTo12Hour(shiftedStart);
        revisedActivities.push({ ...act, time: shiftedTime });
        cursorEndMins = shiftedStart + Math.min(getDur(act.type), 45);
        totalTimeShift = Math.max(totalTimeShift, delay);
        changes.push({
          activityId: act.id,
          title: act.title,
          action: "rescheduled",
          originalDate: act.date,
          originalTime: act.time,
          proposedDate: act.date,
          proposedTime: shiftedTime,
          reason: `Adjusted for ${delay}-minute reported disruption.`,
        });
        continue;
      }

      // Events on different days or earlier than target event remain preserved cleanly
      if (act.date !== targetDate || actStart === null || actStart < targetStart) {
        revisedActivities.push(act);
        changes.push({
          activityId: act.id,
          title: act.title,
          action: "preserved",
          originalDate: act.date,
          originalTime: act.time,
          reason: "Unaffected by disruption window.",
        });
        continue;
      }

      // Same-day downstream events after targetStart
      const dependsExplicitly = act.dependsOnActivityIds?.includes(targetAct.id);
      const bufferNeeded = act.type === "hotel" ? 20 : 30;
      const earliestSafe = Math.max(cursorEndMins, delayedEnd - 60) + bufferNeeded;

      if (actStart < earliestSafe || dependsExplicitly) {
        // Collision detected!
        if (
          strategy === "min_cost" &&
          act.type === "activity" &&
          (act.isOptional || earliestSafe > 1200)
        ) {
          changes.push({
            activityId: act.id,
            title: act.title,
            action: "removed",
            originalDate: act.date,
            originalTime: act.time,
            reason: "Dropped discretionary stop to keep hotel/transit bookings intact with zero extra cost.",
          });
          continue;
        }

        if (
          strategy === "best_overall" &&
          earliestSafe > 1140 &&
          act.type === "activity"
        ) {
          // Preserve evening dinner / high-value late slots by moving colliding mid-day sightseeing
          changes.push({
            activityId: act.id,
            title: act.title,
            action: "removed",
            originalDate: act.date,
            originalTime: act.time,
            reason: "Deferred sightseeing to preserve evening group plans and safe rest.",
          });
          continue;
        }

        const newStart = Math.min(1320, earliestSafe);
        const newTime = formatMinutesTo12Hour(newStart);
        revisedActivities.push({ ...act, time: newTime });
        cursorEndMins = newStart + getDur(act.type);
        totalTimeShift += Math.max(0, newStart - actStart);
        changes.push({
          activityId: act.id,
          title: act.title,
          action: "rescheduled",
          originalDate: act.date,
          originalTime: act.time,
          proposedDate: act.date,
          proposedTime: newTime,
          reason:
            act.type === "hotel"
              ? "Notifies hotel of delayed arrival; check-in shifted after arrival."
              : "Shifted cleanly to restore transfer buffer.",
        });
      } else {
        // Evening dinner or downstream event still has safe gap -> preserve!
        revisedActivities.push(act);
        cursorEndMins = Math.max(cursorEndMins, actStart + getDur(act.type));
        changes.push({
          activityId: act.id,
          title: act.title,
          action: "preserved",
          originalDate: act.date,
          originalTime: act.time,
          reason: "Sufficient buffer remains — preserved unchanged.",
        });
      }
    }

    const postReality = evaluateTripReality({
      tripStartDate: input.tripStartDate,
      tripEndDate: input.tripEndDate,
      activities: revisedActivities,
      packingCount: input.packingCount ?? 1,
      uncheckedPackingCount: input.uncheckedPackingCount ?? 0,
      vaultDocCount: input.vaultDocCount ?? 1,
      travelStyle: input.travelStyle ?? "balanced",
      accessibleRequired: input.accessibleRequired,
    });

    const preservedCount = changes.filter((c) => c.action === "preserved").length;
    const changedCount = changes.length - preservedCount;

    const strategyLabels: Record<typeof strategy, string> = {
      min_cost: "Minimum Additional Cost",
      min_disruption: "Minimum Schedule Disruption",
      best_overall: "Best Overall Feasible Plan",
    };

    const strategyWhy: Record<typeof strategy, string> = {
      min_cost:
        "Protects paid/non-refundable reservations and drops only low-impact stops rather than paying change fees.",
      min_disruption:
        "Keeps every planned stop in sequence by compressing afternoon gaps where safe.",
      best_overall:
        "Balances Reality Check feasibility, RefundGuard cancellation safety, and preserves key evening group activities.",
    };

    const unverifiedInfo: string[] = [
      "Carrier / venue availability and late check-in confirmation must be verified directly with providers.",
    ];
    if (isWeatherOrClosure) {
      unverifiedInfo.push(
        "Destination indoor alternative hours should be confirmed before departure."
      );
    }
    if (activeRefundExposureMinor > 0) {
      unverifiedInfo.push(
        "Refund eligibility shown uses recorded RefundGuard policy terms; provider rules apply."
      );
    }

    return {
      strategy,
      label: strategyLabels[strategy],
      whyRecommended: strategyWhy[strategy],
      whatChangedSummary: `${changedCount} event(s) adjusted, ${preservedCount} event(s) preserved. Post-recovery feasibility: ${postReality.score}/100.`,
      preservedCount,
      changedCount,
      estimatedAdditionalCostMinor: additionalCostMinor,
      potentialRefundLossMinor: refundLossMinor,
      estimatedTimeImpactMinutes: totalTimeShift,
      postRecoveryRealityScore: postReality.score,
      fairTripHint:
        additionalCostMinor > 0
          ? "Check FairTrip before accepting optional rebooking costs."
          : "Zero extra per-person cost estimated.",
      unverifiedInfo,
      changes,
    };
  };

  const planBest = computeStrategy("best_overall");
  const planMinCost = computeStrategy("min_cost");
  const planMinDisruption = computeStrategy("min_disruption");

  const affectedActivityIds = Array.from(
    new Set(
      planBest.changes
        .filter((c) => c.action !== "preserved")
        .map((c) => c.activityId)
    )
  );

  return {
    affectedActivityIds,
    plans: [planBest, planMinCost, planMinDisruption],
  };
}

/**
 * Evaluates whether group approval policy is satisfied for applying a Rescue revision.
 */
export function isDisruptionApproved({
  approvals,
  memberCount,
  adminUid,
  policy,
}: {
  approvals: Record<string, "approved" | "rejected">;
  memberCount: number;
  adminUid?: string;
  policy: "admin_or_majority" | "majority" | "admin_only";
}): boolean {
  const approvedCount = Object.values(approvals).filter(
    (v) => v === "approved"
  ).length;
  const adminApproved = Boolean(adminUid && approvals[adminUid] === "approved");
  const majorityNeeded = Math.max(1, Math.floor(memberCount / 2) + 1);

  if (policy === "admin_only") return adminApproved;
  if (policy === "majority") return approvedCount >= majorityNeeded;
  return adminApproved || approvedCount >= majorityNeeded;
}

