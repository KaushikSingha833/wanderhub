import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";

interface SharedTripRef {
  tripId: string;
  tripTitle: string;
  tripVaultDocId: string;
  visibility?: string;
  sharedAt?: string;
}

export async function GET(req: NextRequest) {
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

    const snap = await adminDb
      .collection("users")
      .doc(authUser.uid)
      .collection("personal_vault")
      .orderBy("createdAtMs", "desc")
      .get()
      .catch(async () =>
        adminDb
          .collection("users")
          .doc(authUser.uid)
          .collection("personal_vault")
          .get()
      );

    // Verify which referenced trip vault copies still exist (not yet deleted or expired)
    const activeCopyChecks = new Map<string, boolean>();
    const rawDocs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() || {}),
    })) as Array<
      Record<string, unknown> & {
        id: string;
        sharedTrips?: SharedTripRef[];
        createdAtMs?: number;
      }
    >;

    await Promise.all(
      rawDocs.flatMap((docItem) =>
        (Array.isArray(docItem.sharedTrips) ? docItem.sharedTrips : []).map(async (st) => {
          const key = `${st.tripId}::${st.tripVaultDocId}`;
          if (activeCopyChecks.has(key)) return;
          const exists = await adminDb
            .collection("trips")
            .doc(st.tripId)
            .collection("vault")
            .doc(st.tripVaultDocId)
            .get()
            .then((s) => s.exists)
            .catch(() => false);
          activeCopyChecks.set(key, exists);
        })
      )
    );

    const docs = rawDocs
      .map((docItem) => {
        const filteredShared = (
          Array.isArray(docItem.sharedTrips) ? docItem.sharedTrips : []
        ).filter((st) => activeCopyChecks.get(`${st.tripId}::${st.tripVaultDocId}`));
        return {
          ...docItem,
          sharedTrips: filteredShared,
        };
      })
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

    return NextResponse.json({ docs });
  } catch (err) {
    console.error("Personal vault GET error:", err);
    return NextResponse.json(
      { error: "Failed loading personal vault." },
      { status: 500 }
    );
  }
}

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
    const kind = body?.kind === "note" ? "note" : "file";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const category =
      typeof body?.category === "string" && body.category.trim()
        ? body.category.trim()
        : "Other Document";

    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const nowMs = Date.now();
    const payload: Record<string, unknown> = {
      kind,
      title,
      category,
      sharedTrips: [],
      createdAtMs: nowMs,
      createdAt: new Date(nowMs).toISOString(),
    };

    if (kind === "file") {
      if (typeof body?.url !== "string" || !body.url) {
        return NextResponse.json(
          { error: "Uploaded Cloudinary URL is required." },
          { status: 400 }
        );
      }
      payload.url = body.url;
      payload.publicId = typeof body?.publicId === "string" ? body.publicId : "";
      payload.resourceType =
        typeof body?.resourceType === "string" ? body.resourceType : "image";
      payload.fileName =
        typeof body?.fileName === "string" ? body.fileName : title;
      payload.mimeType =
        typeof body?.mimeType === "string"
          ? body.mimeType
          : "application/octet-stream";
      payload.bytes = Number(body?.bytes || 0);
    } else {
      const noteText =
        typeof body?.noteText === "string" ? body.noteText.trim() : "";
      if (!noteText) {
        return NextResponse.json(
          { error: "Note details cannot be empty." },
          { status: 400 }
        );
      }
      payload.noteText = noteText;
    }

    const ref = await adminDb
      .collection("users")
      .doc(authUser.uid)
      .collection("personal_vault")
      .add(payload);

    return NextResponse.json({ ok: true, id: ref.id, doc: { id: ref.id, ...payload } });
  } catch (err) {
    console.error("Personal vault POST error:", err);
    return NextResponse.json(
      { error: "Failed saving document metadata." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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

    const docId = req.nextUrl.searchParams.get("id") || "";
    const scope = req.nextUrl.searchParams.get("scope") === "both" ? "both" : "personal";
    if (!docId) {
      return NextResponse.json({ error: "Missing document id." }, { status: 400 });
    }

    const ref = adminDb
      .collection("users")
      .doc(authUser.uid)
      .collection("personal_vault")
      .doc(docId);

    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: true, shouldDestroyAsset: false });
    }

    const data = snap.data() || {};
    const sharedTrips = Array.isArray(data.sharedTrips)
      ? (data.sharedTrips as SharedTripRef[])
      : [];

    let hasRemainingTripCopy = false;

    await Promise.all(
      sharedTrips.map(async (st) => {
        if (!st?.tripId || !st?.tripVaultDocId) return;
        const tripVaultRef = adminDb
          .collection("trips")
          .doc(st.tripId)
          .collection("vault")
          .doc(st.tripVaultDocId);
        const copySnap = await tripVaultRef.get().catch(() => null);
        if (!copySnap || !copySnap.exists) return;

        if (scope === "both") {
          await tripVaultRef.delete().catch(() => {});
        } else {
          // Keep trip copy active until trip ends, and allow trip expiry cleanup to destroy its Cloudinary asset.
          hasRemainingTripCopy = true;
          await tripVaultRef
            .update({ fromPersonalVault: false, personalDocId: null })
            .catch(() => {});
        }
      })
    );

    await ref.delete();

    return NextResponse.json({
      ok: true,
      shouldDestroyAsset: scope === "both" || !hasRemainingTripCopy,
    });
  } catch (err) {
    console.error("Personal vault DELETE error:", err);
    return NextResponse.json(
      { error: "Failed deleting document." },
      { status: 500 }
    );
  }
}
