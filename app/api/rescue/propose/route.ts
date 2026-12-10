import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { generateRescueRecoveryPlans } from "@/app/lib/rescueEngine";
import {
  DisruptionSeverity,
  DisruptionType,
  ItinerarySnapshotActivity,
  RefundGuardBooking,
} from "@/app/lib/adaptiveTypes";

export async function POST(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const tripId = typeof body?.tripId === "string" ? body.tripId.trim() : "";
    const type = (body?.type || "train_delay") as DisruptionType;
    const severity = (body?.severity || "high") as DisruptionSeverity;
    const delayMinutes = Math.max(0, Number(body?.delayMinutes || 0));
    const targetActivityId =
      typeof body?.targetActivityId === "string" ? body.targetActivityId : undefined;
    const targetDate =
      typeof body?.targetDate === "string" ? body.targetDate : undefined;

    if (!tripId) {
      return NextResponse.json({ error: "Missing tripId" }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { error: "Server Rescue requires Firebase Admin configuration." },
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

    const [actSnap, rgSnap] = await Promise.all([
      adminDb.collection("activities").where("tripId", "==", tripId).get(),
      adminDb.collection("trips").doc(tripId).collection("refund_guard").get(),
    ]);

    const activities = actSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ItinerarySnapshotActivity, "id">),
    }));
    const refundBookings = rgSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RefundGuardBooking, "id">),
    }));

    // Deterministic schedule, Reality Check, and RefundGuard constraints
    const deterministic = generateRescueRecoveryPlans({
      tripStartDate: tripData.startDate,
      tripEndDate: tripData.endDate,
      type,
      severity,
      targetActivityId,
      targetDate,
      delayMinutes,
      activities,
      refundBookings,
      travelStyle: tripData.travelStyle,
    });

    // Optional AI explanation summary (strictly bounded, never alters numeric math or bookings)
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && deterministic.plans.length > 0) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        const summaryPrompt = `Summarize in one concise reassuring sentence for travelers why these ${deterministic.plans.length} recovery plans help recover from "${type}" (+${delayMinutes}m): ${deterministic.plans
          .map((p) => `${p.strategy}: ${p.whatChangedSummary}`)
          .join(" | ")}. Output plain text only (max 30 words).`;

        const aiResult = await Promise.race([
          model.generateContent(summaryPrompt),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Rescue AI timeout")), 6000)
          ),
        ]);
        const note = aiResult.response.text().trim();
        if (note && note.length < 220) {
          deterministic.plans[0].whyRecommended = note;
        }
      } catch {
        // Keep deterministic explanation cleanly
      }
    }

    return NextResponse.json(deterministic);
  } catch (error) {
    console.error("Rescue propose error:", error);
    return NextResponse.json(
      { error: "Failed to compute Rescue recovery options." },
      { status: 500 }
    );
  }
}

