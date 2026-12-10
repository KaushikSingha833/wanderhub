import { describe, expect, it, vi } from "vitest";
import {
  formatMinorUnits,
  fromMinorUnits,
  splitMinorUnitsEqually,
  toMinorUnits,
} from "../app/lib/currency";
import {
  formatMinutesTo12Hour,
  getDateStrInTimeZone,
  getTripLifecycleMode,
  parseTimeToMinutes,
} from "../app/lib/timezone";
import { emitAeroEvent, onAeroEvent } from "../app/lib/events";
import { isFeatureEnabled } from "../app/lib/featureFlags";

describe("Phase 0: currency minor-unit helpers", () => {
  it("converts to and from minor units accurately", () => {
    expect(toMinorUnits(240.5, "INR")).toBe(24050);
    expect(fromMinorUnits(24050, "INR")).toBe(240.5);
    expect(toMinorUnits(1500, "JPY")).toBe(1500);
    expect(formatMinorUnits(10000, "USD", "en-US")).toContain("$100.00");
  });

  it("splits integer minor units cleanly without losing remainder units", () => {
    const shares = splitMinorUnitsEqually(1000, 3);
    expect(shares).toEqual([334, 333, 333]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(1000);
  });
});

describe("Phase 0: timezone & trip lifecycle mode", () => {
  it("determines pre_trip, active, and post_trip cleanly", () => {
    const ref = new Date("2026-12-10T10:00:00Z");
    expect(
      getTripLifecycleMode({
        startDate: "2026-12-15",
        endDate: "2026-12-20",
        timeZone: "UTC",
        now: ref,
      })
    ).toBe("pre_trip");

    expect(
      getTripLifecycleMode({
        startDate: "2026-12-08",
        endDate: "2026-12-12",
        timeZone: "UTC",
        now: ref,
      })
    ).toBe("active");

    expect(
      getTripLifecycleMode({
        startDate: "2026-12-01",
        endDate: "2026-12-05",
        timeZone: "UTC",
        now: ref,
      })
    ).toBe("post_trip");
  });

  it("parses and formats 12h/24h times reliably", () => {
    expect(parseTimeToMinutes("09:30 AM")).toBe(570);
    expect(parseTimeToMinutes("14:45")).toBe(885);
    expect(formatMinutesTo12Hour(885)).toBe("02:45 PM");
    expect(getDateStrInTimeZone("Asia/Tokyo", new Date("2026-12-10T20:00:00Z"))).toBe(
      "2026-12-11"
    );
  });
});

describe("Phase 0: internal event bus & feature flags", () => {
  it("deduplicates identical events within window", () => {
    const spy = vi.fn();
    const unsub = onAeroEvent("itinerary.updated", spy);

    expect(
      emitAeroEvent("itinerary.updated", { count: 1 }, { tripId: "t1", dedupKey: "k1" })
    ).toBe(true);
    expect(
      emitAeroEvent("itinerary.updated", { count: 2 }, { tripId: "t1", dedupKey: "k1" })
    ).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);

    unsub();
  });

  it("reads default feature flags", () => {
    expect(isFeatureEnabled("aeroNow")).toBe(true);
    expect(isFeatureEnabled("aeroRescue")).toBe(true);
    expect(isFeatureEnabled("aeroPitstop")).toBe(true);
    expect(isFeatureEnabled("aeroAccess")).toBe(true);
    expect(isFeatureEnabled("aeroGuardian")).toBe(true);
  });
});

