const ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);

export function getCurrencyDecimals(currency = "INR"): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 0 : 2;
}

/**
 * Converts a major currency amount (e.g. 240.50) into integer minor units (e.g. 24050 paise).
 */
export function toMinorUnits(amount: number, currency = "INR"): number {
  if (!Number.isFinite(amount)) return 0;
  const decimals = getCurrencyDecimals(currency);
  const factor = Math.pow(10, decimals);
  return Math.round(amount * factor);
}

/**
 * Converts integer minor units back to a major decimal value.
 */
export function fromMinorUnits(minor: number, currency = "INR"): number {
  if (!Number.isFinite(minor)) return 0;
  const decimals = getCurrencyDecimals(currency);
  const factor = Math.pow(10, decimals);
  return minor / factor;
}

/**
 * Formats integer minor units cleanly for display.
 */
export function formatMinorUnits(
  minor: number,
  currency = "INR",
  locale = "en-IN"
): string {
  const decimals = getCurrencyDecimals(currency);
  const value = fromMinorUnits(minor, currency);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return `${currency.toUpperCase()} ${value.toFixed(decimals)}`;
  }
}

/**
 * Evenly splits an integer minor-unit total across N participants without losing or creating a single paise/cent.
 * Remainder units are distributed 1 unit at a time to the first `remainder` slots.
 */
export function splitMinorUnitsEqually(
  totalMinor: number,
  participantCount: number
): number[] {
  if (participantCount <= 0 || !Number.isFinite(totalMinor)) return [];
  const cleanTotal = Math.round(totalMinor);
  const base = Math.trunc(cleanTotal / participantCount);
  const remainder = cleanTotal - base * participantCount;
  const sign = remainder >= 0 ? 1 : -1;
  const absRem = Math.abs(remainder);

  return Array.from({ length: participantCount }, (_, idx) =>
    idx < absRem ? base + sign : base
  );
}

