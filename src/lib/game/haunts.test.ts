import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { exorciseQuestions, HAUNT_GROWTH_DAYS, HAUNT_LEVEL_NAMES, hauntLevel, hauntQuestions, hauntsOf, reviewQueue } from "./haunts";
import type { Haunt } from "./types";

type State = { missed: string[]; haunts: Haunt[]; createdOn: string };
const START = "2026-11-28";
const fresh = (): State => ({ missed: [], haunts: [], createdOn: START });

/** A wrong answer somewhere (miss) or a review chamber round where `ids` were answered right (review). */
type Event = { kind: "miss" | "review"; ids: string[]; day: number };

const ids = fc.constantFrom("q1", "q2", "q3", "q4", "q5");
const eventArb: fc.Arbitrary<Event> = fc.record({
  kind: fc.constantFrom("miss" as const, "review" as const),
  ids: fc.array(ids, { maxLength: 4 }),
  day: fc.integer({ min: 0, max: 20 }),
});

/** The rules written out plainly. A Map keeps insertion order, like the missed list. */
function model(events: readonly Event[]): Haunt[] {
  const haunted = new Map<string, Haunt>();
  for (const e of events) {
    if (e.kind === "miss") {
      for (const id of new Set(e.ids)) {
        const current = haunted.get(id);
        haunted.set(id, current ? { ...current, misses: current.misses + 1 } : { id, since: addDays(START, e.day), misses: 1 });
      }
    } else {
      for (const id of e.ids) haunted.delete(id);
    }
  }
  return [...haunted.values()];
}

function run(events: readonly Event[]): State {
  let state = fresh();
  for (const e of events) {
    state = e.kind === "miss" ? hauntQuestions(state, e.ids, addDays(START, e.day)) : exorciseQuestions(state, e.ids).campaign;
  }
  return state;
}

describe("haunted questions", () => {
  it("haunt from the first miss, grow with each miss and only leave when beaten in the review chamber", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 30 }), (events) => {
        const state = run(events);
        expect(hauntsOf(state)).toEqual(model(events));
      }),
    );
  });

  it("keep the missed list and the haunting records in step", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 30 }), (events) => {
        const state = run(events);
        expect(state.haunts.map((h) => h.id)).toEqual(state.missed);
        expect(new Set(state.missed).size).toBe(state.missed.length);
        for (const h of state.haunts) expect(h.misses).toBeGreaterThanOrEqual(1);
      }),
    );
  });

  it("report which questions were exorcised", () => {
    const state = hauntQuestions(fresh(), ["q1", "q2"], START);
    const { campaign, exorcised } = exorciseQuestions(state, ["q2", "q9"]);
    expect(exorcised).toEqual(["q2"]);
    expect(campaign.missed).toEqual(["q1"]);
    expect(exorciseQuestions(campaign, ["q9"]).campaign).toBe(campaign);
    expect(hauntQuestions(campaign, [], START)).toBe(campaign);
  });

  it("treat a missed question without a record as missed once on the first day", () => {
    const legacy: State = { missed: ["q1"], haunts: [], createdOn: START };
    expect(hauntsOf(legacy)).toEqual([{ id: "q1", since: START, misses: 1 }]);
    expect(hauntQuestions(legacy, ["q1"], "2026-12-01").haunts).toEqual([{ id: "q1", since: START, misses: 2 }]);
  });
});

describe("haunt level", () => {
  const hauntArb = fc.record({ id: fc.constant("q"), since: fc.constant(START), misses: fc.integer({ min: 1, max: 6 }) });

  it("stays within 1..3 and never weakens with more misses or more days", () => {
    fc.assert(
      fc.property(hauntArb, fc.integer({ min: 0, max: 30 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 5 }), (haunt, day, moreMisses, moreDays) => {
        const today = addDays(START, day);
        const level = hauntLevel(haunt, today);
        expect([1, 2, 3]).toContain(level);
        expect(hauntLevel({ ...haunt, misses: haunt.misses + moreMisses }, today)).toBeGreaterThanOrEqual(level);
        expect(hauntLevel(haunt, addDays(today, moreDays))).toBeGreaterThanOrEqual(level);
      }),
    );
  });

  it("starts faint, rises per extra miss and per two days left unreviewed", () => {
    const h = { id: "q", since: START, misses: 1 };
    expect(hauntLevel(h, START)).toBe(1);
    expect(HAUNT_LEVEL_NAMES[hauntLevel(h, START)]).toBe("faint");
    expect(hauntLevel(h, addDays(START, HAUNT_GROWTH_DAYS - 1))).toBe(1);
    expect(hauntLevel(h, addDays(START, HAUNT_GROWTH_DAYS))).toBe(2);
    expect(hauntLevel({ ...h, misses: 2 }, START)).toBe(2);
    expect(hauntLevel({ ...h, misses: 2 }, addDays(START, HAUNT_GROWTH_DAYS))).toBe(3);
    expect(hauntLevel(h, "2026-11-01")).toBe(1);
  });
});

describe("review queue", () => {
  it("lists every haunted question once, strongest first, then the oldest", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 30 }), fc.integer({ min: 0, max: 30 }), (events, day) => {
        const state = run(events);
        const today = addDays(START, day);
        const queue = reviewQueue(state, today);
        expect([...queue].sort()).toEqual([...state.missed].sort());
        const byId = new Map(hauntsOf(state).map((h) => [h.id, h]));
        for (let i = 1; i < queue.length; i++) {
          const a = byId.get(queue[i - 1])!;
          const b = byId.get(queue[i])!;
          const [la, lb] = [hauntLevel(a, today), hauntLevel(b, today)];
          expect(la).toBeGreaterThanOrEqual(lb);
          if (la === lb) expect(a.since <= b.since).toBe(true);
        }
      }),
    );
  });
});
