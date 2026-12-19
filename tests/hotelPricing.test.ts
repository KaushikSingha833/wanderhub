import { describe, expect, it } from "vitest";
import {
  computeNightlyBreakdown,
  computeStayPricingQuote,
  getRoomRemainingUnits,
} from "../app/lib/hotelPricing";

describe("hotelPricing engine", () => {
  it("applies peak rates over weekend rates over base price", () => {
    // 2026-12-18 is Friday, 19 is Sat, 20 is Sun, 21 is Mon
    const res = computeNightlyBreakdown({
      basePrice: 2000,
      checkIn: "2026-12-18",
      checkOut: "2026-12-22",
      pricingRules: {
        weekendPrice: 3000,
        peakRates: [
          {
            id: "ny",
            label: "Peak Fest",
            startDate: "2026-12-19",
            endDate: "2026-12-19",
            price: 4500,
          },
        ],
      },
    });
    expect(res.nights).toBe(4);
    expect(res.peakNights).toBe(1);
    expect(res.weekendNights).toBe(2);
    expect(res.roomSubtotal).toBe(3000 + 4500 + 3000 + 2000);
  });

  it("calculates long-stay, group discounts, add-ons, and percent promo code", () => {
    const quote = computeStayPricingQuote({
      basePrice: 2000,
      checkIn: "2026-12-01",
      checkOut: "2026-12-05", // 4 nights
      guests: 4,
      pricingRules: {
        longStayMinNights: 3,
        longStayDiscountPct: 10,
        groupMinGuests: 4,
        groupDiscountPct: 5,
      },
      selectedAddOns: [
        { id: "pickup", name: "Pickup", price: 500, pricingType: "per_stay", enabled: true },
        { id: "bfast", name: "Breakfast", price: 200, pricingType: "per_guest", enabled: true },
        { id: "bed", name: "Extra Bed", price: 300, pricingType: "per_night", enabled: true },
      ],
      promoCodeInput: "group10",
      allPromoCodes: [
        {
          id: "p1",
          code: "GROUP10",
          discountType: "percent",
          discountValue: 10,
          minNights: 2,
          minGuests: 2,
          active: true,
        },
      ],
      todayIso: "2026-12-01",
    });

    expect(quote.roomSubtotal).toBe(8000);
    expect(quote.longStayDiscount).toBe(800);
    expect(quote.groupDiscount).toBe(360); // 5% of 7200
    expect(quote.addOnsTotal).toBe(500 + 800 + 1200);
    expect(quote.promoApplied?.code).toBe("GROUP10");
    // prePromo = 6840 + 2500 = 9340; promo = 934; final = 8406
    expect(quote.finalTotalBase).toBe(8406);
    expect(quote.promoError).toBe("");
  });

  it("rejects expired or ineligible promo codes cleanly", () => {
    const expired = computeStayPricingQuote({
      basePrice: 2000,
      checkIn: "2026-12-01",
      checkOut: "2026-12-03",
      guests: 2,
      promoCodeInput: "OLD",
      allPromoCodes: [
        {
          id: "e1",
          code: "OLD",
          discountType: "flat",
          discountValue: 500,
          expiresAt: "2026-11-30",
          active: true,
        },
      ],
      todayIso: "2026-12-01",
    });
    expect(expired.promoApplied).toBeNull();
    expect(expired.promoError).toMatch(/expired/i);
  });

  it("computes remaining multi-unit availability considering bookings and blackout dates", () => {
    const avail = getRoomRemainingUnits({
      roomId: "r1",
      totalUnits: 5,
      bookings: [
        { roomId: "r1", checkIn: "2026-12-10", checkOut: "2026-12-13", status: "Confirmed" },
        { roomId: "r1", checkIn: "2026-12-11", checkOut: "2026-12-14", status: "Approved" },
        { roomId: "r1", checkIn: "2026-12-10", checkOut: "2026-12-12", status: "Confirmed", stayStatus: "checked_out" },
        { roomId: "r1", checkIn: "2026-12-10", checkOut: "2026-12-12", status: "Cancelled" },
      ],
      blockedDates: [
        { id: "b1", startDate: "2026-12-12", endDate: "2026-12-15", reason: "Maintenance", unitsBlocked: 2 },
      ],
      checkIn: "2026-12-11",
      checkOut: "2026-12-13",
    });
    expect(avail.totalUnits).toBe(5);
    expect(avail.maxBookedUnits).toBe(2);
    expect(avail.maxBlockedUnits).toBe(2);
    expect(avail.remainingUnits).toBe(1);
    expect(avail.isAvailable).toBe(true);
  });
});

