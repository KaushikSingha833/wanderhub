import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

export interface E2eePublicKeyRecord {
  keyId: string;
  jwk: JsonWebKey;
  updatedAt: string;
}

export interface E2eeKeyBackupRecord {
  keyId: string;
  publicJwk: JsonWebKey;
  encryptedPrivateKey: string;
  salt: string;
  iv: string;
  iterations: number;
  updatedAt: string;
}

export interface WrappedKeyPayload {
  wrappedKey: string;
  iv: string;
  recipientKeyId: string;
}

export interface EncryptedTextPayload {
  iv: string;
  ct: string;
}

export interface EncryptedAttachmentMeta {
  fileName: string;
  mimeType: string;
  bytes: number;
}

export interface EncryptedChatAttachment {
  url: string;
  publicId: string;
  resourceType: string;
  bytes: number;
  encrypted?: boolean;
  fileIv?: string;
  encMeta?: EncryptedTextPayload;
  // Legacy unencrypted fields (backward compatible for pre-E2EE messages)
  fileName?: string;
  mimeType?: string;
}

export interface IdentityKeyBundle {
  uid: string;
  keyId: string;
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey;
}

const IDB_NAME = "aero_e2ee_v1";
const IDB_STORE_ACTIVE = "identity_keys";
const IDB_STORE_HISTORY = "identity_history";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function encodeBase64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (typeof Buffer !== "undefined" && typeof window === "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function decodeBase64(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined" && typeof window === "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function computeKeyId(jwk: JsonWebKey): Promise<string> {
  const canonical = JSON.stringify({
    crv: jwk.crv || "P-256",
    kty: jwk.kty || "EC",
    x: jwk.x || "",
    y: jwk.y || "",
  });
  const hash = await globalThis.crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode(canonical)
  );
  return Array.from(new Uint8Array(hash))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateIdentityKeyPairRaw(): Promise<{
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey;
  keyId: string;
}> {
  const pair = await globalThis.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const publicJwk = await globalThis.crypto.subtle.exportKey(
    "jwk",
    pair.publicKey
  );
  const keyId = await computeKeyId(publicJwk);
  return {
    publicKey: pair.publicKey,
    privateKey: pair.privateKey,
    publicJwk,
    keyId,
  };
}

export async function importPublicEcdhKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    []
  );
}

export async function importPrivateEcdhKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
}

export async function generateAesRoomKey(): Promise<CryptoKey> {
  return globalThis.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

async function deriveSharedWrappingKey(
  myPrivateKey: CryptoKey,
  peerPublicJwk: JsonWebKey,
  saltContext: string
): Promise<CryptoKey> {
  const peerPublicKey = await importPublicEcdhKey(peerPublicJwk);
  const sharedBits = await globalThis.crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    myPrivateKey,
    256
  );

  const hkdfBase = await globalThis.crypto.subtle.importKey(
    "raw",
    sharedBits,
    "HKDF",
    false,
    ["deriveKey"]
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: textEncoder.encode(saltContext),
      info: textEncoder.encode("aero-e2ee-wrap-v2"),
    },
    hkdfBase,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function wrapAesKeyForPeer(
  myPrivateKey: CryptoKey,
  recipientPublicJwk: JsonWebKey,
  recipientKeyId: string,
  aesKeyToWrap: CryptoKey,
  saltContext: string
): Promise<WrappedKeyPayload> {
  const wrappingKey = await deriveSharedWrappingKey(
    myPrivateKey,
    recipientPublicJwk,
    saltContext
  );
  const rawAes = await globalThis.crypto.subtle.exportKey("raw", aesKeyToWrap);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    rawAes
  );
  return {
    wrappedKey: encodeBase64(encrypted),
    iv: encodeBase64(iv),
    recipientKeyId,
  };
}

export async function unwrapAesKeyFromPeer(
  myPrivateKey: CryptoKey,
  senderPublicJwk: JsonWebKey,
  wrappedKeyB64: string,
  ivB64: string,
  saltContext: string
): Promise<CryptoKey> {
  const wrappingKey = await deriveSharedWrappingKey(
    myPrivateKey,
    senderPublicJwk,
    saltContext
  );
  const iv = decodeBase64(ivB64);
  const wrappedBytes = decodeBase64(wrappedKeyB64);
  const rawAes = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    wrappingKey,
    toArrayBuffer(wrappedBytes)
  );
  return globalThis.crypto.subtle.importKey(
    "raw",
    rawAes,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function encryptText(
  aesKey: CryptoKey,
  plaintext: string
): Promise<EncryptedTextPayload> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    textEncoder.encode(plaintext)
  );
  return {
    iv: encodeBase64(iv),
    ct: encodeBase64(ciphertext),
  };
}

export async function decryptText(
  aesKey: CryptoKey,
  ivB64: string,
  ctB64: string
): Promise<string> {
  const iv = decodeBase64(ivB64);
  const ct = decodeBase64(ctB64);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    aesKey,
    toArrayBuffer(ct)
  );
  return textDecoder.decode(plainBuf);
}

export async function encryptFileBytes(
  aesKey: CryptoKey,
  plainBytes: ArrayBuffer,
  meta: EncryptedAttachmentMeta
): Promise<{
  encryptedBuffer: ArrayBuffer;
  fileIv: string;
  encMeta: EncryptedTextPayload;
}> {
  const fileIvBytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: fileIvBytes },
    aesKey,
    plainBytes
  );
  const encMeta = await encryptText(aesKey, JSON.stringify(meta));
  return {
    encryptedBuffer,
    fileIv: encodeBase64(fileIvBytes),
    encMeta,
  };
}

export async function decryptFileBytes(
  aesKey: CryptoKey,
  cipherBytes: ArrayBuffer,
  fileIvB64: string
): Promise<ArrayBuffer> {
  const iv = decodeBase64(fileIvB64);
  return globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    aesKey,
    cipherBytes
  );
}

export async function wrapPrivateKeyWithPin(
  privateKey: CryptoKey,
  publicJwk: JsonWebKey,
  keyId: string,
  pin: string
): Promise<E2eeKeyBackupRecord> {
  const trimmedPin = pin.trim();
  if (trimmedPin.length < 4) {
    throw new Error("Recovery passphrase must be at least 4 characters.");
  }
  const privJwk = await globalThis.crypto.subtle.exportKey("jwk", privateKey);
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const iterations = 120_000;

  const baseKey = await globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(trimmedPin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const pinAes = await globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    pinAes,
    textEncoder.encode(JSON.stringify(privJwk))
  );

  return {
    keyId,
    publicJwk,
    encryptedPrivateKey: encodeBase64(encrypted),
    salt: encodeBase64(salt),
    iv: encodeBase64(iv),
    iterations,
    updatedAt: new Date().toISOString(),
  };
}

export async function unwrapPrivateKeyWithPin(
  backup: E2eeKeyBackupRecord,
  pin: string
): Promise<{
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicJwk: JsonWebKey;
  keyId: string;
}> {
  const salt = decodeBase64(backup.salt);
  const iv = decodeBase64(backup.iv);
  const encrypted = decodeBase64(backup.encryptedPrivateKey);

  const baseKey = await globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(pin.trim()),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const pinAes = await globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations: backup.iterations || 120_000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    pinAes,
    toArrayBuffer(encrypted)
  );
  const privJwk = JSON.parse(textDecoder.decode(decrypted)) as JsonWebKey;
  const privateKey = await importPrivateEcdhKey(privJwk);
  const publicKey = await importPublicEcdhKey(backup.publicJwk);

  return {
    privateKey,
    publicKey,
    publicJwk: backup.publicJwk,
    keyId: backup.keyId,
  };
}

// ==========================================
// BROWSER INDEXEDDB KEY STORAGE
// ==========================================
interface StoredIdentityRecord {
  uid: string;
  keyId: string;
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey;
}

function openE2eeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE_ACTIVE)) {
        idb.createObjectStore(IDB_STORE_ACTIVE, { keyPath: "uid" });
      }
      if (!idb.objectStoreNames.contains(IDB_STORE_HISTORY)) {
        idb.createObjectStore(IDB_STORE_HISTORY, { keyPath: "storageKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetActiveIdentity(uid: string): Promise<StoredIdentityRecord | null> {
  if (typeof indexedDB === "undefined") return null;
  const idb = await openE2eeDb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE_ACTIVE, "readonly");
    const req = tx.objectStore(IDB_STORE_ACTIVE).get(uid);
    req.onsuccess = () => resolve((req.result as StoredIdentityRecord) || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSaveIdentity(record: StoredIdentityRecord): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const idb = await openE2eeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction([IDB_STORE_ACTIVE, IDB_STORE_HISTORY], "readwrite");
    tx.objectStore(IDB_STORE_ACTIVE).put(record);
    tx.objectStore(IDB_STORE_HISTORY).put({
      storageKey: `${record.uid}::${record.keyId}`,
      ...record,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLocalPrivateKeyById(
  uid: string,
  keyId?: string
): Promise<CryptoKey | null> {
  if (typeof indexedDB === "undefined") return null;
  const idb = await openE2eeDb();
  if (keyId) {
    const hist = await new Promise<StoredIdentityRecord | null>((resolve) => {
      const tx = idb.transaction(IDB_STORE_HISTORY, "readonly");
      const req = tx.objectStore(IDB_STORE_HISTORY).get(`${uid}::${keyId}`);
      req.onsuccess = () => resolve((req.result as StoredIdentityRecord) || null);
      req.onerror = () => resolve(null);
    });
    if (hist?.privateKey) return hist.privateKey;
  }
  const active = await idbGetActiveIdentity(uid);
  return active?.privateKey || null;
}

const memoryIdentityCache = new Map<string, Promise<IdentityKeyBundle>>();
const sessionKeyPromiseCache = new Map<string, Promise<CryptoKey | null>>();
const refreshedSessionKeys = new Set<string>();
const syncedIdentityUids = new Set<string>();

function sessionStorageKey(uid: string, scope: "trip" | "hotel", id: string): string {
  return `aero_e2ee_rk_v1_${uid}_${scope}_${id}`;
}

async function importAesRawKey(rawKeyB64: string): Promise<CryptoKey> {
  const raw = decodeBase64(rawKeyB64);
  return globalThis.crypto.subtle.importKey(
    "raw",
    toArrayBuffer(raw),
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

function readLocalCachedAesKey(
  uid: string,
  scope: "trip" | "hotel",
  id: string
): Promise<CryptoKey | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  try {
    const rawB64 = window.localStorage.getItem(sessionStorageKey(uid, scope, id));
    if (!rawB64) return Promise.resolve(null);
    return importAesRawKey(rawB64).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

function writeLocalCachedAesKey(
  uid: string,
  scope: "trip" | "hotel",
  id: string,
  rawKeyB64: string
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(sessionStorageKey(uid, scope, id), rawKeyB64);
  } catch {
    // Ignore quota errors
  }
}

async function fetchAccountWrapSecret(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return null;
    const res = await fetch("/api/e2ee/session-keys?scope=account", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.secret === "string" && data.secret.length >= 16 ? data.secret : null;
  } catch {
    return null;
  }
}

async function fetchRemoteSessionKey(
  scope: "trip" | "hotel",
  id: string
): Promise<{ key: CryptoKey; rawKeyB64: string } | null> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) return null;
  const queryUrl =
    scope === "trip"
      ? `/api/e2ee/session-keys?scope=trip&tripId=${encodeURIComponent(id)}`
      : `/api/e2ee/session-keys?scope=hotel&chatId=${encodeURIComponent(id)}`;
  const res = await fetch(queryUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (typeof data?.rawKeyB64 !== "string") return null;
  const key = await importAesRawKey(data.rawKeyB64);
  return { key, rawKeyB64: data.rawKeyB64 };
}

async function getOrProvisionCachedKey(
  scope: "trip" | "hotel",
  id: string
): Promise<CryptoKey | null> {
  if (typeof window === "undefined" || !id) return null;
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  const cacheKey = `${uid}:${scope}:${id}`;
  const inMemory = sessionKeyPromiseCache.get(cacheKey);
  if (inMemory) return inMemory;

  const promise = (async () => {
    try {
      const localKey = await readLocalCachedAesKey(uid, scope, id);
      if (localKey) {
        if (!refreshedSessionKeys.has(cacheKey)) {
          refreshedSessionKeys.add(cacheKey);
          void fetchRemoteSessionKey(scope, id)
            .then((fresh) => {
              if (fresh) {
                writeLocalCachedAesKey(uid, scope, id, fresh.rawKeyB64);
                sessionKeyPromiseCache.set(cacheKey, Promise.resolve(fresh.key));
              }
            })
            .catch(() => {});
        }
        return localKey;
      }

      const remote = await fetchRemoteSessionKey(scope, id);
      if (!remote) {
        sessionKeyPromiseCache.delete(cacheKey);
        return null;
      }
      writeLocalCachedAesKey(uid, scope, id, remote.rawKeyB64);
      refreshedSessionKeys.add(cacheKey);
      return remote.key;
    } catch {
      sessionKeyPromiseCache.delete(cacheKey);
      return null;
    }
  })();

  sessionKeyPromiseCache.set(cacheKey, promise);
  return promise;
}

export async function getOrProvisionTripRoomKey(tripId: string): Promise<CryptoKey | null> {
  return getOrProvisionCachedKey("trip", tripId);
}

export async function escrowTripRoomKey(tripId: string, roomKey: CryptoKey): Promise<void> {
  if (typeof window === "undefined" || !tripId) return;
  try {
    const uid = auth.currentUser?.uid;
    const raw = await globalThis.crypto.subtle.exportKey("raw", roomKey);
    const rawKeyB64 = encodeBase64(raw);
    if (uid) {
      writeLocalCachedAesKey(uid, "trip", tripId, rawKeyB64);
      sessionKeyPromiseCache.set(`${uid}:trip:${tripId}`, Promise.resolve(roomKey));
    }
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    await fetch("/api/e2ee/session-keys", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tripId, rawKeyB64 }),
    });
  } catch {
    // Non-fatal background sync
  }
}

export async function getOrProvisionHotelChatKey(chatId: string): Promise<CryptoKey | null> {
  return getOrProvisionCachedKey("hotel", chatId);
}

async function syncIdentityMetadataInBackground(
  uid: string,
  local: IdentityKeyBundle
): Promise<void> {
  if (syncedIdentityUids.has(uid)) return;
  syncedIdentityUids.add(uid);
  try {
    const [userSnap, accountSecret] = await Promise.all([
      getDoc(doc(db, "users", uid)).catch(() => null),
      fetchAccountWrapSecret(),
    ]);
    const userData = userSnap?.data();
    const published = userData?.e2eePublicKey as E2eePublicKeyRecord | undefined;
    const needsPubUpdate = !published || published.keyId !== local.keyId;
    const needsAutoBackup = Boolean(accountSecret && !userData?.e2eeAutoBackup);

    if (needsPubUpdate || needsAutoBackup) {
      const updates: Record<string, unknown> = {};
      if (needsPubUpdate) {
        updates.e2eePublicKey = {
          keyId: local.keyId,
          jwk: local.publicJwk,
          updatedAt: new Date().toISOString(),
        };
      }
      if (needsAutoBackup && accountSecret) {
        try {
          updates.e2eeAutoBackup = await wrapPrivateKeyWithPin(
            local.privateKey,
            local.publicJwk,
            local.keyId,
            accountSecret
          );
        } catch {
          // Non-fatal
        }
      }
      if (Object.keys(updates).length > 0) {
        await setDoc(doc(db, "users", uid), updates, { merge: true }).catch((err) =>
          console.warn("Failed syncing E2EE metadata:", err)
        );
      }
    }
  } catch {
    // Non-fatal background sync
  }
}

export async function ensureIdentityKeyPair(uid: string): Promise<IdentityKeyBundle> {
  const existingPromise = memoryIdentityCache.get(uid);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    let local = await idbGetActiveIdentity(uid).catch(() => null);
    if (local) {
      void syncIdentityMetadataInBackground(uid, local);
      return local;
    }

    const [userSnap, accountSecret] = await Promise.all([
      getDoc(doc(db, "users", uid)).catch(() => null),
      fetchAccountWrapSecret(),
    ]);
    const userData = userSnap?.data();

    // Auto-restore identity key from account escrow if switching devices/browsers
    if (accountSecret && userData?.e2eeAutoBackup) {
      try {
        const autoBackup = userData.e2eeAutoBackup as E2eeKeyBackupRecord;
        const restored = await unwrapPrivateKeyWithPin(autoBackup, accountSecret);
        local = {
          uid,
          keyId: restored.keyId,
          publicKey: restored.publicKey,
          privateKey: restored.privateKey,
          publicJwk: restored.publicJwk,
        };
        await idbSaveIdentity(local).catch(() => {});
      } catch (err) {
        console.warn("Auto key restore skipped:", err);
      }
    }

    if (!local) {
      const generated = await generateIdentityKeyPairRaw();
      local = {
        uid,
        keyId: generated.keyId,
        publicKey: generated.publicKey,
        privateKey: generated.privateKey,
        publicJwk: generated.publicJwk,
      };
      await idbSaveIdentity(local).catch(() => {});
    }

    // Automatically store/refresh encrypted account backup & public key with zero user action
    const published = userData?.e2eePublicKey as E2eePublicKeyRecord | undefined;
    const needsPubUpdate = !published || published.keyId !== local.keyId;
    const needsAutoBackup = Boolean(accountSecret && !userData?.e2eeAutoBackup);

    if (needsPubUpdate || needsAutoBackup) {
      const updates: Record<string, unknown> = {};
      if (needsPubUpdate) {
        updates.e2eePublicKey = {
          keyId: local.keyId,
          jwk: local.publicJwk,
          updatedAt: new Date().toISOString(),
        };
      }
      if (needsAutoBackup && accountSecret) {
        try {
          updates.e2eeAutoBackup = await wrapPrivateKeyWithPin(
            local.privateKey,
            local.publicJwk,
            local.keyId,
            accountSecret
          );
        } catch {
          // Non-fatal
        }
      }
      if (Object.keys(updates).length > 0) {
        await setDoc(doc(db, "users", uid), updates, { merge: true }).catch((err) =>
          console.warn("Failed syncing E2EE metadata:", err)
        );
      }
    }

    syncedIdentityUids.add(uid);
    return local;
  })();

  memoryIdentityCache.set(uid, promise);
  return promise;
}

export async function backupIdentityKeyToFirestore(
  uid: string,
  pin: string
): Promise<E2eeKeyBackupRecord> {
  const identity = await ensureIdentityKeyPair(uid);
  const backup = await wrapPrivateKeyWithPin(
    identity.privateKey,
    identity.publicJwk,
    identity.keyId,
    pin
  );
  await setDoc(
    doc(db, "users", uid),
    { e2eeKeyBackup: backup },
    { merge: true }
  );
  return backup;
}

export async function restoreIdentityKeyFromFirestore(
  uid: string,
  pin: string
): Promise<IdentityKeyBundle> {
  const userSnap = await getDoc(doc(db, "users", uid));
  const backup = userSnap.data()?.e2eeKeyBackup as E2eeKeyBackupRecord | undefined;
  if (!backup) {
    throw new Error("No encryption key backup found on this account.");
  }

  const restored = await unwrapPrivateKeyWithPin(backup, pin);
  const record: StoredIdentityRecord = {
    uid,
    keyId: restored.keyId,
    publicKey: restored.publicKey,
    privateKey: restored.privateKey,
    publicJwk: restored.publicJwk,
  };
  await idbSaveIdentity(record);
  await setDoc(
    doc(db, "users", uid),
    {
      e2eePublicKey: {
        keyId: restored.keyId,
        jwk: restored.publicJwk,
        updatedAt: new Date().toISOString(),
      },
    },
    { merge: true }
  );

  memoryIdentityCache.set(uid, Promise.resolve(record));
  return record;
}

// ==========================================
// ATTACHMENT HELPERS (CLOUDINARY BINARY E2EE)
// ==========================================
export async function encryptFileForUpload(
  aesKey: CryptoKey,
  file: File
): Promise<{
  encryptedFile: File;
  fileIv: string;
  encMeta: EncryptedTextPayload;
}> {
  const buffer = await file.arrayBuffer();
  const { encryptedBuffer, fileIv, encMeta } = await encryptFileBytes(aesKey, buffer, {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    bytes: file.size,
  });

  const encryptedFile = new File([encryptedBuffer], "e2ee.txt", {
    type: "text/plain",
  });
  return { encryptedFile, fileIv, encMeta };
}

const MAX_BLOB_CACHE_ENTRIES = 40;
const decryptedMetaCache = new Map<string, EncryptedAttachmentMeta>();
const decryptedBlobPromiseCache = new Map<
  string,
  Promise<{ blob: Blob; meta: EncryptedAttachmentMeta }>
>();

function cacheDecryptedMeta(key: string, meta: EncryptedAttachmentMeta): void {
  if (decryptedMetaCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const firstKey = decryptedMetaCache.keys().next().value;
    if (firstKey) decryptedMetaCache.delete(firstKey);
  }
  decryptedMetaCache.set(key, meta);
}

function cacheDecryptedBlob(
  url: string,
  promise: Promise<{ blob: Blob; meta: EncryptedAttachmentMeta }>
): void {
  if (decryptedBlobPromiseCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const firstKey = decryptedBlobPromiseCache.keys().next().value;
    if (firstKey) decryptedBlobPromiseCache.delete(firstKey);
  }
  decryptedBlobPromiseCache.set(url, promise);
}

export async function decryptAttachmentMetadata(
  aesKey: CryptoKey,
  attachment: EncryptedChatAttachment
): Promise<EncryptedAttachmentMeta> {
  if (!attachment.encrypted || !attachment.encMeta) {
    return {
      fileName: attachment.fileName || "Document",
      mimeType: attachment.mimeType || "application/octet-stream",
      bytes: attachment.bytes || 0,
    };
  }
  const cacheKey = `${attachment.encMeta.iv}:${attachment.encMeta.ct}`;
  const cached = decryptedMetaCache.get(cacheKey);
  if (cached) return cached;

  const json = await decryptText(
    aesKey,
    attachment.encMeta.iv,
    attachment.encMeta.ct
  );
  const parsed = JSON.parse(json) as EncryptedAttachmentMeta;
  cacheDecryptedMeta(cacheKey, parsed);
  return parsed;
}

export async function fetchAndDecryptAttachmentBlob(
  aesKey: CryptoKey,
  attachment: EncryptedChatAttachment
): Promise<{ blobUrl: string; meta: EncryptedAttachmentMeta }> {
  if (!attachment.encrypted || !attachment.fileIv) {
    const meta = await decryptAttachmentMetadata(aesKey, attachment);
    return { blobUrl: attachment.url, meta };
  }

  const cacheKey = `${attachment.url}::${attachment.fileIv}`;
  let entryPromise = decryptedBlobPromiseCache.get(cacheKey);

  if (!entryPromise) {
    entryPromise = (async () => {
      const [meta, res] = await Promise.all([
        decryptAttachmentMetadata(aesKey, attachment),
        fetch(
          `/api/cloudinary/download?url=${encodeURIComponent(
            attachment.url
          )}&name=e2ee.txt`
        ),
      ]);
      if (!res.ok) {
        throw new Error("Could not fetch encrypted attachment.");
      }
      const cipherBuffer = await res.arrayBuffer();
      const plainBuffer = await decryptFileBytes(
        aesKey,
        cipherBuffer,
        attachment.fileIv!
      );
      const blob = new Blob([plainBuffer], {
        type: meta.mimeType || "application/octet-stream",
      });
      return { blob, meta };
    })();

    entryPromise.catch(() => {
      decryptedBlobPromiseCache.delete(cacheKey);
    });
    cacheDecryptedBlob(cacheKey, entryPromise);
  }

  const { blob, meta } = await entryPromise;
  return {
    blobUrl: URL.createObjectURL(blob),
    meta,
  };
}

// ==========================================
// TRIP GROUP CHAT KEY WRAPPING
// ==========================================
export async function wrapTripKeyForMember(
  tripId: string,
  senderUid: string,
  senderPrivateKey: CryptoKey,
  senderPubJwk: JsonWebKey,
  targetUid: string,
  targetPubKey: E2eePublicKeyRecord,
  roomKey: CryptoKey,
  keyVersion = 1
): Promise<void> {
  const wrapped = await wrapAesKeyForPeer(
    senderPrivateKey,
    targetPubKey.jwk,
    targetPubKey.keyId,
    roomKey,
    `aero-trip:${tripId}`
  );
  await setDoc(doc(db, "trips", tripId, "e2ee_keys", targetUid), {
    wrappedKey: wrapped.wrappedKey,
    iv: wrapped.iv,
    recipientKeyId: wrapped.recipientKeyId,
    senderUid,
    senderPubKey: senderPubJwk,
    keyVersion,
    updatedAt: serverTimestamp(),
  });
}

export async function unwrapTripRoomKey(
  tripId: string,
  myUid: string,
  keyDocData: {
    wrappedKey?: string;
    iv?: string;
    senderPubKey?: JsonWebKey;
    recipientKeyId?: string;
  }
): Promise<CryptoKey | null> {
  if (!keyDocData.wrappedKey || !keyDocData.iv || !keyDocData.senderPubKey) {
    return null;
  }
  const privKey = await getLocalPrivateKeyById(myUid, keyDocData.recipientKeyId);
  if (!privKey) return null;
  return unwrapAesKeyFromPeer(
    privKey,
    keyDocData.senderPubKey,
    keyDocData.wrappedKey,
    keyDocData.iv,
    `aero-trip:${tripId}`
  );
}

// ==========================================
// HOTEL 1-ON-1 MESSAGE HELPERS
// ==========================================
export interface HotelEncryptedMessageFields {
  e2eeVersion: 2;
  ciphertext: string;
  iv: string;
  senderPubKey: JsonWebKey;
  senderKeyId: string;
  wrappedKeys: Record<string, WrappedKeyPayload>;
}

export async function encryptHotelMessagePayload(opts: {
  chatId: string;
  myIdentity: IdentityKeyBundle;
  recipientUid: string;
  recipientPubKey: E2eePublicKeyRecord;
  text: string;
  file?: File | null;
}): Promise<{
  fields: HotelEncryptedMessageFields;
  msgKey: CryptoKey;
  preparedFile?: {
    encryptedFile: File;
    fileIv: string;
    encMeta: EncryptedTextPayload;
  };
}> {
  const msgKey = await generateAesRoomKey();
  const encText = await encryptText(msgKey, opts.text);
  const saltContext = `aero-hotel:${opts.chatId}`;

  const [selfWrapped, peerWrapped] = await Promise.all([
    wrapAesKeyForPeer(
      opts.myIdentity.privateKey,
      opts.myIdentity.publicJwk,
      opts.myIdentity.keyId,
      msgKey,
      saltContext
    ),
    wrapAesKeyForPeer(
      opts.myIdentity.privateKey,
      opts.recipientPubKey.jwk,
      opts.recipientPubKey.keyId,
      msgKey,
      saltContext
    ),
  ]);

  let preparedFile:
    | {
        encryptedFile: File;
        fileIv: string;
        encMeta: EncryptedTextPayload;
      }
    | undefined;

  if (opts.file) {
    preparedFile = await encryptFileForUpload(msgKey, opts.file);
  }

  return {
    fields: {
      e2eeVersion: 2,
      ciphertext: encText.ct,
      iv: encText.iv,
      senderPubKey: opts.myIdentity.publicJwk,
      senderKeyId: opts.myIdentity.keyId,
      wrappedKeys: {
        [opts.myIdentity.uid]: selfWrapped,
        [opts.recipientUid]: peerWrapped,
      },
    },
    msgKey,
    preparedFile,
  };
}

export async function encryptHotelMessageAuto(opts: {
  chatId: string;
  myUid: string;
  myIdentity: IdentityKeyBundle | null;
  recipientUid: string;
  recipientPubKey: E2eePublicKeyRecord | null;
  text: string;
  file?: File | null;
}): Promise<{
  fields: {
    e2eeVersion: 2;
    ciphertext: string;
    iv: string;
    senderPubKey?: JsonWebKey;
    senderKeyId?: string;
    wrappedKeys?: Record<string, WrappedKeyPayload>;
  };
  msgKey: CryptoKey;
  preparedFile?: {
    encryptedFile: File;
    fileIv: string;
    encMeta: EncryptedTextPayload;
  };
}> {
  const sessionKey = await getOrProvisionHotelChatKey(opts.chatId);
  if (sessionKey) {
    const encText = await encryptText(sessionKey, opts.text);
    const preparedFile = opts.file
      ? await encryptFileForUpload(sessionKey, opts.file)
      : undefined;
    return {
      fields: {
        e2eeVersion: 2,
        ciphertext: encText.ct,
        iv: encText.iv,
        senderKeyId: "session",
      },
      msgKey: sessionKey,
      preparedFile,
    };
  }

  if (opts.myIdentity && opts.recipientPubKey?.jwk && opts.recipientPubKey?.keyId) {
    return encryptHotelMessagePayload({
      chatId: opts.chatId,
      myIdentity: opts.myIdentity,
      recipientUid: opts.recipientUid,
      recipientPubKey: opts.recipientPubKey,
      text: opts.text,
      file: opts.file,
    });
  }

  throw new Error("Could not initialize message protection.");
}

export async function decryptHotelMessageRecord(
  chatId: string,
  myUid: string,
  msg: {
    e2eeVersion?: number;
    text?: string;
    ciphertext?: string;
    iv?: string;
    senderPubKey?: JsonWebKey;
    wrappedKeys?: Record<string, WrappedKeyPayload>;
  },
  fallbackSessionKey?: CryptoKey | null
): Promise<{ text: string; msgKey: CryptoKey | null; decryptFailed: boolean }> {
  if (msg.e2eeVersion !== 2 || !msg.ciphertext || !msg.iv) {
    return {
      text: msg.text || "",
      msgKey: null,
      decryptFailed: false,
    };
  }

  const wrappedForMe = msg.wrappedKeys?.[myUid];
  if (wrappedForMe && msg.senderPubKey) {
    try {
      const myPriv = await getLocalPrivateKeyById(myUid, wrappedForMe.recipientKeyId);
      if (myPriv) {
        const msgKey = await unwrapAesKeyFromPeer(
          myPriv,
          msg.senderPubKey,
          wrappedForMe.wrappedKey,
          wrappedForMe.iv,
          `aero-hotel:${chatId}`
        );
        const plaintext = await decryptText(msgKey, msg.iv, msg.ciphertext);
        return {
          text: plaintext,
          msgKey,
          decryptFailed: false,
        };
      }
    } catch {
      // Fall through to automatic session key
    }
  }

  if (fallbackSessionKey) {
    try {
      const plaintext = await decryptText(fallbackSessionKey, msg.iv, msg.ciphertext);
      return {
        text: plaintext,
        msgKey: fallbackSessionKey,
        decryptFailed: false,
      };
    } catch {
      return { text: "", msgKey: null, decryptFailed: true };
    }
  }

  return {
    text: "",
    msgKey: null,
    decryptFailed: true,
  };
}

