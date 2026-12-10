import { describe, expect, it } from "vitest";
import {
  generateRescueRecoveryPlans,
  isDisruptionApproved,
} from "../app/lib/rescueEngine";
import {
  clearOfflineDataForUser,
  enqueueOfflineOperation,
  getOfflineCapsule,
  listOfflineOperations,
  saveOfflineCapsule,
} from "../app/lib/offlineDb";
import { replayQueueWithExecutor } from "../app/lib/offlineSync";
import {
  OfflineQueuedOperation,
  RefundGuardBooking,
} from "../app/lib/adaptiveTypes";

describe("Phase 3: AERO Rescue Disruption Recovery Engine", () => {
  it("propagates a 3-hour train delay across check-in and preserves evening group plans", () => {
    const refundBooking: RefundGuardBooking = {
      id: "rg_hotel",
      tripId: "trip_goa",
      ownerUid: "u1",
      provider: "Resort",
      title: "Beachside Hotel Check-in",
      reservationRef: "HTL-102",
      currency: "INR",
      bookingAmountMinor: 12000_00,
      amountPaidMinor: 12000_00,
      remainingPaymentMinor: 0,
      freeCancellationDeadline: "2026-10-01T12:00",
      nonRefundableMinor: 12000_00,
      cancellationChargeMinor: 0,
      originalPolicyText: "Non-refundable booking",
      policySource: "Manual",
      verificationStatus: "verified",
      reminderIntervalsHours: [24],
      refundStatus: "eligible",
      createdAt: "2026-10-10T00:00:00Z",
      updatedAt: "2026-10-10T00:00:00Z",
    };

    const result = generateRescueRecoveryPlans({
      tripStartDate: "2026-11-10",
      tripEndDate: "2026-11-14",
      type: "train_delay",
      severity: "high",
      targetActivityId: "train_1",
      targetDate: "2026-11-10",
      delayMinutes: 180, // 3 hours delay on 10:00 AM train -> 01:00 PM
      activities: [
        {
          id: "train_1",
          title: "Morning Express Train",
          type: "flight",
          date: "2026-11-10",
          time: "10:00 AM",
          location: "Central Station",
        },
        {
          id: "hotel_1",
          title: "Hotel Check-in",
          type: "hotel",
          date: "2026-11-10",
          time: "12:00 PM",
          location: "Beachfront",
        },
        {
          id: "sight_1",
          title: "Old Fort Sightseeing",
          type: "activity",
          date: "2026-11-10",
          time: "02:00 PM",
          location: "Fort District",
        },
        {
          id: "dinner_1",
          title: "Group Welcome Dinner",
          type: "food",
          date: "2026-11-10",
          time: "07:30 PM",
          location: "Harbor Grill",
        },
      ],
      refundBookings: [refundBooking],
    });

    expect(result.plans.length).toBe(3);
    expect(result.affectedActivityIds).toContain("train_1");
    expect(result.affectedActivityIds).toContain("hotel_1");

    const bestPlan = result.plans.find((p) => p.strategy === "best_overall")!;
    expect(bestPlan.postRecoveryRealityScore).toBeGreaterThanOrEqual(0);
    expect(bestPlan.postRecoveryRealityScore).toBeLessThanOrEqual(100);
    expect(bestPlan.unverifiedInfo.length).toBeGreaterThan(0);

    // Unaffected evening dinner at 7:30 PM remains preserved
    const dinnerChange = bestPlan.changes.find((c) => c.activityId === "dinner_1");
    expect(dinnerChange?.action).toBe("preserved");

    // Delayed train shifted 3h -> 01:00 PM
    const trainChange = bestPlan.changes.find((c) => c.activityId === "train_1");
    expect(trainChange?.action).toBe("rescheduled");
    expect(trainChange?.proposedTime).toBe("01:00 PM");
  });

  it("evaluates group approval rules accurately", () => {
    expect(
      isDisruptionApproved({
        approvals: { u1: "approved" },
        memberCount: 5,
        adminUid: "u1",
        policy: "admin_only",
      })
    ).toBe(true);

    expect(
      isDisruptionApproved({
        approvals: { u2: "approved", u3: "approved" },
        memberCount: 5,
        adminUid: "u1",
        policy: "majority",
      })
    ).toBe(false);

    expect(
      isDisruptionApproved({
        approvals: { u2: "approved", u3: "approved", u4: "approved" },
        memberCount: 5,
        adminUid: "u1",
        policy: "majority",
      })
    ).toBe(true);
  });
});

describe("Phase 3: AERO Offline Capsule Storage & Idempotent Sync", () => {
  it("stores capsules isolated per user and wipes cached data cleanly on sign-out", async () => {
    await saveOfflineCapsule({
      schemaVersion: 1,
      uid: "user_a",
      tripId: "t_goa",
      tripTitle: "Goa Trip",
      startDate: "2026-12-01",
      endDate: "2026-12-05",
      downloadedAt: "2026-12-01T09:00:00Z",
      categories: ["itinerary", "emergency"],
      estimatedBytes: 1200,
      activities: [
        {
          id: "a1",
          title: "Arrival",
          type: "flight",
          date: "2026-12-01",
          time: "10:00 AM",
        },
      ],
      checklist: [],
      expenses: [],
      crewContacts: [],
      vaultDocs: [],
      emergencyCard: {
        emergencyNumbers: "112",
        hotelAddress: "Sea Breeze",
        trustedContact: "+91 9000000000",
        localPhrases: "Help",
      },
      offlineNotes: [],
    });

    await enqueueOfflineOperation({
      id: "op_1",
      idempotencyKey: "key_1",
      uid: "user_a",
      tripId: "t_goa",
      opType: "add_expense",
      payload: { title: "Taxi", amount: 500 },
      status: "saved_locally",
      attempts: 0,
      createdAt: "2026-12-01T10:00:00Z",
    });

    expect((await getOfflineCapsule("user_a", "t_goa"))?.tripTitle).toBe("Goa Trip");
    // Account isolation check
    expect(await getOfflineCapsule("user_b", "t_goa")).toBeNull();

    // Purge user_a on logout
    await clearOfflineDataForUser("user_a");
    expect(await getOfflineCapsule("user_a", "t_goa")).toBeNull();
    expect(await listOfflineOperations("user_a", "t_goa")).toHaveLength(0);
  });

  it("replays offline queued expenses exactly once via idempotency keys and flags failures/conflicts", async () => {
    const ops: OfflineQueuedOperation[] = [
      {
        id: "op_exp_1",
        idempotencyKey: "idem_taxi_500",
        uid: "u1",
        tripId: "t1",
        opType: "add_expense",
        payload: { title: "Airport Taxi", amount: 500 },
        status: "saved_locally",
        attempts: 0,
        createdAt: "2026-12-01T10:00:00Z",
      },
      {
        id: "op_exp_dup",
        idempotencyKey: "idem_taxi_500", // Same idempotency key!
        uid: "u1",
        tripId: "t1",
        opType: "add_expense",
        payload: { title: "Airport Taxi", amount: 500 },
        status: "saved_locally",
        attempts: 0,
        createdAt: "2026-12-01T10:00:05Z",
      },
      {
        id: "op_conflict",
        idempotencyKey: "idem_chk_1",
        uid: "u1",
        tripId: "t1",
        opType: "toggle_checklist",
        payload: { itemId: "deleted_item", isChecked: true },
        status: "saved_locally",
        attempts: 0,
        createdAt: "2026-12-01T10:01:00Z",
      },
    ];

    let executedExpenseWrites = 0;
    const result = await replayQueueWithExecutor(
      ops,
      async (op) => {
        if (op.opType === "add_expense") {
          executedExpenseWrites += 1;
          return { ok: true };
        }
        return {
          ok: false,
          conflict: true,
          error: "Checklist item removed online.",
        };
      },
      new Date("2026-12-01T10:05:00Z").getTime()
    );

    expect(executedExpenseWrites).toBe(1);
    expect(result.synced).toBe(1);
    expect(result.conflicts).toBe(1);
    expect(result.updatedOps[2].status).toBe("conflict_review");
  });
});

