import {
  addDoc,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { OfflineQueuedOperation } from "./adaptiveTypes";
import { emitAeroEvent } from "./events";
import {
  listOfflineOperations,
  updateOfflineOperation,
} from "./offlineDb";

export function computeBackoffDelayMs(attempts: number): number {
  return Math.min(60_000, 1000 * Math.pow(2, Math.max(0, attempts)));
}

export interface SyncReplayResult {
  processed: number;
  synced: number;
  failed: number;
  conflicts: number;
  updatedOps: OfflineQueuedOperation[];
}

/**
 * Pure, deterministic queue replay runner using idempotency keys & exponential backoff checks.
 */
export async function replayQueueWithExecutor(
  ops: OfflineQueuedOperation[],
  executor: (
    op: OfflineQueuedOperation
  ) => Promise<{ ok: boolean; conflict?: boolean; error?: string }>,
  nowMs: number = Date.now()
): Promise<SyncReplayResult> {
  const ordered = [...ops].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
  const seenKeys = new Set<string>();
  const updatedOps: OfflineQueuedOperation[] = [];
  let synced = 0;
  let failed = 0;
  let conflicts = 0;
  let processed = 0;

  for (const op of ordered) {
    if (op.status === "synced") {
      seenKeys.add(op.idempotencyKey);
      updatedOps.push(op);
      continue;
    }

    if (seenKeys.has(op.idempotencyKey)) {
      const deduped: OfflineQueuedOperation = { ...op, status: "synced" };
      updatedOps.push(deduped);
      continue;
    }

    // Respect exponential backoff if previously attempted
    if (op.attempts > 0 && op.lastAttemptAt) {
      const elapsed = nowMs - new Date(op.lastAttemptAt).getTime();
      if (elapsed < computeBackoffDelayMs(op.attempts - 1)) {
        updatedOps.push(op);
        continue;
      }
    }

    processed += 1;
    try {
      const outcome = await executor(op);
      if (outcome.ok) {
        seenKeys.add(op.idempotencyKey);
        synced += 1;
        updatedOps.push({
          ...op,
          status: "synced",
          attempts: op.attempts + 1,
          lastAttemptAt: new Date(nowMs).toISOString(),
          errorMessage: undefined,
        });
      } else if (outcome.conflict) {
        conflicts += 1;
        updatedOps.push({
          ...op,
          status: "conflict_review",
          attempts: op.attempts + 1,
          lastAttemptAt: new Date(nowMs).toISOString(),
          errorMessage: outcome.error || "Remote state changed while offline.",
        });
      } else {
        failed += 1;
        updatedOps.push({
          ...op,
          status: "failed",
          attempts: op.attempts + 1,
          lastAttemptAt: new Date(nowMs).toISOString(),
          errorMessage: outcome.error || "Sync failed.",
        });
      }
    } catch (err) {
      failed += 1;
      updatedOps.push({
        ...op,
        status: "failed",
        attempts: op.attempts + 1,
        lastAttemptAt: new Date(nowMs).toISOString(),
        errorMessage: err instanceof Error ? err.message : "Network error",
      });
    }
  }

  return { processed, synced, failed, conflicts, updatedOps };
}

/**
 * Synchronizes queued offline operations against Firestore idempotently.
 */
export async function syncOfflineOperations(
  uid: string,
  tripId: string
): Promise<SyncReplayResult> {
  const ops = await listOfflineOperations(uid, tripId);
  if (ops.length === 0) {
    return { processed: 0, synced: 0, failed: 0, conflicts: 0, updatedOps: [] };
  }

  const res = await replayQueueWithExecutor(ops, async (op) => {
    // Re-validate trip membership before mutating Firestore
    const tripSnap = await getDoc(doc(db, "trips", op.tripId));
    if (!tripSnap.exists() || !tripSnap.data()?.members?.includes(uid)) {
      return {
        ok: false,
        conflict: true,
        error: "You are no longer an authorized member of this trip.",
      };
    }

    if (op.opType === "add_expense") {
      // Idempotency key as doc ID guarantees exact-once write on retries
      await setDoc(doc(db, "expenses", op.idempotencyKey), {
        tripId: op.tripId,
        title: String(op.payload.title || "Offline Expense"),
        amount: Number(op.payload.amount || 0),
        category: String(op.payload.category || "Food"),
        payerName: String(op.payload.payerName || "Traveler"),
        paidById: uid,
        idempotencyKey: op.idempotencyKey,
        syncedFromOffline: true,
        createdAt: new Date(op.createdAt),
      });
      return { ok: true };
    }

    if (op.opType === "toggle_checklist") {
      const itemId = String(op.payload.itemId || "");
      const isChecked = Boolean(op.payload.isChecked);
      if (!itemId) return { ok: false, error: "Missing checklist item ID" };
      const itemSnap = await getDoc(doc(db, "packingList", itemId));
      if (!itemSnap.exists()) {
        return {
          ok: false,
          conflict: true,
          error: "Checklist item was removed online while offline.",
        };
      }
      await updateDoc(doc(db, "packingList", itemId), { isChecked });
      return { ok: true };
    }

    if (op.opType === "add_note") {
      await addDoc(collection(db, "trips", op.tripId, "offline_notes_audit"), {
        uid,
        idempotencyKey: op.idempotencyKey,
        text: String(op.payload.text || ""),
        createdAt: op.createdAt,
        syncedAt: new Date().toISOString(),
      });
      return { ok: true };
    }

    if (op.opType === "draft_readiness") {
      await setDoc(doc(db, "trips", op.tripId, "readiness", uid), {
        uid,
        activityId: String(op.payload.activityId || "trip_next"),
        status: String(op.payload.status || "ready"),
        updatedAt: op.createdAt,
        syncedFromOffline: true,
      });
      return { ok: true };
    }

    return { ok: false, error: "Unsupported offline operation type" };
  });

  for (const updated of res.updatedOps) {
    await updateOfflineOperation(updated);
  }

  if (res.synced > 0) {
    emitAeroEvent(
      "offline.sync_completed",
      { synced: res.synced, failed: res.failed, conflicts: res.conflicts },
      { tripId, actorUid: uid, dedupKey: `sync:${res.synced}` }
    );
  }

  return res;
}

