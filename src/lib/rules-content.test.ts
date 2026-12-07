import { describe, expect, it } from "vitest";
import { BADGES, GAME_POINTS, NIGHT, swissRoundsFor } from "@/engine";
import { rulesContent } from "./rules-content";

const sections = rulesContent();
const text = sections
  .flatMap((s) => [s.title, ...s.blocks.flatMap((b) => [b.heading ?? "", ...b.items])])
  .join("\n");

describe("Rules page stays in sync with the engine", () => {
  it("has the four cards, in order", () => {
    expect(sections.map((s) => s.id)).toEqual(["night", "scoring", "season", "badges"]);
  });

  it("states game points and the bye rule from the engine", () => {
    expect(text).toContain(`win ${GAME_POINTS.win} · tie ${GAME_POINTS.tie} · loss ${GAME_POINTS.loss}`);
    expect(text).toContain("a bye counts as a win");
  });

  it("states the 40-minute clock from the engine", () => {
    expect(text).toContain(`${NIGHT.roundMinutes}-minute rounds`);
    expect(NIGHT.roundMinutes).toBe(40);
  });

  it("states the season and night scoring from the engine", () => {
    expect(text).toContain(`A season is ${NIGHT.nights} nights`);
    expect(text).toContain(`${NIGHT.points.turnUp} point for turning up, ${NIGHT.points.win} per win`);
    expect(text).toContain(`+${NIGHT.points.champion} for winning the night`);
    expect(text).toContain("points, then nights won, then total wins");
  });

  it("lists the Swiss round formula's results", () => {
    for (const n of [2, 3, 4, 6, 8, 10]) expect(text).toContain(`${n} players: ${swissRoundsFor(n)}`);
  });

  it("explains the knockout and its sides", () => {
    for (const phrase of [
      "top 4 play semi-finals and then a final",
      "a final between the top 2",
      "whoever has played more Corp tonight plays Runner",
      "the higher seed goes through",
      "never play the same person twice",
    ])
      expect(text).toContain(phrase);
  });

  it("lists every badge straight from BADGES", () => {
    for (const b of BADGES) expect(text).toContain(`${b.label}: ${b.description}`);
    for (const key of ["Giant killer", "Hat-trick", "Both sides", "First blood"]) expect(text).toContain(key);
  });
});
