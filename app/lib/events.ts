export type AeroEventName =
  | "trip.updated"
  | "itinerary.updated"
  | "itinerary.conflict_detected"
  | "disruption.created"
  | "recovery.proposed"
  | "recovery.approved"
  | "booking.updated"
  | "refund.deadline_approaching"
  | "readiness.updated"
  | "branch.updated"
  | "expense.created"
  | "commitment.updated"
  | "checkin.missed"
  | "offline.sync_completed";

export interface AeroEvent<T = Record<string, unknown>> {
  name: AeroEventName;
  tripId?: string;
  actorUid?: string;
  dedupKey?: string;
  payload: T;
  timestamp: number;
}

type AeroEventListener = (event: AeroEvent) => void;

const listeners = new Map<AeroEventName, Set<AeroEventListener>>();
const recentDedupKeys = new Map<string, number>();
const DEDUP_WINDOW_MS = 3000;

export function onAeroEvent(
  eventName: AeroEventName,
  listener: AeroEventListener
): () => void {
  const bucket = listeners.get(eventName) || new Set<AeroEventListener>();
  bucket.add(listener);
  listeners.set(eventName, bucket);
  return () => {
    bucket.delete(listener);
  };
}

/**
 * Emits a typed internal AERO lifecycle event with optional deduplication to prevent circular cascades.
 */
export function emitAeroEvent<T = Record<string, unknown>>(
  name: AeroEventName,
  payload: T,
  options?: { tripId?: string; actorUid?: string; dedupKey?: string }
): boolean {
  const now = Date.now();
  if (options?.dedupKey) {
    const compositeKey = `${name}:${options.tripId || "global"}:${options.dedupKey}`;
    const lastFired = recentDedupKeys.get(compositeKey);
    if (lastFired && now - lastFired < DEDUP_WINDOW_MS) {
      return false;
    }
    recentDedupKeys.set(compositeKey, now);
    if (recentDedupKeys.size > 200) {
      for (const [k, ts] of recentDedupKeys.entries()) {
        if (now - ts > DEDUP_WINDOW_MS) recentDedupKeys.delete(k);
      }
    }
  }

  const event: AeroEvent<T> = {
    name,
    tripId: options?.tripId,
    actorUid: options?.actorUid,
    dedupKey: options?.dedupKey,
    payload,
    timestamp: now,
  };

  const bucket = listeners.get(name);
  if (bucket) {
    bucket.forEach((fn) => {
      try {
        fn(event as AeroEvent);
      } catch (err) {
        console.error(`Error in AeroEvent listener for ${name}:`, err);
      }
    });
  }
  return true;
}

