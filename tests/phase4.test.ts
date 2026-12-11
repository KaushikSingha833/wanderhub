import { describe, expect, it } from "vitest";
import {
  estimateDetourMinutes,
  haversineDistanceMeters,
  rankPitstopFacilities,
} from "../app/lib/pitstopMath";
import {
  buildOverpassFilter,
  mapOsmTagsToCategory,
} from "../app/lib/pitstopMeta";
import { evaluateAccessibilityFit } from "../app/lib/accessEval";
import {
  buildSanitizedGuardianView,
  evaluateCheckinGraceState,
  generateGuardianShareToken,
  hashGuardianToken,
  StoredGuardianShareDoc,
} from "../app/lib/guardianCrypto";
import {
  PersonalAccessibilityProfile,
  PitstopFacility,
} from "../app/lib/adaptiveTypes";

describe("Phase 4: AERO Pitstop Essential Facility Discovery", () => {
  it("computes distance, detour time, accessibility filtering, and staleness warnings", () => {
    const d = haversineDistanceMeters(15.4909, 73.8278, 15.499, 73.831);
    expect(d).toBeGreaterThan(800);
    expect(d).toBeLessThan(1200);
    expect(estimateDetourMinutes(d)).toBeGreaterThanOrEqual(2);

    const sample: PitstopFacility[] = [
      {
        id: "f_inaccessible",
        name: "Basement Restroom",
        category: "toilet",
        lat: 15.491,
        lng: 73.828,
        distanceMeters: 200,
        estimatedDetourMinutes: 2,
        accessible: false,
        costType: "free",
        sourceAttribution: "OpenStreetMap Overpass",
        verificationStatus: "osm_reported",
      },
      {
        id: "f_stale_pharm",
        name: "Old Town Pharmacy",
        category: "pharmacy",
        lat: 15.492,
        lng: 73.829,
        distanceMeters: 450,
        estimatedDetourMinutes: 3,
        accessible: true,
        costType: "unknown",
        sourceAttribution: "Community",
        verificationStatus: "community_reported",
        lastVerifiedAt: "2026-01-01T00:00:00Z", // >30 days old relative to Dec 2026
      },
      {
        id: "f_fresh_toilet",
        name: "Central Accessible Toilet",
        category: "accessible_toilet",
        lat: 15.493,
        lng: 73.83,
        distanceMeters: 600,
        estimatedDetourMinutes: 3,
        accessible: true,
        costType: "free",
        sourceAttribution: "Community",
        verificationStatus: "verified",
        lastVerifiedAt: "2026-12-08T10:00:00Z",
      },
    ];

    const ranked = rankPitstopFacilities(sample, {
      accessibleRequired: true,
      maxDetourMeters: 2000,
      nowMs: new Date("2026-12-10T10:00:00Z").getTime(),
    });

    // Excluded inaccessible venue
    expect(ranked.some((r) => r.id === "f_inaccessible")).toBe(false);
    // Verified fresh venue ranks at top & stale pharmacy gets staleWarning
    expect(ranked[0].id).toBe("f_fresh_toilet");
    const stale = ranked.find((r) => r.id === "f_stale_pharm");
    expect(stale?.staleWarning).toBe(true);
  });

  it("builds category-scoped Overpass nwr filters and maps OSM tags reliably", () => {
    const fuelFilter = buildOverpassFilter("fuel", 5000, 20.2961, 85.8245);
    expect(fuelFilter).toContain(`nwr["amenity"="fuel"]`);
    expect(fuelFilter).toContain(`5000,20.2961,85.8245`);

    expect(mapOsmTagsToCategory({ amenity: "fuel" })).toBe("fuel");
    expect(mapOsmTagsToCategory({ amenity: "toilets", wheelchair: "yes" })).toBe(
      "accessible_toilet"
    );
    expect(mapOsmTagsToCategory({ amenity: "pharmacy" })).toBe("pharmacy");

    const mixed: PitstopFacility[] = [
      {
        id: "p1",
        name: "HP Petrol Pump Jaleswar",
        category: "fuel",
        lat: 21.785,
        lng: 87.224,
        distanceMeters: 1450,
        estimatedDetourMinutes: 7,
        costType: "paid",
        sourceAttribution: "OpenStreetMap",
        verificationStatus: "osm_reported",
      },
      {
        id: "t1",
        name: "Station Restroom",
        category: "toilet",
        lat: 21.797,
        lng: 87.22,
        distanceMeters: 200,
        estimatedDetourMinutes: 2,
        costType: "free",
        sourceAttribution: "OpenStreetMap",
        verificationStatus: "osm_reported",
      },
    ];
    const fuelOnly2Km = rankPitstopFacilities(mixed, {
      categoryFilter: "fuel",
      maxDetourMeters: 2000,
    });
    expect(fuelOnly2Km).toHaveLength(1);
    expect(fuelOnly2Km[0].id).toBe("p1");
  });
});

describe("Phase 4: AERO Access Comfort & Venue Verification", () => {
  it("flags unknown accessibility honestly, catches stair/walking conflicts, and prints allergen disclaimer", () => {
    const profile: PersonalAccessibilityProfile = {
      uid: "u1",
      tripId: "t1",
      wheelchairAccess: true,
      stepFreeAccess: true,
      maxDailyWalkMins: 60,
      maxContinuousWalkMins: 25,
      restFrequencyMins: 45,
      avoidSteepTerrain: true,
      accessibleTransportRequired: true,
      accessibleToiletRequired: true,
      sensorySensitivity: true,
      crowdPreference: "quiet",
      dietaryRequirements: ["Vegetarian"],
      foodAllergies: ["Peanuts"],
      strollerFriendly: false,
      preferredIntensity: "relaxed",
      shareWithGroupConsent: false,
      sharedComfortSummary: [],
      updatedAt: "2026-12-01T00:00:00Z",
    };

    const report = evaluateAccessibilityFit(
      [
        {
          id: "step_fort",
          title: "Hilltop Fort Walk",
          type: "activity",
          date: "2026-12-12",
          time: "09:00 AM",
          estimatedWalkMins: 75,
        },
        {
          id: "lunch_1",
          title: "Coastal Kitchen",
          type: "food",
          date: "2026-12-12",
          time: "01:00 PM",
          estimatedWalkMins: 10,
        },
      ],
      profile,
      {
        step_fort: { activityId: "step_fort", hasStairs: true, infoQuality: "community_reported" },
      }
    );

    expect(report.dailyEffort[0].exceedsDailyCap).toBe(true);
    expect(report.unknownVenueCount).toBe(1); // Coastal Kitchen has unknown accessibility
    const fortEval = report.items.find((i) => i.activityId === "step_fort")!;
    expect(fortEval.conflicts.some((c) => c.includes("stairs"))).toBe(true);
    expect(fortEval.conflicts.some((c) => c.includes("continuous comfort limit"))).toBe(true);
    expect(report.allergenDisclaimer).toContain("confirm severe allergy");
  });
});

describe("Phase 4: AERO Guardian Crypto Token, Revocation & Grace States", () => {
  it("hashes temporary tokens securely, enforces revocation/expiry, and strips unpermitted data", () => {
    const { rawToken, tokenHash } = generateGuardianShareToken();
    expect(rawToken).toHaveLength(64);
    expect(tokenHash).toHaveLength(64);
    expect(tokenHash).not.toBe(rawToken);
    expect(hashGuardianToken(rawToken)).toBe(tokenHash);

    const shareDoc: StoredGuardianShareDoc = {
      tokenHash,
      tripId: "t_safe",
      tripTitle: "Kerala Trip",
      ownerUid: "u1",
      revoked: false,
      createdAt: "2026-12-10T08:00:00Z",
      expiresAt: "2026-12-11T08:00:00Z",
      sessionSnapshot: {
        id: "u1",
        tripId: "t_safe",
        ownerUid: "u1",
        displayName: "Kaushik",
        sharingActive: true,
        checkinIntervalHours: 6,
        gracePeriodMinutes: 30,
        nextCheckinDueAt: "2026-12-10T14:00:00Z",
        lastCheckinStatus: "safe",
        lastKnownLocation: {
          lat: 9.9312,
          lng: 76.2673,
          label: "Fort Kochi",
          updatedAt: "2026-12-10T10:00:00Z",
        },
        nextDestination: "Munnar Tea Estate",
        accommodationContact: "Resort +91 9999999999",
        publicMedicalNote: "Sensitive asthma info",
        sharePermissions: {
          shareLocation: false, // explicitly OFF
          shareDestination: true,
          shareCheckinStatus: true,
          shareStayContact: true,
          shareMedicalNote: false, // explicitly OFF
        },
        updatedAt: "2026-12-10T10:00:00Z",
      },
    };

    const validRes = buildSanitizedGuardianView(
      shareDoc,
      new Date("2026-12-10T12:00:00Z").getTime()
    );
    expect(validRes.valid).toBe(true);
    if (validRes.valid) {
      expect(validRes.view.nextDestination).toBe("Munnar Tea Estate");
      expect(validRes.view.lastLocation).toBeUndefined();
      expect(validRes.view.publicMedicalNote).toBeUndefined();
    }

    const revokedRes = buildSanitizedGuardianView(
      { ...shareDoc, revoked: true },
      new Date("2026-12-10T12:00:00Z").getTime()
    );
    expect(revokedRes.valid).toBe(false);

    const expiredRes = buildSanitizedGuardianView(
      shareDoc,
      new Date("2026-12-12T12:00:00Z").getTime()
    );
    expect(expiredRes.valid).toBe(false);
  });

  it("evaluates multi-stage grace periods without misclassifying missed check-in as confirmed emergency", () => {
    const overdueGrace = evaluateCheckinGraceState(
      {
        sharingActive: true,
        nextCheckinDueAt: "2026-12-10T10:00:00Z",
        gracePeriodMinutes: 30,
        lastCheckinStatus: "safe",
      },
      new Date("2026-12-10T10:40:00Z")
    );
    expect(overdueGrace.stage).toBe("grace_elapsed_notify_authorized_contact");
    expect(overdueGrace.minutesPastDue).toBe(40);
  });
});

