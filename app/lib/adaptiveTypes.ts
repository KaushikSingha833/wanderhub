export type TravelStyleIntensity = "relaxed" | "balanced" | "intensive";

export type ReadinessStatus =
  | "ready"
  | "getting_ready"
  | "need_5m"
  | "need_10m"
  | "need_15m"
  | "running_late"
  | "at_meeting_point"
  | "joining_separately"
  | "not_participating";

export interface ActivityReadiness {
  uid: string;
  activityId: string;
  status: ReadinessStatus;
  customDelayMinutes?: number;
  updatedAt: string;
}

export type CommitmentCancellationRule =
  | "departing_covers_nonrefundable"
  | "split_remaining_voluntary"
  | "replacement_assumes"
  | "emergency_reserve"
  | "custom";

export interface FinancialCommitment {
  id: string;
  tripId: string;
  version: number;
  currency: string;
  estimatedTotalMinor: number;
  nonRefundableMinor: number;
  depositMinor: number;
  paymentDeadline: string;
  cancellationRule: CommitmentCancellationRule;
  notes: string;
  participantUids: string[];
  acknowledgedBy: Record<string, string>; // uid -> ISO timestamp
  createdBy: string;
  createdAt: string;
}

export type FeasibilitySeverity = "critical" | "warning" | "info" | "unknown";

export interface FeasibilityIssue {
  id: string;
  category:
    | "schedule"
    | "transportation"
    | "budget"
    | "comfort_accessibility"
    | "readiness";
  severity: FeasibilitySeverity;
  title: string;
  description: string;
  reasoning: string;
  affectedActivityIds: string[];
  suggestedSolution: string;
  estimatedScoreImprovement: number;
  proposedPatch?: {
    activityId: string;
    date?: string;
    time?: string;
  };
}

export interface FeasibilityReport {
  score: number;
  breakdown: {
    schedule: number;
    transportation: number;
    budget: number;
    comfortAccessibility: number;
    readiness: number;
  };
  issues: FeasibilityIssue[];
  unknownItems: string[];
  calculatedAt: string;
}

