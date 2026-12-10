import { NextResponse } from "next/server";
import { getAdminDb } from "@/app/lib/firebaseAdmin";
import {
  buildSanitizedGuardianView,
  hashGuardianToken,
  StoredGuardianShareDoc,
} from "@/app/lib/guardianCrypto";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const rawToken = (searchParams.get("token") || "").trim();
    if (!rawToken || rawToken.length < 32) {
      return NextResponse.json(
        { error: "Invalid safety sharing link." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Safety link verification unavailable." },
        { status: 503 }
      );
    }

    const tokenHash = hashGuardianToken(rawToken);
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rateKey = `${tokenHash.slice(0, 16)}_${ip.replace(/[^a-zA-Z0-9]/g, "_")}`;

    const nowMs = Date.now();
    const rateRef = adminDb.collection("guardian_view_rate_limits").doc(rateKey);
    const rateSnap = await rateRef.get();
    const rateData = rateSnap.exists ? rateSnap.data() || {} : {};
    const windowStart = Number(rateData.windowStartMs || nowMs);
    const count = nowMs - windowStart > 60_000 ? 0 : Number(rateData.count || 0);

    if (count >= 30) {
      return NextResponse.json(
        { error: "Rate limit exceeded for this sharing link. Try again shortly." },
        { status: 429 }
      );
    }

    await rateRef.set({
      windowStartMs: nowMs - windowStart > 60_000 ? nowMs : windowStart,
      count: count + 1,
    });

    const shareSnap = await adminDb
      .collection("guardian_shares")
      .doc(tokenHash)
      .get();
    if (!shareSnap.exists) {
      return NextResponse.json(
        { error: "Safety sharing link not found or expired." },
        { status: 404 }
      );
    }

    const evaluated = buildSanitizedGuardianView(
      shareSnap.data() as StoredGuardianShareDoc,
      nowMs
    );

    if (!evaluated.valid) {
      return NextResponse.json({ error: evaluated.reason }, { status: 403 });
    }

    return NextResponse.json(evaluated.view, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("Guardian public view error:", error);
    return NextResponse.json(
      { error: "Unable to load safety status." },
      { status: 500 }
    );
  }
}

