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

// ==========================================
// PHASE 3 TYPES: AERO RESCUE & OFFLINE CAPSULE
// ==========================================

export type DisruptionType =
  | "flight_delay"
  | "flight_cancellation"
  | "train_delay"
  | "train_cancellation"
  | "missed_connection"
  | "hotel_cancellation"
  | "hotel_checkin_delay"
  | "attraction_closure"
  | "bad_weather"
  | "road_closure"
  | "traffic_delay"
  | "member_late"
  | "budget_change"
  | "missed_activity"
  | "emergency"
  | "personal_schedule_change";

export type DisruptionSeverity = "low" | "medium" | "high" | "critical";

export type RecoveryStrategyKey = "min_cost" | "min_disruption" | "best_overall";

export interface RecoveryActivityChange {
  activityId: string;
  title: string;
  action: "preserved" | "rescheduled" | "removed" | "replaced";
  originalDate: string;
  originalTime: string;
  proposedDate?: string;
  proposedTime?: string;
  replacementTitle?: string;
  reason: string;
}

export interface RecoveryPlan {
  strategy: RecoveryStrategyKey;
  label: string;
  whyRecommended: string;
  whatChangedSummary: string;
  preservedCount: number;
  changedCount: number;
  estimatedAdditionalCostMinor: number;
  potentialRefundLossMinor: number;
  estimatedTimeImpactMinutes: number;
  postRecoveryRealityScore: number;
  fairTripHint?: string;
  unverifiedInfo: string[];
  changes: RecoveryActivityChange[];
}

export interface TripDisruption {
  id: string;
  tripId: string;
  type: DisruptionType;
  source: "manual" | "weather" | "schedule_conflict" | "booking_change";
  severity: DisruptionSeverity;
  title: string;
  description: string;
  targetActivityId?: string;
  delayMinutes: number;
  affectedActivityIds: string[];
  recoveryPlans: RecoveryPlan[];
  selectedPlanStrategy?: RecoveryStrategyKey;
  approvals: Record<string, "approved" | "rejected">;
  approvalPolicy: "admin_or_majority" | "majority" | "admin_only";
  status: "active" | "proposed" | "applied" | "rolled_back" | "dismissed";
  backupVersionNumber?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type OfflineCapsuleCategory =
  | "itinerary"
  | "tickets_confirmations"
  | "emergency"
  | "crew_contacts"
  | "checklist"
  | "expenses"
  | "vault_metadata";

export type OfflineSyncStatus =
  | "saved_locally"
  | "pending_sync"
  | "synced"
  | "failed"
  | "conflict_review";

export interface OfflineQueuedOperation {
  id: string;
  idempotencyKey: string;
  uid: string;
  tripId: string;
  opType: "add_expense" | "toggle_checklist" | "add_note" | "draft_readiness";
  payload: Record<string, unknown>;
  status: OfflineSyncStatus;
  attempts: number;
  lastAttemptAt?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface OfflineTripCapsule {
  schemaVersion: number;
  uid: string;
  tripId: string;
  tripTitle: string;
  startDate: string;
  endDate: string;
  downloadedAt: string;
  categories: OfflineCapsuleCategory[];
  estimatedBytes: number;
  activities: ItinerarySnapshotActivity[];
  checklist: Array<{ id: string; name: string; isChecked: boolean }>;
  expenses: Array<{
    id: string;
    title: string;
    amount: number;
    category: string;
    payerName: string;
  }>;
  crewContacts: Array<{
    uid: string;
    name: string;
    phone?: string;
    homeCity?: string;
  }>;
  vaultDocs: Array<{
    id: string;
    name: string;
    category: string;
    fileUrl: string;
  }>;
  emergencyCard: {
    emergencyNumbers: string;
    hotelAddress: string;
    trustedContact: string;
    localPhrases: string;
  };
  offlineNotes: Array<{ id: string; text: string; createdAt: string }>;
}

// ==========================================
// PHASE 4 TYPES: PITSTOP, ACCESS, GUARDIAN
// ==========================================

export type PitstopCategory =
  | "toilet"
  | "accessible_toilet"
  | "drinking_water"
  | "charging"
  | "ev_charging"
  | "fuel"
  | "atm"
  | "pharmacy"
  | "hospital"
  | "luggage_storage"
  | "baby_changing"
  | "rest_area"
  | "vehicle_repair"
  | "parking"
  | "wifi"
  | "convenience";

export interface PitstopFacility {
  id: string;
  name: string;
  category: PitstopCategory;
  lat: number;
  lng: number;
  distanceMeters: number;
  estimatedDetourMinutes: number;
  address?: string;
  openingHours?: string;
  accessible?: boolean | null; // null = unknown
  costType: "free" | "paid" | "unknown";
  amenities?: string[];
  sourceAttribution: string;
  verificationStatus: "verified" | "osm_reported" | "community_reported" | "unverified";
  lastVerifiedAt?: string;
  reportCount?: number;
  staleWarning?: boolean;
}

export interface PitstopVerificationReport {
  id: string;
  facilityId: string;
  facilityName: string;
  category: PitstopCategory;
  lat: number;
  lng: number;
  exists: boolean;
  isOpen: boolean;
  cleanlinessRating?: number;
  accessibleConfirmed?: boolean;
  isFree?: boolean;
  note?: string;
  reporterUid: string;
  createdAt: string;
}

export type AccessInfoQuality =
  | "verified"
  | "provider_reported"
  | "community_reported"
  | "unverified"
  | "unknown";

export interface PersonalAccessibilityProfile {
  uid: string;
  tripId: string;
  wheelchairAccess: boolean;
  stepFreeAccess: boolean;
  maxDailyWalkMins: number;
  maxContinuousWalkMins: number;
  restFrequencyMins: number;
  avoidSteepTerrain: boolean;
  accessibleTransportRequired: boolean;
  accessibleToiletRequired: boolean;
  sensorySensitivity: boolean;
  crowdPreference: "quiet" | "moderate" | "any";
  dietaryRequirements: string[];
  foodAllergies: string[];
  strollerFriendly: boolean;
  preferredIntensity: TravelStyleIntensity;
  shareWithGroupConsent: boolean;
  sharedComfortSummary: string[];
  updatedAt: string;
}

export interface AccessEvaluationItem {
  activityId: string;
  title: string;
  date: string;
  walkMins: number;
  infoQuality: AccessInfoQuality;
  conflicts: string[];
  suggestions: string[];
}

export interface AccessEvaluationReport {
  dailyEffort: Array<{
    date: string;
    totalWalkMins: number;
    exceedsDailyCap: boolean;
    needsRestBreaks: boolean;
  }>;
  items: AccessEvaluationItem[];
  unknownVenueCount: number;
  allergenDisclaimer: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  method: "phone" | "email" | "whatsapp";
  value: string;
  notes?: string;
  createdAt: string;
}

export interface GuardianSharePermissions {
  shareLocation: boolean;
  shareDestination: boolean;
  shareCheckinStatus: boolean;
  shareStayContact: boolean;
  shareMedicalNote: boolean;
}

export interface GuardianSession {
  id: string;
  tripId: string;
  ownerUid: string;
  displayName: string;
  sharingActive: boolean;
  checkinIntervalHours: number;
  gracePeriodMinutes: number;
  nextCheckinDueAt: string;
  lastCheckinAt?: string;
  lastCheckinStatus: "safe" | "delayed" | "missed" | "help_requested" | "paused";
  lastKnownLocation?: {
    lat: number;
    lng: number;
    label: string;
    updatedAt: string;
  };
  nextDestination?: string;
  expectedArrival?: string;
  accommodationContact?: string;
  organizerContact?: string;
  sharePermissions: GuardianSharePermissions;
  publicMedicalNote?: string;
  activeShareId?: string;
  activeShareExpiresAt?: string;
  updatedAt: string;
}

export interface GuardianPublicShareView {
  travelerName: string;
  tripTitle: string;
  expiresAt: string;
  lastLocation?: {
    lat: number;
    lng: number;
    label: string;
    updatedAt: string;
  };
  nextDestination?: string;
  expectedArrival?: string;
  checkinStatus?: string;
  accommodationContact?: string;
  organizerContact?: string;
  publicMedicalNote?: string;
  limitationsNotice: string;
}


