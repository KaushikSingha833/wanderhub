export type TripLifecycleMode = "pre_trip" | "active" | "post_trip";

/**
 * Returns today's YYYY-MM-DD string in the given IANA destination timezone (falls back to local browser time).
 */
export function getDateStrInTimeZone(
  timeZone?: string,
  referenceDate: Date = new Date()
): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(referenceDate);
      const year = parts.find((p) => p.type === "year")?.value;
      const month = parts.find((p) => p.type === "month")?.value;
      const day = parts.find((p) => p.type === "day")?.value;
      if (year && month && day) return `${year}-${month}-${day}`;
    } catch {
      // Invalid IANA timezone; fall through to local date
    }
  }
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const d = String(referenceDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Determines whether a trip is in pre-trip, active, or post-trip mode using destination timezone.
 */
export function getTripLifecycleMode({
  startDate,
  endDate,
  timeZone,
  overrideMode,
  now = new Date(),
}: {
  startDate?: string;
  endDate?: string;
  timeZone?: string;
  overrideMode?: TripLifecycleMode | null;
  now?: Date;
}): TripLifecycleMode {
  if (overrideMode) return overrideMode;
  const todayStr = getDateStrInTimeZone(timeZone, now);
  if (startDate && todayStr < startDate) return "pre_trip";
  if (endDate && todayStr > endDate) return "post_trip";
  return "active";
}

/**
 * Parses "YYYY-MM-DD" + optional time ("HH:MM" or "09:30 AM") into minutes since midnight for deterministic scheduling math.
 */
export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim().toUpperCase();
  const amPmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const mins = Number(amPmMatch[2]);
    const period = amPmMatch[3];
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + mins;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = Number(match24[1]);
    const mins = Number(match24[2]);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return hours * 60 + mins;
  }
  return null;
}

export function formatMinutesTo12Hour(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

