import { toMinorUnits } from "../../lib/currency";

export type Row = Record<string, unknown>;
export type Source = "activities" | "expenses" | "polls";
export type Records = Record<Source, Row[] | null>;
export type Chapter = "intro" | "crew" | "route" | "stay" | "spend" | "poster";
export const labels = {
  intro: "The journey",
  crew: "The crew",
  route: "The itinerary",
  stay: "Hotel vote",
  spend: "Trip spending",
  poster: "Your postcard",
};
export const palettes = ["Alpine", "Sunset", "Midnight"] as const;
export function plural(n: number, word: string, many = word + "s") {
  return n === 1 ? word : many;
}
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function money(paise: number) {
  return rupees.format(paise / 100);
}

function clean(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 300) : "";
}
// Dates in the trip editor are calendar days, never instants in the reader's time zone.
function day(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === value ? d : null;
}
function date(d: Date, withYear = true) {
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

function route(rows: Row[]) {
  const plans = rows
    .map((row) => ({
      title: clean(row.title) || clean(row.location),
      date: day(row.date),
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(clean(row.time)) ? clean(row.time) : "",
    }))
    .filter((a) => a.title)
    .sort(
      (a, b) =>
        (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity) ||
        a.time.localeCompare(b.time) ||
        a.title.localeCompare(b.title),
    );
  const counts = new Map<number, number>();
  for (const item of plans) if (item.date) counts.set(+item.date, (counts.get(+item.date) || 0) + 1);
  const peak = [...counts].sort((a, b) => b[1] - a[1])[0];
  const highlights = plans
    .filter((_, i) => i === 0 || i === plans.length - 1 || i === Math.floor((plans.length - 1) / 2))
    .map((p) => ({
      title: p.title,
      when: [p.date ? date(p.date, false) : "", p.time].filter(Boolean).join(" · "),
    }));
  return {
    count: plans.length,
    highlights,
    busiest: peak && peak[1] > 1 ? { date: date(new Date(peak[0]), false), count: peak[1] } : null,
  };
}
function vote(rows: Row[]) {
  const ranked = rows
    .map((p) => ({
      name: clean(p.name),
      yes:
        p.votes && typeof p.votes === "object"
          ? Object.values(p.votes).filter((v) => v === "yes").length
          : 0,
    }))
    .filter((p) => p.yes > 0 && p.name)
    .sort((a, b) => b.yes - a.yes || a.name.localeCompare(b.name));
  if (!ranked.length) return null;
  const yes = ranked[0].yes;
  return { yes, leaders: ranked.filter((p) => p.yes === yes).map((p) => p.name) };
}
function ledger(rows: Row[]) {
  const groups = new Map<string, number>();
  let total = 0;
  for (const e of rows) {
    // AERO stores major INR units, including branch expenses. Do not re-convert or split by payer.
    if (
      typeof e.amount !== "number" ||
      !Number.isFinite(e.amount) ||
      (e.currency != null && clean(e.currency).toUpperCase() !== "INR")
    )
      return null;
    const amount = toMinorUnits(e.amount, "INR");
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(total + amount)) return null;
    total += amount;
    const name = clean(e.category) || "Other";
    groups.set(name, (groups.get(name) || 0) + amount);
  }
  const categories = Array.from(groups, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value,
  );
  return { total, count: rows.length, categories };
}

export function summarize(trip: Row, records: Records) {
  const title = clean(trip.title) || "Our trip";
  const start = day(trip.startDate),
    end = day(trip.endDate);
  const days = start && end && +end >= +start ? 1 + (+end - +start) / 86400000 : null;
  const dates =
    start && end && days
      ? days === 1
        ? date(start)
        : date(start, start.getUTCFullYear() !== end.getUTCFullYear()) + " – " + date(end)
      : "";
  const members = Array.from(
    new Set(
      Array.isArray(trip.members) ? trip.members.filter((m) => typeof m === "string" && m.trim()) : [],
    ),
  );
  const names = (trip.memberNames && typeof trip.memberNames === "object" ? trip.memberNames : {}) as Row;
  const crew = members.map((id) => {
    const name = clean(names[id]);
    return name && name !== id && !name.includes("@") ? name.split(" ")[0] : "";
  });
  const itinerary = records.activities ? route(records.activities) : null;
  const stay = records.polls ? vote(records.polls) : null;
  const spend = records.expenses ? ledger(records.expenses) : null;
  const missing: string[] = [];
  if (!itinerary) missing.push("itinerary");
  if (!records.polls) missing.push("hotel votes");
  if (!spend) missing.push("expenses");
  const chapters: Chapter[] = ["intro"];
  if (crew.length) chapters.push("crew");
  if (itinerary?.count) chapters.push("route");
  if (stay) chapters.push("stay");
  if (spend?.count) chapters.push("spend");
  chapters.push("poster");
  return {
    title,
    days,
    dates,
    year: days ? String(start?.getUTCFullYear()) : "",
    crew,
    itinerary,
    stay,
    spend,
    missing,
    chapters,
  };
}
export type Story = ReturnType<typeof summarize>;

export function describe(s: Story, c: Chapter) {
  switch (c) {
    case "crew":
      return [
        s.crew.length + " " + plural(s.crew.length, "traveller"),
        ...s.crew.filter(Boolean).slice(0, 8),
      ].join(". ");
    case "route":
      return [
        s.itinerary?.count + " planned activities",
        ...s.itinerary!.highlights.map((p) => p.when + " " + p.title),
      ].join(". ");
    case "stay":
      return s.stay!.leaders.join(", ") + ". " + s.stay!.yes + " yes " + plural(s.stay!.yes, "vote");
    case "spend":
      return [
        money(s.spend!.total) + " logged",
        ...s.spend!.categories.map((g) => g.name + " " + money(g.value)),
      ].join(". ");
    default:
      return [
        s.title,
        s.dates,
        s.days ? s.days + " " + plural(s.days, "day") : "",
        s.crew.length + " " + plural(s.crew.length, "traveller"),
      ]
        .filter(Boolean)
        .join(". ");
  }
}
