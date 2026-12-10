import { PitstopCategory, PitstopFacility } from "./adaptiveTypes";

const STALE_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Great-circle Haversine distance in meters.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Estimates walking/driving detour minutes cleanly from straight-line distance + route buffer.
 */
export function estimateDetourMinutes(distanceMeters: number): number {
  if (distanceMeters <= 150) return 2;
  // Assume average urban transit ~18 km/h (300 m/min) with 1.35 road factor
  return Math.max(2, Math.round((distanceMeters * 1.35) / 300));
}

export function isReportStale(
  lastVerifiedAt?: string,
  nowMs: number = Date.now()
): boolean {
  if (!lastVerifiedAt) return false;
  const ts = new Date(lastVerifiedAt).getTime();
  if (Number.isNaN(ts)) return false;
  return nowMs - ts > STALE_THRESHOLD_MS;
}

export function rankPitstopFacilities(
  facilities: PitstopFacility[],
  options: {
    categoryFilter?: PitstopCategory | "all";
    maxDetourMeters?: number;
    accessibleRequired?: boolean;
    preferFree?: boolean;
    nowMs?: number;
  } = {}
): PitstopFacility[] {
  const nowMs = options.nowMs ?? Date.now();
  const maxMeters = options.maxDetourMeters ?? 15_000;

  return facilities
    .filter((f) => {
      if (
        options.categoryFilter &&
        options.categoryFilter !== "all" &&
        f.category !== options.categoryFilter
      ) {
        return false;
      }
      if (f.distanceMeters > maxMeters) return false;
      if (options.accessibleRequired && f.accessible === false) return false;
      return true;
    })
    .map((f) => ({
      ...f,
      staleWarning: isReportStale(f.lastVerifiedAt, nowMs),
    }))
    .sort((a, b) => {
      // Prioritize accessible match first when requested
      if (options.accessibleRequired) {
        const accRank = (x: PitstopFacility) =>
          x.accessible === true ? 0 : x.accessible === null ? 1 : 2;
        const diff = accRank(a) - accRank(b);
        if (diff !== 0) return diff;
      }

      if (options.preferFree) {
        const freeDiff =
          (a.costType === "free" ? 0 : 1) - (b.costType === "free" ? 0 : 1);
        if (freeDiff !== 0) return freeDiff;
      }

      // Verified/fresh facilities rank slightly higher at close distances
      const score = (x: PitstopFacility) => {
        const verBonus =
          x.verificationStatus === "verified"
            ? -250
            : x.verificationStatus === "community_reported" && !x.staleWarning
            ? -120
            : 0;
        return x.distanceMeters + verBonus;
      };
      return score(a) - score(b);
    });
}

