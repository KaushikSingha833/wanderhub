export type AeroFeatureFlag =
  | "serverOtp"
  | "aeroNow"
  | "aeroReady"
  | "aeroCommit"
  | "aeroRealityCheck"
  | "aeroFairTrip"
  | "aeroBranch"
  | "aeroRefundGuard"
  | "aeroRescue"
  | "aeroOfflineCapsule"
  | "aeroPitstop"
  | "aeroAccess"
  | "aeroGuardian";

const DEFAULT_FLAGS: Record<AeroFeatureFlag, boolean> = {
  serverOtp: true,
  aeroNow: true,
  aeroReady: true,
  aeroCommit: true,
  aeroRealityCheck: true,
  aeroFairTrip: false,
  aeroBranch: false,
  aeroRefundGuard: false,
  aeroRescue: false,
  aeroOfflineCapsule: false,
  aeroPitstop: false,
  aeroAccess: false,
  aeroGuardian: false,
};

/**
 * Checks whether an AERO Adaptive OS capability is enabled.
 * Supports NEXT_PUBLIC_AERO_FLAGS comma-separated overrides (e.g. "aeroNow=false").
 */
export function isFeatureEnabled(flag: AeroFeatureFlag): boolean {
  const overrideRaw = process.env.NEXT_PUBLIC_AERO_FLAGS;
  if (overrideRaw) {
    for (const token of overrideRaw.split(",")) {
      const [key, val] = token.trim().split("=");
      if (key === flag && (val === "true" || val === "false")) {
        return val === "true";
      }
    }
  }
  return DEFAULT_FLAGS[flag];
}

export function getAllFeatureFlags(): Record<AeroFeatureFlag, boolean> {
  return (Object.keys(DEFAULT_FLAGS) as AeroFeatureFlag[]).reduce(
    (acc, key) => {
      acc[key] = isFeatureEnabled(key);
      return acc;
    },
    {} as Record<AeroFeatureFlag, boolean>
  );
}

