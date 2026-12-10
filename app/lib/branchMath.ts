import { TripBranch } from "./adaptiveTypes";
import { formatMinutesTo12Hour, parseTimeToMinutes } from "./timezone";

export interface BranchReunionEvaluation {
  branchId: string;
  projectedArrivalMinutes: number | null;
  reunionRequiredMinutes: number | null;
  lateByMinutes: number;
  atRisk: boolean;
  projectedArrivalLabel: string;
  warningMessage: string | null;
}

/**
 * Evaluates whether a subgroup branch (including reported delays & return travel time) risks missing the main reunion buffer.
 */
export function evaluateBranchReunionRisk(
  branch: Pick<
    TripBranch,
    | "id"
    | "name"
    | "endTime"
    | "reunionTime"
    | "reunionArrivalBufferMins"
    | "estimatedReturnDurationMins"
    | "delayMinutes"
  >
): BranchReunionEvaluation {
  const endMins = parseTimeToMinutes(branch.endTime);
  const reunionMins = parseTimeToMinutes(branch.reunionTime);

  if (endMins === null || reunionMins === null) {
    return {
      branchId: branch.id,
      projectedArrivalMinutes: null,
      reunionRequiredMinutes: null,
      lateByMinutes: 0,
      atRisk: false,
      projectedArrivalLabel: "Unknown arrival time",
      warningMessage: null,
    };
  }

  const delay = Math.max(0, branch.delayMinutes || 0);
  const returnDuration = Math.max(0, branch.estimatedReturnDurationMins || 0);
  const buffer = Math.max(0, branch.reunionArrivalBufferMins || 0);

  const projectedArrivalMinutes = endMins + delay + returnDuration;
  const reunionTargetLatestArrival = reunionMins - buffer;
  const lateByMinutes = Math.max(0, projectedArrivalMinutes - reunionTargetLatestArrival);
  const atRisk = projectedArrivalMinutes > reunionTargetLatestArrival;

  return {
    branchId: branch.id,
    projectedArrivalMinutes,
    reunionRequiredMinutes: reunionTargetLatestArrival,
    lateByMinutes,
    atRisk,
    projectedArrivalLabel: formatMinutesTo12Hour(projectedArrivalMinutes),
    warningMessage: atRisk
      ? `${branch.name} ETA (${formatMinutesTo12Hour(projectedArrivalMinutes)}) cuts into the ${buffer}-min reunion buffer before ${formatMinutesTo12Hour(reunionMins)} (~${lateByMinutes} min late risk).`
      : null,
  };
}

