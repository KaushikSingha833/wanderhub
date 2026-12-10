import { NextResponse } from "next/server";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { evaluateGroupCompatibility } from "@/app/lib/fairTripMath";
import { PrivateBudgetPreference } from "@/app/lib/adaptiveTypes";

const MIN_INTERVAL_MS = 3000;
const HOUR_WINDOW_MS = 60 * 60 * 1000;
const MAX_QUERIES_PER_HOUR = 30;

export async function POST(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const tripId = typeof body?.tripId === "string" ? body.tripId.trim() : "";
    const proposedPerPersonMinor = Number(body?.proposedPerPersonMinor ?? 0);
    const proposedAccommodationPerPersonMinor =
      body?.proposedAccommodationPerPersonMinor !== undefined
        ? Number(body.proposedAccommodationPerPersonMinor)
        : undefined;
    const optionalActivityTotalMinor = Number(body?.optionalActivityTotalMinor ?? 0);

    if (!tripId || !Number.isFinite(proposedPerPersonMinor) || proposedPerPersonMinor < 0) {
      return NextResponse.json(
        { error: "Invalid FairTrip evaluation payload." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Server aggregation requires Firebase Admin configuration." },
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

    // Rate-limit repeated queries to prevent probing individual thresholds
    const nowMs = Date.now();
    const rateRef = adminDb
      .collection("fairtrip_rate_limits")
      .doc(`${authUser.uid}_${tripId}`);
    const rateSnap = await rateRef.get();
    const rateData = rateSnap.exists ? rateSnap.data() || {} : {};
    const lastMs = Number(rateData.lastQueryMs || 0);
    const windowStartMs = Number(rateData.windowStartMs || nowMs);
    const windowCount =
      nowMs - windowStartMs > HOUR_WINDOW_MS ? 0 : Number(rateData.count || 0);

    if (nowMs - lastMs < MIN_INTERVAL_MS) {
      return NextResponse.json(
        { error: "Please wait a few seconds before re-evaluating FairTrip scenarios." },
        { status: 429 }
      );
    }
    if (windowCount >= MAX_QUERIES_PER_HOUR) {
      return NextResponse.json(
        { error: "Hourly FairTrip scenario query limit reached." },
        { status: 429 }
      );
    }

    await rateRef.set({
      lastQueryMs: nowMs,
      windowStartMs: nowMs - windowStartMs > HOUR_WINDOW_MS ? nowMs : windowStartMs,
      count: windowCount + 1,
    });

    // Server reads each member's private budget doc — individual figures never leave the server
    const budgetSnaps = await Promise.all(
      members.map((mUid) =>
        adminDb
          .collection("users")
          .doc(mUid)
          .collection("private_budgets")
          .doc(tripId)
          .get()
          .catch(() => null)
      )
    );

    const memberBudgets: PrivateBudgetPreference[] = [];
    for (const snap of budgetSnaps) {
      if (snap && snap.exists) {
        memberBudgets.push(snap.data() as PrivateBudgetPreference);
      }
    }

    const result = evaluateGroupCompatibility({
      proposedPerPersonMinor,
      proposedAccommodationPerPersonMinor,
      optionalActivityTotalMinor,
      memberBudgets,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("FairTrip evaluate error:", error);
    return NextResponse.json(
      { error: "Failed to evaluate FairTrip compatibility." },
      { status: 500 }
    );
  }
}

