import { describe, expect, it } from "vitest";
import { seededRng } from "./rng";
import {
  addSwissRound,
  finishEvent,
  newEvent,
  nextStep,
  pairNextRound,
  setResult,
  startCut,
  startSwiss,
} from "./event";
import { corpGames, nightSide } from "./cut";
import { eventResults, leaderboard, nightWins } from "./points";
import { NIGHT, knockoutSizeFor, swissRoundsFor } from "./rules";
import { byId, match, players, round } from "./test-helpers";
import type { EventState } from "./types";

const night = (n: number, extra: Partial<EventState> = {}) =>
  newEvent({ id: "n", ruleset: 2, entrants: players(n), ...extra });

describe("Swiss rounds for a night", () => {
  it.each([
    [2, 1],
    [3, 3],
    [4, 3],
    [5, 4],
    [6, 4],
    [8, 4],
    [9, 5],
    [10, 5],
    [16, 5],
    [17, 6],
  ])("%i players -> %i rounds", (n, rounds) => expect(swissRoundsFor(n)).toBe(rounds));

  it("is at least 1 and never more than the players allow", () => {
    for (let n = 2; n <= 40; n++) {
      const r = swissRoundsFor(n);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(n % 2 === 0 ? n - 1 : n);
    }
  });
});

describe("knockout size", () => {
  it.each([
    [2, 0],
    [3, 2],
    [7, 2],
    [8, 4],
    [20, 4],
  ])("%i players -> %i", (n, size) => expect(knockoutSizeFor(n)).toBe(size));
});

describe("starting a night", () => {
  it("fixes single-sided Swiss, the round count and the knockout from the player count", () => {
    const ev = startSwiss(
      night(9, { format: "double", cutFormat: "series", swissRounds: 9, cutSize: 8 }),
      byId,
      seededRng(1),
    );
    expect(ev).toMatchObject({ format: "single", cutFormat: "single", swissRounds: 5, cutSize: 4 });
    expect(ev.rounds).toHaveLength(1);
  });

  it("two players: one Swiss round and no knockout", () => {
    const ev = startSwiss(night(2), byId, seededRng(1));
    expect(ev).toMatchObject({ swissRounds: 1, cutSize: 0 });
  });

  it("a small night ends in a final between the top 2", () => {
    const rng = seededRng(3);
    let ev = startSwiss(night(4), byId, rng);
    expect(ev.swissRounds).toBe(3);
    for (let r = 0; r < 3; r++) {
      ev.rounds[r]!.matches.forEach((_, mi) => {
        ev = setResult(ev, { phase: "swiss", round: r, match: mi, game: 1, result: "A" }, byId, rng);
      });
      if (r < 2) ev = pairNextRound(ev, byId, rng);
    }
    expect(nextStep(ev)).toBe("start-cut");
    ev = startCut(ev, byId, rng);
    expect(ev.cut).toHaveLength(1);
    expect(ev.cut[0]!.matches).toHaveLength(1);
    ev = setResult(ev, { phase: "cut", round: 0, match: 0, game: 1, result: "A" }, byId, rng);
    expect(ev.status).toBe("done");
  });

  it("8 players play a top 4: semis, then the final pairs itself and finishing ends the night", () => {
    const rng = seededRng(7);
    let ev = startSwiss(night(8), byId, rng);
    expect(ev.cutSize).toBe(4);
    for (let r = 0; r < ev.swissRounds!; r++) {
      ev.rounds[r]!.matches.forEach((_, mi) => {
        ev = setResult(ev, { phase: "swiss", round: r, match: mi, game: 1, result: "A" }, byId, rng);
      });
      if (r < ev.swissRounds! - 1) ev = pairNextRound(ev, byId, rng);
    }
    ev = startCut(ev, byId, rng);
    expect(ev.cut[0]!.matches).toHaveLength(2);
    for (const mi of [0, 1])
      ev = setResult(ev, { phase: "cut", round: 0, match: mi, game: 1, result: "A" }, byId, rng);
    expect(ev.cut).toHaveLength(2);
    ev = setResult(ev, { phase: "cut", round: 1, match: 0, game: 1, result: "B" }, byId, rng);
    expect(ev.status).toBe("done");
  });
});

describe("+1 round", () => {
  it("is only allowed once the planned rounds are all reported", () => {
    const rng = seededRng(2);
    let ev = startSwiss(night(2), byId, rng);
    expect(() => addSwissRound(ev)).toThrow();
    ev = setResult(ev, { phase: "swiss", round: 0, match: 0, game: 1, result: "A" }, byId, rng);
    expect(() => finishEvent(ev)).not.toThrow();
    const more = addSwissRound(ev);
    expect(more.swissRounds).toBe(2);
    expect(nextStep(more)).toBe("pair-next");
  });
});

describe("knockout sides balance over the whole night", () => {
  it("the player who has played more Corp tonight plays Runner", () => {
    const swiss = [
      round(match("a", "x", null, "a")),
      round(match("a", "y", null, "a"), match("b", "z", null, "a")),
    ];
    expect(corpGames(swiss)).toEqual({ a: 2, b: 1 });
    // a has played Corp twice, b once: a is the Runner, so b (side "b") is Corp.
    for (let seed = 1; seed <= 20; seed++) expect(nightSide(swiss, "a", "b", seededRng(seed))).toBe("b");
    for (let seed = 1; seed <= 20; seed++) expect(nightSide(swiss, "b", "a", seededRng(seed))).toBe("a");
  });

  it("counts knockout rounds too, and a level count is random", () => {
    const rounds = [round(match("a", "b", "A", "a")), round(match("b", "a", null, "a"))];
    // One Corp game each: level, so both outcomes show up.
    const sides = new Set(Array.from({ length: 30 }, (_, s) => nightSide(rounds, "a", "b", seededRng(s))));
    expect(sides).toEqual(new Set(["a", "b"]));
  });

  it("byes have no side", () => {
    expect(corpGames([round(match("a", null))])).toEqual({});
  });
});

describe("night points: 1 for turning up, 1 per win, +3 for winning the night", () => {
  it("scores a Swiss-only night (a bye counts as a win)", () => {
    // 3 players, 1 Swiss round... build by hand: a beats b, c has the bye.
    const ev = night(3, {
      entrants: ["a", "b", "c"],
      status: "done",
      format: "single",
      swissRounds: 2,
      cutSize: 0,
      rounds: [round(match("a", "b", "A"), match("c", null)), round(match("a", "c", "A"), match("b", null))],
    });
    const wins = nightWins(ev, byId);
    expect(wins.get("a")).toBe(2);
    expect(wins.get("b")).toBe(1);
    expect(wins.get("c")).toBe(1);
    const res = eventResults(ev, byId);
    expect(res.get("a")).toMatchObject({ label: "Champion", points: 1 + 2 + NIGHT.points.champion });
    expect(res.get("b")!.points).toBe(1 + 1);
    expect(res.get("c")!.points).toBe(1 + 1);
  });

  it("counts knockout wins and the champion bonus", () => {
    const rng = seededRng(9);
    let ev = startSwiss(night(3), byId, rng); // 3 players: 3 Swiss rounds, then a final
    for (let r = 0; r < 3; r++) {
      ev.rounds[r]!.matches.forEach((m, mi) => {
        if (m.b !== null)
          ev = setResult(ev, { phase: "swiss", round: r, match: mi, game: 1, result: "A" }, byId, rng);
      });
      if (r < 2) ev = pairNextRound(ev, byId, rng);
    }
    ev = startCut(ev, byId, rng);
    const final = ev.cut[0]!.matches[0]!;
    ev = setResult(ev, { phase: "cut", round: 0, match: 0, game: 1, result: "B" }, byId, rng);
    const winner = final.b!;
    const res = eventResults(ev, byId);
    const swissWins = nightWins({ ...ev, cut: [] }, byId).get(winner)!;
    expect(res.get(winner)).toMatchObject({
      label: "Champion",
      points: 1 + swissWins + 1 + NIGHT.points.champion,
    });
  });

  it("original-format events are untouched", () => {
    const ev = newEvent({
      id: "o",
      status: "done",
      entrants: ["a", "b"],
      cutSize: 0,
      swissRounds: 1,
      rounds: [round(match("a", "b", "A"))],
    });
    expect(eventResults(ev, byId).get("a")!.points).toBe(10);
  });
});

describe("season board with wins as the third key", () => {
  const done = (id: string, rounds: ReturnType<typeof round>[]): EventState =>
    newEvent({
      id,
      ruleset: 2,
      status: "done",
      entrants: ["a", "b", "c"],
      swissRounds: rounds.length,
      cutSize: 0,
      rounds,
    });

  it("ranks by points, then nights won, then wins, then name; equal on all three shares a rank", () => {
    // Night 1: a wins. Night 2: b wins. Equal points and titles; wins decide.
    const n1 = done("n1", [
      round(match("a", "b", "A"), match("c", null)),
      round(match("a", "c", "A"), match("b", null)),
    ]);
    const n2 = done("n2", [
      round(match("b", "a", "A"), match("c", null)),
      round(match("b", "c", "A"), match("a", null)),
    ]);
    const board = leaderboard([n1, n2], byId, { byWins: true });
    expect(board.map((r) => [r.id, r.total, r.titles, r.wins, r.rank])).toEqual([
      ["a", 8, 1, 3, 1],
      ["b", 8, 1, 3, 1],
      ["c", 4, 0, 2, 3],
    ]);
  });

  it("without byWins the original ordering and ranks are kept", () => {
    const n1 = done("n1", [
      round(match("a", "b", "A"), match("c", null)),
      round(match("a", "c", "A"), match("b", null)),
    ]);
    expect(leaderboard([n1], byId)[0]).toMatchObject({ id: "a", rank: 1 });
  });
});
