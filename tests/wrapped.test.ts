import { describe, it, expect } from "vitest";
import { summarize, money } from "../app/components/wrapped/story";
const empty = { activities: [], expenses: [], polls: [] };
const t = {
  title: "Kasol",
  startDate: "2024-02-28",
  endDate: "2024-03-01",
  members: ["a", "b", "a"],
  memberNames: { a: "Orin Chen", b: "b@host" },
};
describe("Trip Wrapped", () => {
  it("uses inclusive calendar days and distinct travellers without exposing emails", () => {
    const s = summarize(t, empty);
    expect(s.days).toBe(3);
    expect(s.crew).toEqual(["Orin", ""]);
    expect(s.chapters).toEqual(["intro", "crew", "poster"]);
    expect(summarize({ ...t, endDate: t.startDate }, empty).days).toBe(1);
    expect(summarize({ ...t, startDate: "2024-02-30" }, empty).days).toBeNull();
  });
  it("aggregates paise, including subgroup expenses only once", () => {
    const s = summarize(t, {
      ...empty,
      expenses: [
        { amount: 210.12, category: "Food" },
        { amount: 1.21, category: "Food", branchId: "b" },
        { amount: 10 },
      ],
    });
    expect(s.spend?.total).toBe(22133);
    expect(s.spend?.categories[0].value).toBe(21133);
    expect(money(22133)).toContain("221.33");
  });
  it("skips incomplete sources and corrupt totals", () => {
    const s = summarize(t, { activities: null, polls: [], expenses: [{ amount: 10 }, { amount: NaN }] });
    expect(s.missing).toEqual(["itinerary", "expenses"]);
    expect(s.chapters).not.toContain("spend");
    expect(summarize(t, { ...empty, expenses: [{ amount: 22, currency: "EUR" }] }).spend).toBeNull();
  });
  it("reports a tie and no winner on zero votes", () => {
    const s = summarize(t, {
      ...empty,
      polls: [
        { name: "B", votes: { a: "yes", b: "no" } },
        { name: "A", votes: { b: "yes" } },
      ],
    });
    expect(s.stay).toEqual({ leaders: ["A", "B"], yes: 1 });
    expect(summarize(t, { ...empty, polls: [{ name: "B", votes: { a: "no" } }] }).stay).toBeNull();
  });
  it("orders planned stops and finds busy days", () => {
    const s = summarize(t, {
      ...empty,
      activities: [
        { title: "Lake", date: "2024-03-01" },
        { title: "Cafe", date: "2024-02-29", time: "12:30" },
        { title: "Ridge", date: "2024-02-29", time: "07:00" },
      ],
    });
    expect(s.itinerary?.highlights.map((x) => x.title)).toEqual(["Ridge", "Cafe", "Lake"]);
    expect(s.itinerary?.busiest?.count).toBe(2);
  });
});
