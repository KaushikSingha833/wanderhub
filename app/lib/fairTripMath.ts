import {
  BudgetCompatibilityResult,
  PrivateBudgetPreference,
} from "./adaptiveTypes";
import { splitMinorUnitsEqually } from "./currency";

export interface FairTripEvalInput {
  proposedPerPersonMinor: number;
  proposedAccommodationPerPersonMinor?: number;
  optionalActivityTotalMinor?: number;
  memberBudgets: PrivateBudgetPreference[];
}

/**
 * Computes privacy-preserving group budget compatibility.
 * Never returns raw individual caps or identifiable member limits; suppresses granular counts on groups < 3.
 */
export function evaluateGroupCompatibility(
  input: FairTripEvalInput
): BudgetCompatibilityResult {
  const evaluatedAt = new Date().toISOString();
  const budgets = input.memberBudgets.filter(
    (b) => typeof b.maxBudgetMinor === "number" && b.maxBudgetMinor > 0
  );
  const respondentCount = budgets.length;

  if (respondentCount < 2) {
    return {
      status: "insufficient_responses",
      respondentCount,
      suppressedForSmallGroup: true,
      headline: "Waiting for more private budget entries",
      guidance:
        "At least 2 group members must save private budgets before group compatibility can be evaluated without risking individual privacy.",
      alternatives: [],
      evaluatedAt,
    };
  }

  const smallGroup = respondentCount < 3;
  const cost = Math.max(0, Math.round(input.proposedPerPersonMinor));
  const optionalCost = Math.max(0, Math.round(input.optionalActivityTotalMinor || 0));
  const coreCostWithoutOptional = Math.max(0, cost - optionalCost);

  let strictOver = 0;
  let softStretchOnly = 0;
  let accomOver = 0;

  for (const b of budgets) {
    const cap = b.maxBudgetMinor;
    const prefMax = b.preferredMaxMinor > 0 ? b.preferredMaxMinor : cap;
    if (cost > cap) {
      if (b.comfortableExceeding && cost <= Math.round(cap * 1.12)) {
        softStretchOnly += 1;
      } else {
        strictOver += 1;
      }
    } else if (cost > prefMax) {
      softStretchOnly += 1;
    }

    if (
      typeof input.proposedAccommodationPerPersonMinor === "number" &&
      input.proposedAccommodationPerPersonMinor > 0 &&
      b.accommodationMinor > 0 &&
      input.proposedAccommodationPerPersonMinor > b.accommodationMinor
    ) {
      accomOver += 1;
    }
  }

  const fitsWithoutOptional =
    optionalCost > 0 &&
    budgets.every((b) => coreCostWithoutOptional <= b.maxBudgetMinor);

  const alternatives: string[] = [];
  if (accomOver > 0) {
    alternatives.push(
      "Consider shared twin/family rooms or mid-tier stays in Voting Room to trim accommodation cost."
    );
  }
  if (optionalCost > 0) {
    alternatives.push(
      "Mark premium tours or adventure add-ons as optional so members can opt out guilt-free."
    );
  }

  if (strictOver === 0 && softStretchOnly === 0) {
    return {
      status: "compatible",
      respondentCount: smallGroup ? 0 : respondentCount,
      suppressedForSmallGroup: smallGroup,
      headline: "Compatible with group preferences",
      guidance:
        "The proposed trip cost aligns within every responding member's private budget comfort zone.",
      alternatives,
      evaluatedAt,
    };
  }

  if (fitsWithoutOptional) {
    return {
      status: "make_activities_optional",
      respondentCount: smallGroup ? 0 : respondentCount,
      suppressedForSmallGroup: smallGroup,
      headline: "Make selected activities optional",
      guidance:
        "Core essentials (stay + transit) fit well, while making add-on activities optional resolves budget friction.",
      alternatives: [
        ...alternatives,
        "Enable opt-in controls on high-cost sightseeing blocks in Itinerary.",
        "Add free walking or scenic alternatives during optional slots.",
      ],
      evaluatedAt,
    };
  }

  if (strictOver > 0) {
    return {
      status: "consider_lower_cost",
      respondentCount: smallGroup ? 0 : respondentCount,
      suppressedForSmallGroup: smallGroup,
      headline: "Consider lower-cost alternatives",
      guidance: smallGroup
        ? "One or more private limits may be strained at this price point. Specific figures stay hidden to protect member privacy."
        : "At least part of the group exceeds their maximum budget at this scenario. Explore lower-cost hotels, transit, or travel dates.",
      alternatives: [
        ...alternatives,
        "Compare off-peak weekday transport or regional trains instead of peak flights.",
        "Bundle casual dining spots alongside one shared celebratory group meal.",
        "Evaluate shifting travel dates by 1–2 days to catch lower nightly room rates.",
      ],
      evaluatedAt,
    };
  }

  return {
    status: "adjustment_recommended",
    respondentCount: smallGroup ? 0 : respondentCount,
    suppressedForSmallGroup: smallGroup,
    headline: "Budget adjustment recommended",
    guidance:
      "The proposal sits near the upper end of preferred spending ranges. Trimming a couple of discretionary items creates a safer buffer.",
    alternatives: [
      ...alternatives,
      "Trim ~10–15% of discretionary activity or dining costs to restore comfort margin.",
    ],
    evaluatedAt,
  };
}

/**
 * Computes participant-specific per-member owed amounts (minor units) for expenses with opt-out support.
 */
export function calculateParticipantExpenseAllocation(
  expenses: Array<{ amountMinor: number; paidById: string; participantUids?: string[] }>,
  allMemberUids: string[]
): Record<string, { paidMinor: number; owedShareMinor: number; netMinor: number }> {
  const balances: Record<string, { paidMinor: number; owedShareMinor: number; netMinor: number }> = {};
  for (const uid of allMemberUids) {
    balances[uid] = { paidMinor: 0, owedShareMinor: 0, netMinor: 0 };
  }

  for (const exp of expenses) {
    if (!balances[exp.paidById]) {
      balances[exp.paidById] = { paidMinor: 0, owedShareMinor: 0, netMinor: 0 };
    }
    balances[exp.paidById].paidMinor += exp.amountMinor;

    const participants =
      exp.participantUids && exp.participantUids.length > 0
        ? exp.participantUids
        : allMemberUids;
    const shares = splitMinorUnitsEqually(exp.amountMinor, participants.length);
    participants.forEach((pUid, idx) => {
      if (!balances[pUid]) {
        balances[pUid] = { paidMinor: 0, owedShareMinor: 0, netMinor: 0 };
      }
      balances[pUid].owedShareMinor += shares[idx] || 0;
    });
  }

  for (const uid of Object.keys(balances)) {
    balances[uid].netMinor = balances[uid].paidMinor - balances[uid].owedShareMinor;
  }

  return balances;
}

