import { beforeEach, describe, it, expect, vi } from "vitest";
import { loadStory } from "../app/components/wrapped/loadStory";

const mock = vi.hoisted(() => ({
  auth: { currentUser: { uid: "a" } as { uid: string } | null },
  getDoc: vi.fn(),
  getDocs: vi.fn(),
}));
vi.mock("../app/lib/firebase", () => ({ auth: mock.auth, db: {} }));
vi.mock("firebase/firestore", () => {
  const path = (_: unknown, ...parts: string[]) => parts.join("/");
  return {
    getDoc: mock.getDoc,
    getDocs: mock.getDocs,
    collection: path,
    doc: path,
    where: (...criteria: string[]) => criteria,
    query: (...args: unknown[]) => args,
  };
});
const snapshot = (...items: unknown[]) => ({ docs: items.map((item) => ({ data: () => item })) });
beforeEach(() => {
  mock.auth.currentUser = { uid: "a" };
  mock.getDoc.mockReset().mockResolvedValue({ data: () => ({ members: ["a"], title: "Goa" }) });
  mock.getDocs.mockReset().mockResolvedValue(snapshot());
});
describe("Wrapped data access", () => {
  it("rejects missing sessions and invalid IDs before reading anything", async () => {
    await expect(loadStory("bad/id")).rejects.toThrow();
    mock.auth.currentUser = null;
    await expect(loadStory("t")).rejects.toThrow();
    expect(mock.getDoc).not.toHaveBeenCalled();
  });
  it("reads the trip first and stops if membership is missing", async () => {
    mock.auth.currentUser = { uid: "b" };
    await expect(loadStory("t")).rejects.toThrow();
    expect(mock.getDoc).toHaveBeenCalledWith("trips/t");
    expect(mock.getDocs).not.toHaveBeenCalled();
  });
  it("limits reads to one trip and offers a partial story if a query fails", async () => {
    mock.getDocs
      .mockResolvedValueOnce(snapshot({ title: "Beach" }))
      .mockRejectedValueOnce(new Error("offline"));
    const story = await loadStory("t");
    expect(mock.getDocs.mock.calls).toEqual([
      [["activities", ["tripId", "==", "t"]]],
      [["expenses", ["tripId", "==", "t"]]],
      ["trips/t/hotel_polls"],
    ]);
    expect(story.missing).toEqual(["expenses"]);
    expect(story.chapters).toEqual(["intro", "crew", "route", "poster"]);
  });
  it("discards late results after an account switch", async () => {
    mock.getDocs.mockImplementationOnce(async () => {
      mock.auth.currentUser = { uid: "b" };
      return snapshot();
    });
    await expect(loadStory("t")).rejects.toThrow();
  });
});
