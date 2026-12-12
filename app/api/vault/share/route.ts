import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";

export async function POST(req: NextRequest) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Server storage unavailable" },
        { status: 503 }
      );
    }

    const body = await req.json();
    const tripId = typeof body?.tripId === "string" ? body.tripId.trim() : "";
    const personalDocId =
      typeof body?.personalDocId === "string" ? body.personalDocId.trim() : "";
    const visibility = body?.visibility === "group" ? "group" : "private";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const category =
      typeof body?.category === "string" && body.category.trim()
        ? body.category.trim()
        : "Document";
    const url = typeof body?.url === "string" ? body.url : "";

    if (!tripId || !title || !url) {
      return NextResponse.json(
        { error: "Missing tripId, title, or file URL." },
        { status: 400 }
      );
    }

    const tripSnap = await adminDb.collection("trips").doc(tripId).get();
    if (!tripSnap.exists) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    const tripData = tripSnap.data() || {};
    const members = Array.isArray(tripData.members)
      ? (tripData.members as string[])
      : [];
    if (!members.includes(authUser.uid)) {
      return NextResponse.json(
        { error: "You are not a member of this trip." },
        { status: 403 }
      );
    }

    const tripTitle =
      typeof tripData.title === "string" && tripData.title.trim()
        ? tripData.title.trim()
        : "Trip";

    const ref = await adminDb
      .collection("trips")
      .doc(tripId)
      .collection("vault")
      .add({
        title,
        category,
        visibility,
        url,
        publicId: typeof body?.publicId === "string" ? body.publicId : "",
        resourceType:
          typeof body?.resourceType === "string" ? body.resourceType : "image",
        fileName: typeof body?.fileName === "string" ? body.fileName : title,
        mimeType:
          typeof body?.mimeType === "string"
            ? body.mimeType
            : "application/octet-stream",
        bytes: Number(body?.bytes || 0),
        uploadedBy: authUser.uid,
        uploadedByName:
          typeof body?.uploadedByName === "string" && body.uploadedByName.trim()
            ? body.uploadedByName.trim()
            : authUser.email?.split("@")[0] || "Traveler",
        fromPersonalVault: true,
        personalDocId: personalDocId || null,
        createdAt: new Date().toISOString(),
      });

    const sharedEntry = {
      tripId,
      tripTitle,
      tripVaultDocId: ref.id,
      visibility,
      sharedAt: new Date().toISOString(),
    };

    if (personalDocId) {
      await adminDb
        .collection("users")
        .doc(authUser.uid)
        .collection("personal_vault")
        .doc(personalDocId)
        .update({
          sharedTrips: FieldValue.arrayUnion(sharedEntry),
        })
        .catch(() => {});
    }

    return NextResponse.json({ ok: true, id: ref.id, sharedEntry });
  } catch (err) {
    console.error("Vault share POST error:", err);
    return NextResponse.json(
      { error: "Failed sharing document to trip vault." },
      { status: 500 }
    );
  }
}
