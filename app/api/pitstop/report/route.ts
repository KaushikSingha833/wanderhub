import { NextResponse } from "next/server";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { PitstopCategory } from "@/app/lib/adaptiveTypes";

export async function POST(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const facilityId = typeof body?.facilityId === "string" ? body.facilityId.trim() : "";
    const facilityName = typeof body?.facilityName === "string" ? body.facilityName.trim() : "";
    const category = (body?.category || "rest_area") as PitstopCategory;
    const lat = Number(body?.lat);
    const lng = Number(body?.lng);

    if (!facilityId || !facilityName || Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json({ error: "Invalid facility payload" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Server storage unavailable" },
        { status: 503 }
      );
    }

    const docRef = await adminDb.collection("pitstop_reports").add({
      facilityId,
      facilityName,
      category,
      lat,
      lng,
      exists: body?.exists !== false,
      isOpen: body?.isOpen !== false,
      accessibleConfirmed:
        typeof body?.accessibleConfirmed === "boolean"
          ? body.accessibleConfirmed
          : null,
      isFree: typeof body?.isFree === "boolean" ? body.isFree : null,
      reporterUid: authUser.uid,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, id: docRef.id });
  } catch (error) {
    console.error("Pitstop report error:", error);
    return NextResponse.json(
      { error: "Failed saving facility report." },
      { status: 500 }
    );
  }
}

