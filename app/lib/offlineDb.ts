import { OfflineQueuedOperation, OfflineTripCapsule } from "./adaptiveTypes";

export const OFFLINE_DB_NAME = "aero_offline_capsule";
export const OFFLINE_SCHEMA_VERSION = 1;
const STORE_CAPSULES = "capsules";
const STORE_OPERATIONS = "operations";

// In-memory fallback for non-browser / restricted environments
const memoryCapsules = new Map<string, OfflineTripCapsule>();
const memoryOps = new Map<string, OfflineQueuedOperation>();

function makeCapsuleKey(uid: string, tripId: string): string {
  return `${uid}::${tripId}`;
}

function hasIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(OFFLINE_DB_NAME, OFFLINE_SCHEMA_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CAPSULES)) {
        db.createObjectStore(STORE_CAPSULES, { keyPath: "storageKey" });
      }
      if (!db.objectStoreNames.contains(STORE_OPERATIONS)) {
        db.createObjectStore(STORE_OPERATIONS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineCapsule(
  capsule: OfflineTripCapsule
): Promise<void> {
  const key = makeCapsuleKey(capsule.uid, capsule.tripId);
  memoryCapsules.set(key, capsule);
  if (!hasIndexedDb()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CAPSULES, "readwrite");
    tx.objectStore(STORE_CAPSULES).put({ ...capsule, storageKey: key });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineCapsule(
  uid: string,
  tripId: string
): Promise<OfflineTripCapsule | null> {
  const key = makeCapsuleKey(uid, tripId);
  if (!hasIndexedDb()) {
    return memoryCapsules.get(key) || null;
  }

  try {
    const db = await openDb();
    return await new Promise<OfflineTripCapsule | null>((resolve, reject) => {
      const tx = db.transaction(STORE_CAPSULES, "readonly");
      const req = tx.objectStore(STORE_CAPSULES).get(key);
      req.onsuccess = () => {
        const res = req.result as
          | (OfflineTripCapsule & { storageKey?: string })
          | undefined;
        resolve(res || memoryCapsules.get(key) || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return memoryCapsules.get(key) || null;
  }
}

export async function deleteOfflineCapsule(
  uid: string,
  tripId: string
): Promise<void> {
  const key = makeCapsuleKey(uid, tripId);
  memoryCapsules.delete(key);
  if (!hasIndexedDb()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CAPSULES, "readwrite");
    tx.objectStore(STORE_CAPSULES).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function enqueueOfflineOperation(
  op: OfflineQueuedOperation
): Promise<void> {
  memoryOps.set(op.id, op);
  if (!hasIndexedDb()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OPERATIONS, "readwrite");
    tx.objectStore(STORE_OPERATIONS).put(op);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineOperations(
  uid: string,
  tripId?: string
): Promise<OfflineQueuedOperation[]> {
  let all: OfflineQueuedOperation[] = [];
  if (!hasIndexedDb()) {
    all = Array.from(memoryOps.values());
  } else {
    try {
      const db = await openDb();
      all = await new Promise<OfflineQueuedOperation[]>((resolve, reject) => {
        const tx = db.transaction(STORE_OPERATIONS, "readonly");
        const req = tx.objectStore(STORE_OPERATIONS).getAll();
        req.onsuccess = () => resolve((req.result as OfflineQueuedOperation[]) || []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      all = Array.from(memoryOps.values());
    }
  }

  return all
    .filter((o) => o.uid === uid && (!tripId || o.tripId === tripId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function updateOfflineOperation(
  op: OfflineQueuedOperation
): Promise<void> {
  memoryOps.set(op.id, op);
  if (!hasIndexedDb()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OPERATIONS, "readwrite");
    tx.objectStore(STORE_OPERATIONS).put(op);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineOperation(id: string): Promise<void> {
  memoryOps.delete(id);
  if (!hasIndexedDb()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_OPERATIONS, "readwrite");
    tx.objectStore(STORE_OPERATIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Purges all cached trip capsules and queued operations for a signed-out user to prevent cross-account leakage.
 */
export async function clearOfflineDataForUser(uid: string): Promise<void> {
  for (const key of Array.from(memoryCapsules.keys())) {
    if (key.startsWith(`${uid}::`)) memoryCapsules.delete(key);
  }
  for (const [id, op] of Array.from(memoryOps.entries())) {
    if (op.uid === uid) memoryOps.delete(id);
  }
  if (!hasIndexedDb()) return;

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_CAPSULES, STORE_OPERATIONS], "readwrite");
      const capStore = tx.objectStore(STORE_CAPSULES);
      const capReq = capStore.getAll();
      capReq.onsuccess = () => {
        const items = (capReq.result as Array<OfflineTripCapsule & { storageKey: string }>) || [];
        for (const item of items) {
          if (item.uid === uid) capStore.delete(item.storageKey);
        }
      };

      const opStore = tx.objectStore(STORE_OPERATIONS);
      const opReq = opStore.getAll();
      opReq.onsuccess = () => {
        const ops = (opReq.result as OfflineQueuedOperation[]) || [];
        for (const op of ops) {
          if (op.uid === uid) opStore.delete(op.id);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage purge errors
  }
}

export function estimateJsonBytes(data: unknown): number {
  try {
    return new Blob([JSON.stringify(data)]).size;
  } catch {
    return JSON.stringify(data).length;
  }
}

