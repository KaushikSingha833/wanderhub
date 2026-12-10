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

// ==========================================
// PHASE 2 TYPES: FAIRTRIP, BRANCH, REFUNDGUARD, VERSIONS
// ==========================================

export interface PrivateBudgetPreference {
  uid: string;
  tripId: string;
  currency: string;
  maxBudgetMinor: number;
  preferredMinMinor: number;
  preferredMaxMinor: number;
  accommodationMinor: number;
  foodMinor: number;
  transportMinor: number;
  activityMinor: number;
  emergencyReserveMinor: number;
  optionalActivityMinor: number;
  comfortableExceeding: boolean;
  updatedAt: string;
}

export type BudgetCompatibilityStatus =
  | "compatible"
  | "adjustment_recommended"
  | "consider_lower_cost"
  | "make_activities_optional"
  | "insufficient_responses";

export interface BudgetCompatibilityResult {
  status: BudgetCompatibilityStatus;
  respondentCount: number;
  suppressedForSmallGroup: boolean;
  headline: string;
  guidance: string;
  alternatives: string[];
  evaluatedAt: string;
}

export interface BranchActivityItem {
  id: string;
  title: string;
  time: string;
  location?: string;
  transportPlan?: string;
  reservationRef?: string;
  estimatedCostMinor?: number;
}

export interface TripBranch {
  id: string;
  tripId: string;
  name: string;
  colorTag: "emerald" | "sky" | "amber" | "violet" | "rose";
  organizerUid: string;
  participantUids: string[];
  date: string;
  startTime: string;
  endTime: string;
  meetingLocation: string;
  reunionLocation: string;
  reunionTime: string;
  reunionArrivalBufferMins: number;
  reunionFallbackLocation?: string;
  organizerContact?: string;
  estimatedReturnDurationMins: number;
  delayMinutes?: number;
  delayedArrivalNote?: string;
  activities: BranchActivityItem[];
  privateNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type RefundStatus =
  | "eligible"
  | "cancellation_requested"
  | "refund_requested"
  | "processing"
  | "partially_received"
  | "received"
  | "rejected"
  | "requires_followup";

export type PolicyVerificationStatus =
  | "verified"
  | "ai_extracted_unconfirmed"
  | "manual_unverified"
  | "missing";

export interface RefundGuardBooking {
  id: string;
  tripId: string;
  ownerUid: string;
  provider: string;
  title: string;
  reservationRef: string;
  currency: string;
  bookingAmountMinor: number;
  amountPaidMinor: number;
  remainingPaymentMinor: number;
  paymentDeadline?: string;
  freeCancellationDeadline?: string;
  partialRefundDeadline?: string;
  nonRefundableMinor: number;
  cancellationChargeMinor: number;
  refundProcessingDays?: number;
  originalPolicyText: string;
  policySource: string;
  verificationStatus: PolicyVerificationStatus;
  extractionConfidence?: number;
  reminderIntervalsHours: number[]; // e.g. [168, 72, 24, 3]
  refundStatus: RefundStatus;
  recoveredAmountMinor?: number;
  timeZone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItinerarySnapshotActivity {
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
  estimatedCostMinor?: number;
}

export interface ItineraryVersion {
  id: string;
  tripId: string;
  versionNumber: number;
  label: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  snapshotActivities: ItinerarySnapshotActivity[];
}


