import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";

const ESCROW_COLLECTION = "e2ee_escrow";

function getServerMasterSecret(): string {
  return (
    process.env.FIREBASE_PRIVATE_KEY ||
    process.env.CLOUDINARY_API_SECRET ||
    "aero-fallback-dev-key-material"
  );
}

function deriveHmacKey(context: string): Buffer {
  return crypto
    .createHmac("sha256", getServerMasterSecret())
    .update(context)
    .digest();
}

function encryptWithAesGcm(key: Buffer, plaintextB64: string): { iv: string; ct: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextB64, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString("base64"),
    ct: Buffer.concat([encrypted, tag]).toString("base64"),
  };
}

function decryptWithAesGcm(key: Buffer, ivB64: string, ctB64: string): string {
  const iv = Buffer.from(ivB64, "base64");
  const combined = Buffer.from(ctB64, "base64");
  const tag = combined.subarray(combined.length - 16);
  const ciphertext = combined.subarray(0, combined.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

function isAuthorizedForHotelChat(uid: string, chatId: string): boolean {
  const parts = chatId.split("_");
  return parts.length === 2 && (parts[0] === uid || parts[1] === uid);
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || "account";

    if (scope === "account") {
      const secret = deriveHmacKey(`aero-account-e2ee-v1:${authUser.uid}`).toString("base64");
      return NextResponse.json({ secret });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    if (scope === "trip") {
      const tripId = searchParams.get("tripId") || "";
      if (!tripId) {
        return NextResponse.json({ error: "tripId required" }, { status: 400 });
      }
      const tripSnap = await adminDb.collection("trips").doc(tripId).get();
      if (!tripSnap.exists) {
        return NextResponse.json({ error: "Trip not found" }, { status: 404 });
      }
      const members: string[] = Array.isArray(tripSnap.data()?.members)
        ? tripSnap.data()?.members
        : [];
      if (!members.includes(authUser.uid)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const escrowRef = adminDb.collection(ESCROW_COLLECTION).doc(`trip_${tripId}`);
      const escrowSnap = await escrowRef.get();
      const wrapKey = deriveHmacKey(`aero-trip-escrow-v1:${tripId}`);

      if (escrowSnap.exists) {
        const data = escrowSnap.data() || {};
        if (typeof data.iv === "string" && typeof data.ct === "string") {
          const rawKeyB64 = decryptWithAesGcm(wrapKey, data.iv, data.ct);
          return NextResponse.json({ rawKeyB64 });
        }
      }

      const freshRawKeyB64 = crypto.randomBytes(32).toString("base64");
      const sealed = encryptWithAesGcm(wrapKey, freshRawKeyB64);
      await escrowRef.set({
        scope: "trip",
        tripId,
        iv: sealed.iv,
        ct: sealed.ct,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return NextResponse.json({ rawKeyB64: freshRawKeyB64 });
    }

    if (scope === "hotel") {
      const chatId = searchParams.get("chatId") || "";
      if (!chatId || !isAuthorizedForHotelChat(authUser.uid, chatId)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const escrowRef = adminDb.collection(ESCROW_COLLECTION).doc(`hotel_${chatId}`);
      const escrowSnap = await escrowRef.get();
      const wrapKey = deriveHmacKey(`aero-hotel-escrow-v1:${chatId}`);

      if (escrowSnap.exists) {
        const data = escrowSnap.data() || {};
        if (typeof data.iv === "string" && typeof data.ct === "string") {
          const rawKeyB64 = decryptWithAesGcm(wrapKey, data.iv, data.ct);
          return NextResponse.json({ rawKeyB64 });
        }
      }

      const freshRawKeyB64 = crypto.randomBytes(32).toString("base64");
      const sealed = encryptWithAesGcm(wrapKey, freshRawKeyB64);
      await escrowRef.set({
        scope: "hotel",
        chatId,
        iv: sealed.iv,
        ct: sealed.ct,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return NextResponse.json({ rawKeyB64: freshRawKeyB64 });
    }

    return NextResponse.json({ error: "Unsupported scope" }, { status: 400 });
  } catch (err) {
    console.error("E2EE session-keys GET failed:", err);
    return NextResponse.json({ error: "Key sync failed" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const body = await req.json();
    const tripId = typeof body?.tripId === "string" ? body.tripId : "";
    const rawKeyB64 = typeof body?.rawKeyB64 === "string" ? body.rawKeyB64 : "";
    if (!tripId || !rawKeyB64) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const tripSnap = await adminDb.collection("trips").doc(tripId).get();
    if (!tripSnap.exists) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    const members: string[] = Array.isArray(tripSnap.data()?.members)
      ? tripSnap.data()?.members
      : [];
    if (!members.includes(authUser.uid)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const escrowRef = adminDb.collection(ESCROW_COLLECTION).doc(`trip_${tripId}`);
    const existing = await escrowRef.get();
    if (!existing.exists) {
      const wrapKey = deriveHmacKey(`aero-trip-escrow-v1:${tripId}`);
      const sealed = encryptWithAesGcm(wrapKey, rawKeyB64);
      await escrowRef.set({
        scope: "trip",
        tripId,
        iv: sealed.iv,
        ct: sealed.ct,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("E2EE session-keys PUT failed:", err);
    return NextResponse.json({ error: "Escrow sync failed" }, { status: 500 });
  }
}

