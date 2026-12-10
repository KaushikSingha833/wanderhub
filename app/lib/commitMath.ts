import { CommitmentCancellationRule } from "./adaptiveTypes";
import { splitMinorUnitsEqually } from "./currency";

export interface WithdrawalScenarioInput {
  originalParticipants: number;
  withdrawingCount?: number;
  totalCommittedMinor: number;
  refundableMinor: number;
  nonRefundableMinor: number;
  emergencyReserveMinor?: number;
  replacementContributionMinor?: number;
  rule: CommitmentCancellationRule;
}

export interface WithdrawalScenarioResult {
  originalPerPersonMinor: number;
  remainingParticipants: number;
  remainingPerPersonMinor: number;
  departingMemberOwesMinor: number;
  additionalPerRemainingMinor: number;
  uncoveredShortfallMinor: number;
  summary: string;
}

/**
 * Computes exact minor-unit cancellation & withdrawal financial impacts without automatic obligations.
 */
export function calculateWithdrawalImpact({
  originalParticipants,
  withdrawingCount = 1,
  totalCommittedMinor,
  refundableMinor,
  nonRefundableMinor,
  emergencyReserveMinor = 0,
  replacementContributionMinor = 0,
  rule,
}: WithdrawalScenarioInput): WithdrawalScenarioResult {
  if (originalParticipants <= 0) {
    return {
      originalPerPersonMinor: 0,
      remainingParticipants: 0,
      remainingPerPersonMinor: 0,
      departingMemberOwesMinor: 0,
      additionalPerRemainingMinor: 0,
      uncoveredShortfallMinor: 0,
      summary: "No participants configured.",
    };
  }

  const cleanWithdrawing = Math.max(
    1,
    Math.min(withdrawingCount, originalParticipants - 1)
  );
  const remainingParticipants = Math.max(1, originalParticipants - cleanWithdrawing);

  const originalShares = splitMinorUnitsEqually(
    totalCommittedMinor,
    originalParticipants
  );
  const originalPerPersonMinor = originalShares[0] || 0;

  const nonRefShares = splitMinorUnitsEqually(
    nonRefundableMinor,
    originalParticipants
  );
  const departingNonRefShare = nonRefShares
    .slice(0, cleanWithdrawing)
    .reduce((sum, v) => sum + v, 0);

  const netCommittedAfterRefund = Math.max(0, totalCommittedMinor - refundableMinor);

  if (rule === "departing_covers_nonrefundable") {
    const remainingTotal = Math.max(
      0,
      netCommittedAfterRefund - departingNonRefShare
    );
    const remainingPerPersonMinor =
      splitMinorUnitsEqually(remainingTotal, remainingParticipants)[0] || 0;
    return {
      originalPerPersonMinor,
      remainingParticipants,
      remainingPerPersonMinor,
      departingMemberOwesMinor: departingNonRefShare,
      additionalPerRemainingMinor: Math.max(
        0,
        remainingPerPersonMinor - originalPerPersonMinor
      ),
      uncoveredShortfallMinor: 0,
      summary:
        "Departing member covers their agreed share of non-refundable expenses; remaining crew avoids extra burden.",
    };
  }

  if (rule === "split_remaining_voluntary") {
    const remainingPerPersonMinor =
      splitMinorUnitsEqually(netCommittedAfterRefund, remainingParticipants)[0] ||
      0;
    return {
      originalPerPersonMinor,
      remainingParticipants,
      remainingPerPersonMinor,
      departingMemberOwesMinor: 0,
      additionalPerRemainingMinor: Math.max(
        0,
        remainingPerPersonMinor - originalPerPersonMinor
      ),
      uncoveredShortfallMinor: 0,
      summary:
        "Remaining travelers voluntarily redistribute the net non-refundable balance equally.",
    };
  }

  if (rule === "replacement_assumes") {
    const remainingAfterReplacement = Math.max(
      0,
      netCommittedAfterRefund - replacementContributionMinor
    );
    const remainingPerPersonMinor =
      splitMinorUnitsEqually(
        remainingAfterReplacement,
        remainingParticipants
      )[0] || 0;
    const shortfall = Math.max(
      0,
      departingNonRefShare - replacementContributionMinor
    );
    return {
      originalPerPersonMinor,
      remainingParticipants,
      remainingPerPersonMinor,
      departingMemberOwesMinor: shortfall,
      additionalPerRemainingMinor: Math.max(
        0,
        remainingPerPersonMinor - originalPerPersonMinor
      ),
      uncoveredShortfallMinor: shortfall,
      summary:
        "A replacement traveler covers eligible shared expenses; any remaining gap stays itemized.",
    };
  }

  if (rule === "emergency_reserve") {
    const reserveUsed = Math.min(emergencyReserveMinor, departingNonRefShare);
    const residual = Math.max(0, netCommittedAfterRefund - reserveUsed);
    const remainingPerPersonMinor =
      splitMinorUnitsEqually(residual, remainingParticipants)[0] || 0;
    return {
      originalPerPersonMinor,
      remainingParticipants,
      remainingPerPersonMinor,
      departingMemberOwesMinor: Math.max(0, departingNonRefShare - reserveUsed),
      additionalPerRemainingMinor: Math.max(
        0,
        remainingPerPersonMinor - originalPerPersonMinor
      ),
      uncoveredShortfallMinor: Math.max(0, departingNonRefShare - reserveUsed),
      summary:
        "Agreed emergency reserve absorbs eligible non-refundable shortfall first.",
    };
  }

  // Custom negotiated fallback
  const remainingPerPersonMinor =
    splitMinorUnitsEqually(netCommittedAfterRefund, remainingParticipants)[0] || 0;
  return {
    originalPerPersonMinor,
    remainingParticipants,
    remainingPerPersonMinor,
    departingMemberOwesMinor: departingNonRefShare,
    additionalPerRemainingMinor: Math.max(
      0,
      remainingPerPersonMinor - originalPerPersonMinor
    ),
    uncoveredShortfallMinor: 0,
    summary:
      "Custom negotiated settlement — group members must review and approve any adjustments.",
  };
}
