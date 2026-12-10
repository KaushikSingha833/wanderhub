import {
  FeasibilityIssue,
  FeasibilityReport,
  TravelStyleIntensity,
} from "./adaptiveTypes";
import { formatMinutesTo12Hour, parseTimeToMinutes } from "./timezone";

export interface RealityActivityInput {
  id: string;
  title: string;
  type: string;
  date: string;
  time: string;
  location?: string;
  notes?: string;
  trackingNumber?: string;
  dependsOnActivityIds?: string[];
  openingTime?: string;
  closingTime?: string;
  estimatedWalkMins?: number;
  estimatedTransitMins?: number;
  requiresPermit?: boolean;
  hasPermit?: boolean;
  isOptional?: boolean;
}

export interface RealityCheckInput {
  tripStartDate?: string;
  tripEndDate?: string;
  activities: RealityActivityInput[];
  packingCount: number;
  uncheckedPackingCount: number;
  vaultDocCount: number;
  totalExpensesMajor?: number;
  budgetCapMajor?: number | null;
  travelStyle?: TravelStyleIntensity;
  accessibleRequired?: boolean;
  customBuffers?: {
    airportMins?: number;
    venueMins?: number;
  };
}

const DEFAULT_DURATION_MINS: Record<string, number> = {
  flight: 120,
  hotel: 45,
  food: 60,
  activity: 90,
};

function getActivityDuration(type: string): number {
  return DEFAULT_DURATION_MINS[type?.toLowerCase()] ?? 60;
}

export function evaluateTripReality(
  input: RealityCheckInput
): FeasibilityReport {
  const issues: FeasibilityIssue[] = [];
  const unknownItems: string[] = [];

  let scheduleScore = 100;
  let transportScore = 100;
  let budgetScore = 100;
  let comfortScore = 100;
  let readinessScore = 100;

  const style: TravelStyleIntensity = input.travelStyle || "balanced";
  const maxDailyActivities =
    style === "relaxed" ? 3 : style === "intensive" ? 7 : 5;

  // Group activities by YYYY-MM-DD
  const byDate = new Map<
    string,
    Array<RealityActivityInput & { startMins: number | null }>
  >();

  for (const act of input.activities) {
    if (!act.date) {
      unknownItems.push(`Activity "${act.title}" has no scheduled date.`);
      continue;
    }
    if (
      (input.tripStartDate && act.date < input.tripStartDate) ||
      (input.tripEndDate && act.date > input.tripEndDate)
    ) {
      scheduleScore -= 15;
      issues.push({
        id: `out-of-range-${act.id}`,
        category: "schedule",
        severity: "warning",
        title: `Outside trip dates: ${act.title}`,
        description: `Scheduled on ${act.date}, outside ${input.tripStartDate || "?"} → ${input.tripEndDate || "?"}.`,
        reasoning: "Events outside active trip boundaries may occur before arrival or after departure.",
        affectedActivityIds: [act.id],
        suggestedSolution: `Move "${act.title}" inside ${input.tripStartDate || "start"} to ${input.tripEndDate || "end"}.`,
        estimatedScoreImprovement: 8,
        proposedPatch: input.tripStartDate
          ? { activityId: act.id, date: input.tripStartDate }
          : undefined,
      });
    }

    const startMins = parseTimeToMinutes(act.time);
    if (startMins === null) {
      unknownItems.push(`Activity "${act.title}" (${act.date}) has an unparseable time.`);
    }
    const list = byDate.get(act.date) || [];
    list.push({ ...act, startMins });
    byDate.set(act.date, list);
  }

  const sortedDates = Array.from(byDate.keys()).sort();

  for (let dIdx = 0; dIdx < sortedDates.length; dIdx++) {
    const date = sortedDates[dIdx];
    const dayEvents = (byDate.get(date) || []).sort((a, b) => {
      if (a.startMins === null && b.startMins === null) return 0;
      if (a.startMins === null) return 1;
      if (b.startMins === null) return -1;
      return a.startMins - b.startMins;
    });

    // Density / Comfort check
    if (dayEvents.length > maxDailyActivities) {
      comfortScore -= 18;
      issues.push({
        id: `packed-day-${date}`,
        category: "comfort_accessibility",
        severity: "warning",
        title: `Overpacked day on ${date}`,
        description: `${dayEvents.length} events scheduled (recommended max ${maxDailyActivities} for ${style} pace).`,
        reasoning: "Back-to-back activities without rest intervals cause group fatigue and delays.",
        affectedActivityIds: dayEvents.map((e) => e.id),
        suggestedSolution: "Move 1–2 non-essential stops to a lighter day or mark them optional.",
        estimatedScoreImprovement: 10,
      });
    }

    // Meal break check for busy days spanning noon–evening
    const timedEvents = dayEvents.filter((e) => e.startMins !== null);
    if (timedEvents.length >= 4) {
      const hasFood = timedEvents.some((e) => e.type === "food");
      const span =
        (timedEvents[timedEvents.length - 1].startMins || 0) -
        (timedEvents[0].startMins || 0);
      if (!hasFood && span >= 300) {
        comfortScore -= 12;
        issues.push({
          id: `missing-meal-${date}`,
          category: "comfort_accessibility",
          severity: "info",
          title: `No meal break planned on ${date}`,
          description: `${timedEvents.length} events span ${Math.round(span / 60)} hours without a food stop.`,
          reasoning: "Groups often fall behind schedule when lunch/dinner isn't buffered.",
          affectedActivityIds: [timedEvents[0].id],
          suggestedSolution: "Add a 60-minute meal block midday.",
          estimatedScoreImprovement: 6,
        });
      }
    }

    // Pairwise overlap, transfer buffer, and flight buffer checks
    for (let i = 0; i < timedEvents.length - 1; i++) {
      const curr = timedEvents[i];
      const next = timedEvents[i + 1];
      if (curr.startMins === null || next.startMins === null) continue;

      const currEnd = curr.startMins + getActivityDuration(curr.type);
      const gap = next.startMins - currEnd;

      if (next.startMins < currEnd) {
        const overlapMins = currEnd - next.startMins;
        const suggestedStart = currEnd + 30;
        scheduleScore -= 25;
        issues.push({
          id: `overlap-${curr.id}-${next.id}`,
          category: "schedule",
          severity: "critical",
          title: `Schedule overlap on ${date}`,
          description: `"${curr.title}" overlaps with "${next.title}" by ~${overlapMins} min.`,
          reasoning: "Two sequential activities cannot occupy the same time block for the main group.",
          affectedActivityIds: [curr.id, next.id],
          suggestedSolution: `Shift "${next.title}" to ${formatMinutesTo12Hour(suggestedStart)} to allow a 30-min buffer.`,
          estimatedScoreImprovement: 12,
          proposedPatch:
            suggestedStart < 1410
              ? {
                  activityId: next.id,
                  time: formatMinutesTo12Hour(suggestedStart),
                }
              : undefined,
        });
      } else {
        const differentLocations =
          curr.location &&
          next.location &&
          curr.location.trim().toLowerCase() !== next.location.trim().toLowerCase();

        const requiredGap =
          next.type === "flight" || curr.type === "flight"
            ? input.customBuffers?.airportMins ?? 90
            : differentLocations
            ? input.customBuffers?.venueMins ?? 30
            : 15;

        if (gap < requiredGap) {
          const suggestedStart = currEnd + requiredGap;
          transportScore -= next.type === "flight" ? 28 : 18;
          issues.push({
            id: `buffer-${curr.id}-${next.id}`,
            category: "transportation",
            severity: next.type === "flight" ? "critical" : "warning",
            title:
              next.type === "flight"
                ? `Tight airport transfer before ${next.title}`
                : `Tight transfer buffer on ${date}`,
            description: `Only ${gap} min between "${curr.title}" and "${next.title}" (recommended ${requiredGap} min).`,
            reasoning:
              next.type === "flight"
                ? "Airports and stations require security, baggage, and check-in lead time."
                : "Transit across different venues rarely completes without delay risk.",
            affectedActivityIds: [curr.id, next.id],
            suggestedSolution: `Reschedule "${next.title}" to ${formatMinutesTo12Hour(suggestedStart)} or adjust prior event.`,
            estimatedScoreImprovement: 10,
            proposedPatch:
              suggestedStart < 1410
                ? {
                    activityId: next.id,
                    time: formatMinutesTo12Hour(suggestedStart),
                  }
                : undefined,
          });
        }
      }

      if (!curr.location || !next.location) {
        unknownItems.push(
          `Travel distance unknown on ${date} (missing location on "${!curr.location ? curr.title : next.title}").`
        );
      }
    }

    // Advanced check: opening/closing hours validation when venue hours are explicitly set
    for (const act of timedEvents) {
      if (act.startMins === null) continue;
      if (act.openingTime) {
        const openMins = parseTimeToMinutes(act.openingTime);
        if (openMins !== null && act.startMins < openMins) {
          scheduleScore -= 20;
          issues.push({
            id: `closed-early-${act.id}`,
            category: "schedule",
            severity: "critical",
            title: `Closed at scheduled arrival: ${act.title}`,
            description: `Scheduled for ${act.time}, but venue opens at ${act.openingTime}.`,
            reasoning: "Arriving before posted opening hours causes idle waiting or missed entry.",
            affectedActivityIds: [act.id],
            suggestedSolution: `Shift "${act.title}" to ${formatMinutesTo12Hour(openMins)} or later.`,
            estimatedScoreImprovement: 10,
            proposedPatch: {
              activityId: act.id,
              time: formatMinutesTo12Hour(openMins),
            },
          });
        }
      }
      if (act.closingTime) {
        const closeMins = parseTimeToMinutes(act.closingTime);
        const endMins = act.startMins + getActivityDuration(act.type);
        if (closeMins !== null && (act.startMins >= closeMins || endMins > closeMins)) {
          scheduleScore -= 20;
          const safeStart = Math.max(480, closeMins - getActivityDuration(act.type) - 15);
          issues.push({
            id: `closed-late-${act.id}`,
            category: "schedule",
            severity: "critical",
            title: `Closing conflict: ${act.title}`,
            description: `Ends around ${formatMinutesTo12Hour(endMins)}, past venue closing time (${act.closingTime}).`,
            reasoning: "Insufficient visiting window before closing time.",
            affectedActivityIds: [act.id],
            suggestedSolution: `Start "${act.title}" by ${formatMinutesTo12Hour(safeStart)} or move to an earlier slot.`,
            estimatedScoreImprovement: 10,
            proposedPatch: {
              activityId: act.id,
              time: formatMinutesTo12Hour(safeStart),
            },
          });
        }
      }
    }

    // Advanced check: daily walking and transit load
    const dailyWalk = dayEvents.reduce(
      (sum, ev) => sum + (typeof ev.estimatedWalkMins === "number" ? ev.estimatedWalkMins : 0),
      0
    );
    const dailyTransit = dayEvents.reduce(
      (sum, ev) => sum + (typeof ev.estimatedTransitMins === "number" ? ev.estimatedTransitMins : 0),
      0
    );
    const maxWalk = style === "relaxed" ? 90 : style === "intensive" ? 210 : 150;
    if (dailyWalk > maxWalk) {
      comfortScore -= 16;
      issues.push({
        id: `heavy-walk-${date}`,
        category: "comfort_accessibility",
        severity: "warning",
        title: `Heavy walking load on ${date}`,
        description: `Estimated ${dailyWalk} min of walking exceeds target (${maxWalk} min for ${style} pace).`,
        reasoning: "Cumulative walking fatigue delays afternoon activities and excludes mobility-limited members.",
        affectedActivityIds: dayEvents.map((e) => e.id),
        suggestedSolution: "Insert transit legs or mark 1+ walking stop as optional.",
        estimatedScoreImprovement: 7,
      });
    }
    if (dailyTransit > 240) {
      transportScore -= 14;
      issues.push({
        id: `heavy-transit-${date}`,
        category: "transportation",
        severity: "warning",
        title: `High daily transit time on ${date}`,
        description: `Estimated ${Math.round(dailyTransit / 60)}h+ spent in transit.`,
        reasoning: "Long transfers amplify traffic or weather disruption cascade risk.",
        affectedActivityIds: dayEvents.map((e) => e.id),
        suggestedSolution: "Cluster nearby attractions on the same day to cut cross-city transit.",
        estimatedScoreImprovement: 6,
      });
    }

    // Check hotel check-in before 12:00 PM warning if flight arrives later
    const hotelEvent = timedEvents.find((e) => e.type === "hotel");
    const flightEvent = timedEvents.find((e) => e.type === "flight");
    if (
      hotelEvent &&
      flightEvent &&
      hotelEvent.startMins !== null &&
      flightEvent.startMins !== null &&
      hotelEvent.startMins < flightEvent.startMins + 120
    ) {
      readinessScore -= 12;
      issues.push({
        id: `hotel-flight-${hotelEvent.id}`,
        category: "readiness",
        severity: "warning",
        title: `Early check-in vs flight on ${date}`,
        description: `"${hotelEvent.title}" is scheduled before realistic arrival/transit from "${flightEvent.title}".`,
        reasoning: "Allow ~2 hours from scheduled flight time to reach and check in at accommodation.",
        affectedActivityIds: [flightEvent.id, hotelEvent.id],
        suggestedSolution: `Move check-in reminder to ${formatMinutesTo12Hour(flightEvent.startMins + 120)}.`,
        estimatedScoreImprovement: 6,
        proposedPatch:
          flightEvent.startMins + 120 < 1410
            ? {
                activityId: hotelEvent.id,
                time: formatMinutesTo12Hour(flightEvent.startMins + 120),
              }
            : undefined,
      });
    }

    // Overnight rest check against next consecutive day
    if (dIdx < sortedDates.length - 1) {
      const nextDate = sortedDates[dIdx + 1];
      const nextTimed = (byDate.get(nextDate) || [])
        .filter((e) => e.startMins !== null)
        .sort((a, b) => (a.startMins || 0) - (b.startMins || 0));

      const prevDateObj = new Date(date);
      const nextDateObj = new Date(nextDate);
      const dayDiff = Math.round(
        (nextDateObj.getTime() - prevDateObj.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (dayDiff === 1 && timedEvents.length > 0 && nextTimed.length > 0) {
        const lastPrev = timedEvents[timedEvents.length - 1];
        const firstNext = nextTimed[0];
        if (lastPrev.startMins !== null && firstNext.startMins !== null) {
          const lastPrevEnd = lastPrev.startMins + getActivityDuration(lastPrev.type);
          const restMins = 1440 - lastPrevEnd + firstNext.startMins;
          if (restMins < 360) {
            comfortScore -= 18;
            issues.push({
              id: `sleep-${date}-${nextDate}`,
              category: "comfort_accessibility",
              severity: "warning",
              title: `Short overnight rest (${date} → ${nextDate})`,
              description: `Only ~${(restMins / 60).toFixed(1)}h between "${lastPrev.title}" ending and "${firstNext.title}" starting.`,
              reasoning: "Under 6 hours of overnight rest increases missed morning departures.",
              affectedActivityIds: [lastPrev.id, firstNext.id],
              suggestedSolution: `Delay "${firstNext.title}" to allow at least 6–7 hours of rest.`,
              estimatedScoreImprovement: 8,
            });
          }
        }
      }
    }
  }

  // Advanced check: cross-activity dependency graph & missing permit readiness
  const activityById = new Map(input.activities.map((a) => [a.id, a]));
  for (const act of input.activities) {
    if (act.requiresPermit && !act.hasPermit) {
      readinessScore -= 15;
      issues.push({
        id: `permit-missing-${act.id}`,
        category: "readiness",
        severity: "critical",
        title: `Permit / pass required: ${act.title}`,
        description: `"${act.title}" requires a permit or advance pass that is not yet marked acquired.`,
        reasoning: "On-site entry may be denied without pre-issued permits or timed-entry passes.",
        affectedActivityIds: [act.id],
        suggestedSolution: "Acquire permit and upload proof to Travel Vault.",
        estimatedScoreImprovement: 8,
      });
    }

    if (act.dependsOnActivityIds && act.dependsOnActivityIds.length > 0) {
      const actStart = parseTimeToMinutes(act.time);
      for (const depId of act.dependsOnActivityIds) {
        const dep = activityById.get(depId);
        if (!dep) continue;
        const depStart = parseTimeToMinutes(dep.time);
        const sameOrLaterViolated =
          act.date &&
          dep.date &&
          (act.date < dep.date ||
            (act.date === dep.date &&
              actStart !== null &&
              depStart !== null &&
              actStart < depStart + getActivityDuration(dep.type)));
        if (sameOrLaterViolated) {
          scheduleScore -= 22;
          issues.push({
            id: `dep-order-${dep.id}-${act.id}`,
            category: "schedule",
            severity: "critical",
            title: `Dependency conflict: ${act.title}`,
            description: `"${act.title}" depends on "${dep.title}", which finishes later.`,
            reasoning: "Dependent activities cannot begin before prerequisite transport, check-in, or booking completes.",
            affectedActivityIds: [dep.id, act.id],
            suggestedSolution: `Schedule "${act.title}" after "${dep.title}" finishes.`,
            estimatedScoreImprovement: 10,
          });
        }
      }
    }
  }

  // Booking / preparation readiness
  const missingPnr = input.activities.filter(
    (a) => (a.type === "flight" || a.type === "hotel") && !a.trackingNumber?.trim()
  );
  if (missingPnr.length > 0) {
    readinessScore -= Math.min(20, missingPnr.length * 7);
    unknownItems.push(
      `${missingPnr.length} flight/hotel item(s) missing booking reference / PNR.`
    );
  }

  if (input.packingCount === 0) {
    readinessScore -= 15;
    issues.push({
      id: "empty-packing",
      category: "readiness",
      severity: "info",
      title: "Packing checklist is empty",
      description: "No packing items recorded for this trip yet.",
      reasoning: "Generating a weather-aware checklist early prevents forgotten essentials.",
      affectedActivityIds: [],
      suggestedSolution: "Use AI Suggest inside Checklist to create your packing list.",
      estimatedScoreImprovement: 5,
    });
  } else if (input.uncheckedPackingCount > 0) {
    readinessScore -= Math.min(10, input.uncheckedPackingCount * 2);
  }

  if (input.vaultDocCount === 0) {
    readinessScore -= 15;
    unknownItems.push("No tickets, vouchers, or IDs uploaded to Travel Vault yet.");
  }

  // Budget check
  if (
    typeof input.budgetCapMajor === "number" &&
    input.budgetCapMajor > 0 &&
    typeof input.totalExpensesMajor === "number"
  ) {
    if (input.totalExpensesMajor > input.budgetCapMajor) {
      const overagePct = Math.round(
        ((input.totalExpensesMajor - input.budgetCapMajor) / input.budgetCapMajor) *
          100
      );
      budgetScore -= Math.min(60, 20 + overagePct);
      issues.push({
        id: "budget-overrun",
        category: "budget",
        severity: "critical",
        title: "Trip expenses exceed budget cap",
        description: `Logged expenses exceed target budget by ~${overagePct}%.`,
        reasoning: "Unplanned overages cause end-of-trip settlement friction.",
        affectedActivityIds: [],
        suggestedSolution: "Review Expenses or mark discretionary activities optional.",
        estimatedScoreImprovement: 15,
      });
    } else if (input.totalExpensesMajor > input.budgetCapMajor * 0.85) {
      budgetScore -= 15;
      issues.push({
        id: "budget-warning",
        category: "budget",
        severity: "warning",
        title: "Approaching trip budget limit",
        description: "More than 85% of your target trip budget has already been logged.",
        reasoning: "Leaves a thin buffer for transit delays or on-ground costs.",
        affectedActivityIds: [],
        suggestedSolution: "Keep an emergency buffer before adding new bookings.",
        estimatedScoreImprovement: 5,
      });
    }
  } else {
    unknownItems.push(
      "Trip budget cap not configured — financial feasibility cannot be fully verified."
    );
  }

  if (input.activities.length === 0) {
    scheduleScore = 50;
    unknownItems.push("No itinerary events scheduled yet.");
  }

  if (input.accessibleRequired) {
    unknownItems.push(
      "Step-free / venue accessibility verification requires checking each venue manually."
    );
  }

  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const breakdown = {
    schedule: clamp(scheduleScore),
    transportation: clamp(transportScore),
    budget: clamp(budgetScore),
    comfortAccessibility: clamp(comfortScore),
    readiness: clamp(readinessScore),
  };

  // Exact spec weights: 30% schedule, 20% transport, 20% budget, 15% comfort, 15% readiness
  const weightedScore = Math.round(
    breakdown.schedule * 0.3 +
      breakdown.transportation * 0.2 +
      breakdown.budget * 0.2 +
      breakdown.comfortAccessibility * 0.15 +
      breakdown.readiness * 0.15
  );

  // Deduplicate unknown items
  const uniqueUnknowns = Array.from(new Set(unknownItems));

  return {
    score: clamp(weightedScore),
    breakdown,
    issues: issues.sort((a, b) => {
      const rank = { critical: 0, warning: 1, info: 2, unknown: 3 };
      return rank[a.severity] - rank[b.severity];
    }),
    unknownItems: uniqueUnknowns,
    calculatedAt: new Date().toISOString(),
  };
}

