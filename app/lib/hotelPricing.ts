export interface BlockedDateRange {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive checkout boundary / exclusive last night if same rule as bookings)
  reason: string;
  unitsBlocked: number;
}

export interface PeakRateRange {
  id: string;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive)
  price: number; // base INR per night
}

export interface RoomPricingRules {
  weekendPrice?: number; // applies to Fri (5), Sat (6), Sun (0) nights
  longStayMinNights?: number;
  longStayDiscountPct?: number; // 0..90
  groupMinGuests?: number;
  groupDiscountPct?: number; // 0..90
  peakRates?: PeakRateRange[];
}

export type AddOnPricingType = "per_stay" | "per_night" | "per_guest";

export interface HotelAddOn {
  id: string;
  name: string;
  price: number; // base INR
  pricingType: AddOnPricingType;
  description?: string;
  enabled: boolean;
}

export interface SelectedAddOnRecord {
  id: string;
  name: string;
  pricingType: AddOnPricingType;
  unitPriceBase: number;
  totalPriceBase: number;
}

export type PromoDiscountType = "percent" | "flat";

export interface HotelPromoCode {
  id: string;
  code: string; // stored uppercase
  discountType: PromoDiscountType;
  discountValue: number;
  minNights?: number;
  minGuests?: number;
  expiresAt?: string; // YYYY-MM-DD
  active: boolean;
}

export interface HotelQuickReply {
  id: string;
  title: string;
  body: string;
}

export const DEFAULT_QUICK_REPLIES: HotelQuickReply[] = [
  {
    id: "checkin",
    title: "Check-in Instructions",
    body: "Hello! Standard check-in starts at 12:00 PM. Please keep a valid government ID handy for all adult guests. Let us know your arrival time so we can prepare your room!",
  },
  {
    id: "directions",
    title: "Directions & Parking",
    body: "You can reach us easily via Google Maps from our hotel page. Free on-site parking is available for guests—just mention your booking name at the gate.",
  },
  {
    id: "wifi",
    title: "Wi-Fi Details",
    body: "Complimentary high-speed Wi-Fi is available in all rooms and lobby areas. Our front desk will share the latest network password upon check-in.",
  },
  {
    id: "breakfast",
    title: "Breakfast Timings",
    body: "Fresh breakfast is served daily from 7:30 AM to 10:30 AM in our dining area. Let us know in advance if you have any dietary preferences!",
  },
];

export interface NightRateDetail {
  date: string;
  price: number;
  kind: "base" | "weekend" | "peak";
  label?: string;
}

export interface NightlyBreakdownResult {
  nights: number;
  nightlyRates: NightRateDetail[];
  roomSubtotal: number;
  weekendNights: number;
  peakNights: number;
}

function parseUtcDate(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function formatUtcIso(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

/**
 * Deterministic UTC night-by-night pricing breakdown.
 * Priority per night: peakRates (highest priority) > weekendPrice (Fri/Sat/Sun) > basePrice.
 */
export function computeNightlyBreakdown(params: {
  basePrice: number;
  checkIn?: string;
  checkOut?: string;
  pricingRules?: RoomPricingRules;
}): NightlyBreakdownResult {
  const safeBase = Math.max(0, Number(params.basePrice) || 0);
  const start = params.checkIn ? parseUtcDate(params.checkIn) : null;
  const end = params.checkOut ? parseUtcDate(params.checkOut) : null;

  if (!start || !end || end.getTime() <= start.getTime()) {
    return {
      nights: 1,
      nightlyRates: [{ date: params.checkIn || "", price: safeBase, kind: "base" }],
      roomSubtotal: safeBase,
      weekendNights: 0,
      peakNights: 0,
    };
  }

  const diffDays = Math.min(
    365,
    Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)))
  );

  const weekendPrice =
    typeof params.pricingRules?.weekendPrice === "number" && params.pricingRules.weekendPrice > 0
      ? params.pricingRules.weekendPrice
      : undefined;
  const peakRates = Array.isArray(params.pricingRules?.peakRates)
    ? params.pricingRules.peakRates
    : [];

  const nightlyRates: NightRateDetail[] = [];
  let roomSubtotal = 0;
  let weekendNights = 0;
  let peakNights = 0;

  for (let i = 0; i < diffDays; i += 1) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = formatUtcIso(d);
    const dayOfWeek = d.getUTCDay(); // 0=Sun, 5=Fri, 6=Sat

    const matchedPeak = peakRates.find(
      (pr) => pr.price > 0 && pr.startDate <= iso && iso <= pr.endDate
    );

    if (matchedPeak) {
      nightlyRates.push({
        date: iso,
        price: matchedPeak.price,
        kind: "peak",
        label: matchedPeak.label || "Peak Rate",
      });
      roomSubtotal += matchedPeak.price;
      peakNights += 1;
    } else if (weekendPrice !== undefined && (dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0)) {
      nightlyRates.push({
        date: iso,
        price: weekendPrice,
        kind: "weekend",
        label: "Weekend Rate",
      });
      roomSubtotal += weekendPrice;
      weekendNights += 1;
    } else {
      nightlyRates.push({
        date: iso,
        price: safeBase,
        kind: "base",
      });
      roomSubtotal += safeBase;
    }
  }

  return {
    nights: diffDays,
    nightlyRates,
    roomSubtotal,
    weekendNights,
    peakNights,
  };
}

export interface StayPricingQuote {
  nights: number;
  nightlyRates: NightRateDetail[];
  weekendNights: number;
  peakNights: number;
  roomSubtotal: number;
  longStayDiscount: number;
  longStayDiscountPct: number;
  groupDiscount: number;
  groupDiscountPct: number;
  selectedAddOnItems: SelectedAddOnRecord[];
  addOnsTotal: number;
  promoApplied: HotelPromoCode | null;
  promoDiscount: number;
  promoError: string;
  finalTotalBase: number;
  effectiveNightlyAvg: number;
}

export function computeStayPricingQuote(params: {
  basePrice: number;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  pricingRules?: RoomPricingRules;
  selectedAddOns?: HotelAddOn[];
  promoCodeInput?: string;
  allPromoCodes?: HotelPromoCode[];
  todayIso?: string;
}): StayPricingQuote {
  const safeGuests = Math.max(1, Math.floor(Number(params.guests) || 1));
  const breakdown = computeNightlyBreakdown({
    basePrice: params.basePrice,
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    pricingRules: params.pricingRules,
  });

  const { nights, roomSubtotal } = breakdown;
  const rules = params.pricingRules;

  const lsMin = Number(rules?.longStayMinNights) || 0;
  const lsPct = Math.min(90, Math.max(0, Number(rules?.longStayDiscountPct) || 0));
  const longStayDiscountPct = lsMin > 0 && lsPct > 0 && nights >= lsMin ? lsPct : 0;
  const longStayDiscount = Math.round((roomSubtotal * longStayDiscountPct) / 100);

  const afterLongStay = Math.max(0, roomSubtotal - longStayDiscount);

  const grpMin = Number(rules?.groupMinGuests) || 0;
  const grpPct = Math.min(90, Math.max(0, Number(rules?.groupDiscountPct) || 0));
  const groupDiscountPct = grpMin > 0 && grpPct > 0 && safeGuests >= grpMin ? grpPct : 0;
  const groupDiscount = Math.round((afterLongStay * groupDiscountPct) / 100);

  const selectedAddOnItems: SelectedAddOnRecord[] = (params.selectedAddOns || [])
    .filter((a) => a && a.enabled && a.price >= 0)
    .map((a) => {
      let total = a.price;
      if (a.pricingType === "per_night") total = a.price * nights;
      else if (a.pricingType === "per_guest") total = a.price * safeGuests;
      return {
        id: a.id,
        name: a.name,
        pricingType: a.pricingType,
        unitPriceBase: a.price,
        totalPriceBase: Math.round(total),
      };
    });

  const addOnsTotal = selectedAddOnItems.reduce((sum, item) => sum + item.totalPriceBase, 0);
  const prePromoTotal = Math.max(0, afterLongStay - groupDiscount + addOnsTotal);

  let promoApplied: HotelPromoCode | null = null;
  let promoDiscount = 0;
  let promoError = "";

  const normalizedInput = (params.promoCodeInput || "").trim().toUpperCase();
  if (normalizedInput) {
    const match = (params.allPromoCodes || []).find(
      (p) => p.code.trim().toUpperCase() === normalizedInput
    );
    const today = params.todayIso || new Date().toISOString().slice(0, 10);

    if (!match || !match.active) {
      promoError = "Invalid or inactive promo code.";
    } else if (match.expiresAt && match.expiresAt < today) {
      promoError = `Promo code ${match.code} has expired.`;
    } else if (match.minNights && nights < match.minNights) {
      promoError = `Requires at least ${match.minNights} night${match.minNights > 1 ? "s" : ""}.`;
    } else if (match.minGuests && safeGuests < match.minGuests) {
      promoError = `Requires at least ${match.minGuests} guest${match.minGuests > 1 ? "s" : ""}.`;
    } else {
      promoApplied = match;
      if (match.discountType === "percent") {
        const pct = Math.min(90, Math.max(0, Number(match.discountValue) || 0));
        promoDiscount = Math.round((prePromoTotal * pct) / 100);
      } else {
        promoDiscount = Math.min(prePromoTotal, Math.max(0, Math.round(Number(match.discountValue) || 0)));
      }
    }
  }

  const finalTotalBase = Math.max(0, prePromoTotal - promoDiscount);
  const effectiveNightlyAvg = nights > 0 ? Math.round((afterLongStay - groupDiscount) / nights) : params.basePrice;

  return {
    nights,
    nightlyRates: breakdown.nightlyRates,
    weekendNights: breakdown.weekendNights,
    peakNights: breakdown.peakNights,
    roomSubtotal,
    longStayDiscount,
    longStayDiscountPct,
    groupDiscount,
    groupDiscountPct,
    selectedAddOnItems,
    addOnsTotal,
    promoApplied,
    promoDiscount,
    promoError,
    finalTotalBase,
    effectiveNightlyAvg,
  };
}

export interface RoomBookingOverlapInput {
  roomId: string;
  checkIn: string;
  checkOut: string;
  arrivalTime?: string;
  departureTime?: string;
  status?: string;
  stayStatus?: string;
}

export interface RoomAvailabilityResult {
  totalUnits: number;
  maxBookedUnits: number;
  maxBlockedUnits: number;
  remainingUnits: number;
  isAvailable: boolean;
}

/**
 * Computes remaining bookable units for a room across a requested stay window.
 * Checks both active bookings and owner-configured blocked/blackout dates.
 */
export function getRoomRemainingUnits(params: {
  roomId: string;
  totalUnits?: number;
  blockedDates?: BlockedDateRange[];
  bookings: RoomBookingOverlapInput[];
  checkIn: string;
  checkOut: string;
  arrivalTime?: string;
  departureTime?: string;
}): RoomAvailabilityResult {
  const totalUnits = Math.max(1, Math.floor(Number(params.totalUnits) || 1));
  const reqStart = new Date(`${params.checkIn}T${params.arrivalTime || "14:00"}`).getTime();
  const reqEnd = new Date(`${params.checkOut}T${params.departureTime || "11:00"}`).getTime();

  if (Number.isNaN(reqStart) || Number.isNaN(reqEnd) || reqEnd <= reqStart) {
    return {
      totalUnits,
      maxBookedUnits: 0,
      maxBlockedUnits: 0,
      remainingUnits: totalUnits,
      isAvailable: true,
    };
  }

  let bookedCount = 0;
  for (const b of params.bookings) {
    if (b.roomId !== params.roomId) continue;
    if (b.status !== "Approved" && b.status !== "Confirmed") continue;
    if (b.stayStatus === "checked_out") continue;
    const bStart = new Date(`${b.checkIn}T${b.arrivalTime || "14:00"}`).getTime();
    const bEnd = new Date(`${b.checkOut}T${b.departureTime || "11:00"}`).getTime();
    if (Number.isNaN(bStart) || Number.isNaN(bEnd)) continue;
    if (reqStart < bEnd && reqEnd > bStart) {
      bookedCount += 1;
    }
  }

  let blockedCount = 0;
  for (const blk of params.blockedDates || []) {
    if (!blk.startDate || !blk.endDate) continue;
    const blkStart = new Date(`${blk.startDate}T00:00`).getTime();
    const blkEnd = new Date(`${blk.endDate}T23:59`).getTime();
    if (Number.isNaN(blkStart) || Number.isNaN(blkEnd)) continue;
    if (reqStart <= blkEnd && reqEnd >= blkStart) {
      blockedCount += Math.max(1, Math.floor(Number(blk.unitsBlocked) || 1));
    }
  }

  const remainingUnits = Math.max(0, totalUnits - bookedCount - blockedCount);
  return {
    totalUnits,
    maxBookedUnits: bookedCount,
    maxBlockedUnits: blockedCount,
    remainingUnits,
    isAvailable: remainingUnits > 0,
  };
}

