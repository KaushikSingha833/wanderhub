import crypto from "crypto";
import {
  GuardianPublicShareView,
  GuardianSession,
} from "./adaptiveTypes";

export interface StoredGuardianShareDoc {
  tokenHash: string;
  tripId: string;
  tripTitle: string;
  ownerUid: string;
  revoked: boolean;
  expiresAt: string;
  createdAt: string;
  sessionSnapshot: GuardianSession;
}

/**
 * Generates a cryptographically secure 256-bit random share token (raw shown once, hash stored).
 */
export function generateGuardianShareToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  return {
    rawToken,
    tokenHash: hashGuardianToken(rawToken),
  };
}

export function hashGuardianToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Enforces strict permission minimization, revocation, and expiry on public Guardian share views.
 * Never returns unrelated trips, financial records, Vault docs, or chats.
 */
export function buildSanitizedGuardianView(
  docData: StoredGuardianShareDoc,
  nowMs: number = Date.now()
): { valid: true; view: GuardianPublicShareView } | { valid: false; reason: string } {
  if (docData.revoked) {
    return { valid: false, reason: "This safety sharing link was revoked by the traveler." };
  }
  const expMs = new Date(docData.expiresAt).getTime();
  if (Number.isNaN(expMs) || expMs <= nowMs) {
    return { valid: false, reason: "This temporary safety sharing link has expired." };
  }
  const s = docData.sessionSnapshot;
  if (!s || !s.sharingActive) {
    return { valid: false, reason: "Safety sharing is currently paused by the traveler." };
  }

  const perms = s.sharePermissions;
  const view: GuardianPublicShareView = {
    travelerName: s.displayName || "AERO Traveler",
    tripTitle: docData.tripTitle || "Active Trip",
    expiresAt: docData.expiresAt,
    limitationsNotice:
      "Displays only the traveler's latest voluntarily shared update. Web apps cannot continuously track location when closed or offline.",
  };

  if (perms.shareLocation && s.lastKnownLocation) {
    view.lastLocation = s.lastKnownLocation;
  }
  if (perms.shareDestination) {
    if (s.nextDestination) view.nextDestination = s.nextDestination;
    if (s.expectedArrival) view.expectedArrival = s.expectedArrival;
  }
  if (perms.shareCheckinStatus) {
    view.checkinStatus = s.lastCheckinStatus;
  }
  if (perms.shareStayContact) {
    if (s.accommodationContact) view.accommodationContact = s.accommodationContact;
    if (s.organizerContact) view.organizerContact = s.organizerContact;
  }
  if (perms.shareMedicalNote && s.publicMedicalNote) {
    view.publicMedicalNote = s.publicMedicalNote;
  }

  return { valid: true, view };
}

export type MissedCheckinStage =
  | "on_schedule"
  | "overdue_first_reminder"
  | "in_grace_period"
  | "grace_elapsed_notify_authorized_contact";

/**
 * Multi-stage missed check-in state machine: does not interpret missed check-in as confirmed emergency.
 */
export function evaluateCheckinGraceState(
  session: Pick<
    GuardianSession,
    "sharingActive" | "nextCheckinDueAt" | "gracePeriodMinutes" | "lastCheckinStatus"
  >,
  nowDate: Date = new Date()
): {
  stage: MissedCheckinStage;
  minutesPastDue: number;
  message: string;
} {
  if (!session.sharingActive || session.lastCheckinStatus === "paused") {
    return {
      stage: "on_schedule",
      minutesPastDue: 0,
      message: "Check-in reminders are paused.",
    };
  }

  const dueMs = new Date(session.nextCheckinDueAt).getTime();
  if (Number.isNaN(dueMs)) {
    return {
      stage: "on_schedule",
      minutesPastDue: 0,
      message: "Schedule check-in time to activate reminders.",
    };
  }

  const nowMs = nowDate.getTime();
  if (nowMs <= dueMs) {
    return {
      stage: "on_schedule",
      minutesPastDue: 0,
      message: "Check-in on schedule.",
    };
  }

  const minutesPastDue = Math.round((nowMs - dueMs) / 60_000);
  const grace = Math.max(5, session.gracePeriodMinutes || 30);

  if (minutesPastDue < Math.round(grace / 2)) {
    return {
      stage: "overdue_first_reminder",
      minutesPastDue,
      message: `Check-in is ${minutesPastDue} min past due — gentle reminder active (does not imply emergency).`,
    };
  }

  if (minutesPastDue < grace) {
    return {
      stage: "in_grace_period",
      minutesPastDue,
      message: `In configurable grace window (${grace - minutesPastDue} min before trusted contact update).`,
    };
  }

  return {
    stage: "grace_elapsed_notify_authorized_contact",
    minutesPastDue,
    message: `Grace window elapsed (${minutesPastDue} min past due). Authorized contact can view your last voluntarily shared timestamped status.`,
  };
}

