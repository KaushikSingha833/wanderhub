import {
  AccessEvaluationItem,
  AccessEvaluationReport,
  AccessInfoQuality,
  ItinerarySnapshotActivity,
  PersonalAccessibilityProfile,
} from "./adaptiveTypes";

export interface VenueAccessMetadata {
  activityId: string;
  stepFreeVerified?: boolean;
  hasStairs?: boolean;
  infoQuality?: AccessInfoQuality;
}

/**
 * Evaluates accessibility compatibility against private comfort profile without guessing missing venue facts.
 */
export function evaluateAccessibilityFit(
  activities: ItinerarySnapshotActivity[],
  profile: PersonalAccessibilityProfile,
  venueMetadata: Record<string, VenueAccessMetadata> = {}
): AccessEvaluationReport {
  const byDate = new Map<string, ItinerarySnapshotActivity[]>();
  for (const act of activities) {
    if (!act.date) continue;
    const list = byDate.get(act.date) || [];
    list.push(act);
    byDate.set(act.date, list);
  }

  const dailyEffort: AccessEvaluationReport["dailyEffort"] = [];
  const items: AccessEvaluationItem[] = [];
  let unknownVenueCount = 0;

  for (const [date, dayActs] of Array.from(byDate.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const totalWalkMins = dayActs.reduce(
      (sum, a) => sum + (a.estimatedWalkMins || 0),
      0
    );
    const exceedsDailyCap =
      profile.maxDailyWalkMins > 0 && totalWalkMins > profile.maxDailyWalkMins;
    const needsRestBreaks =
      dayActs.length >= 3 && profile.restFrequencyMins > 0;

    dailyEffort.push({
      date,
      totalWalkMins,
      exceedsDailyCap,
      needsRestBreaks,
    });

    for (const act of dayActs) {
      const meta = venueMetadata[act.id];
      const infoQuality: AccessInfoQuality = meta?.infoQuality || "unknown";
      if (infoQuality === "unknown" || infoQuality === "unverified") {
        unknownVenueCount += 1;
      }

      const conflicts: string[] = [];
      const suggestions: string[] = [];
      const walk = act.estimatedWalkMins || 0;

      if (
        profile.maxContinuousWalkMins > 0 &&
        walk > profile.maxContinuousWalkMins
      ) {
        conflicts.push(
          `Walking segment (~${walk} min) exceeds your ${profile.maxContinuousWalkMins}-min continuous comfort limit.`
        );
        suggestions.push(
          "Insert a rest stop halfway or use local cab/shuttle for this leg."
        );
      }

      if ((profile.wheelchairAccess || profile.stepFreeAccess) && meta?.hasStairs) {
        conflicts.push("Venue indicates stairs or non-step-free access.");
        suggestions.push(
          "Look for an elevator/ramp entrance or mark this stop optional in FairTrip/Branch."
        );
      }

      if (
        (profile.wheelchairAccess || profile.stepFreeAccess) &&
        infoQuality === "unknown"
      ) {
        conflicts.push(
          "Accessibility unverified — missing information is NOT assumed step-free."
        );
        suggestions.push(
          "Contact venue directly to verify step-free entrance and accessible restroom availability."
        );
      }

      if (profile.sensorySensitivity || profile.crowdPreference === "quiet") {
        suggestions.push(
          "Schedule visit during early morning or off-peak afternoon hours for quieter conditions."
        );
      }

      if (
        profile.foodAllergies.length > 0 &&
        act.type === "food"
      ) {
        suggestions.push(
          `Confirm allergen prep directly on-site (${profile.foodAllergies.join(", ")}). Third-party listings do not guarantee allergen safety.`
        );
      }

      items.push({
        activityId: act.id,
        title: act.title,
        date,
        walkMins: walk,
        infoQuality,
        conflicts,
        suggestions,
      });
    }
  }

  return {
    dailyEffort,
    items,
    unknownVenueCount,
    allergenDisclaimer:
      "Accessibility and dietary ratings combine available metadata and user inputs only; always confirm severe allergy or mobility requirements directly with providers.",
  };
}

