import { NextResponse } from "next/server";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { generateGuardianShareToken } from "@/app/lib/guardianCrypto";
import { GuardianSession } from "@/app/lib/adaptiveTypes";

export async function POST(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const tripId = typeof body?.tripId === "string" ? body.tripId.trim() : "";
    const ttlHours = Math.min(72, Math.max(1, Number(body?.ttlHours || 24)));
    const sessionSnapshot = body?.sessionSnapshot as GuardianSession | undefined;

    if (!tripId || !sessionSnapshot) {
      return NextResponse.json(
        { error: "Missing Guardian share parameters." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Guardian token sharing requires Firebase Admin configuration." },
        { status: 503 }
      );
    }

    const tripSnap = await adminDb.collection("trips").doc(tripId).get();
    if (!tripSnap.exists) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    const tripData = tripSnap.data() || {};
    const members: string[] = Array.isArray(tripData.members) ? tripData.members : [];
    if (!members.includes(authUser.uid)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { rawToken, tokenHash } = generateGuardianShareToken();
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ttlHours * 3600_000).toISOString();

    await adminDb.collection("guardian_shares").doc(tokenHash).set({
      tokenHash,
      tripId,
      tripTitle: String(tripData.title || "Trip"),
      ownerUid: authUser.uid,
      revoked: false,
      expiresAt,
      createdAt: nowIso,
      sessionSnapshot: {
        ...sessionSnapshot,
        ownerUid: authUser.uid,
        sharingActive: true,
        activeShareId: tokenHash,
        activeShareExpiresAt: expiresAt,
      },
    });

    await adminDb
      .collection("trips")
      .doc(tripId)
      .collection("guardian_sessions")
      .doc(authUser.uid)
      .set(
        {
          ...sessionSnapshot,
          sharingActive: true,
          activeShareId: tokenHash,
          activeShareExpiresAt: expiresAt,
          updatedAt: nowIso,
        },
        { merge: true }
      );

    return NextResponse.json({
      shareId: tokenHash,
      sharePath: `/guardian/share?token=${rawToken}`,
      expiresAt,
    });
  } catch (error) {
    console.error("Guardian create share error:", error);
    return NextResponse.json(
      { error: "Failed to generate Guardian sharing link." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const shareId = typeof body?.shareId === "string" ? body.shareId.trim() : "";
    const sessionSnapshot = body?.sessionSnapshot as GuardianSession | undefined;
    if (!shareId || !sessionSnapshot) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json({ error: "Admin unavailable" }, { status: 503 });
    }

    const ref = adminDb.collection("guardian_shares").doc(shareId);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.ownerUid !== authUser.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ref.update({
      sessionSnapshot: { ...sessionSnapshot, ownerUid: authUser.uid },
    });
    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error("Guardian sync snapshot error:", error);
    return NextResponse.json({ error: "Failed syncing share snapshot." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const shareId = (searchParams.get("shareId") || "").trim();
    const tripId = (searchParams.get("tripId") || "").trim();

    if (!shareId) {
      return NextResponse.json({ error: "Missing shareId" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json({ error: "Admin unavailable" }, { status: 503 });
    }

    const shareRef = adminDb.collection("guardian_shares").doc(shareId);
    const snap = await shareRef.get();
    if (!snap.exists || snap.data()?.ownerUid !== authUser.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await shareRef.update({ revoked: true });

    if (tripId) {
      await adminDb
        .collection("trips")
        .doc(tripId)
        .collection("guardian_sessions")
        .doc(authUser.uid)
        .set(
          {
            sharingActive: false,
            lastCheckinStatus: "paused",
            activeShareId: "",
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
    }

    return NextResponse.json({ revoked: true });
  } catch (error) {
    console.error("Guardian revoke error:", error);
    return NextResponse.json(
      { error: "Failed to revoke Guardian sharing link." },
      { status: 500 }
    );
  }
}

