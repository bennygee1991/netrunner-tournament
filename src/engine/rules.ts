import type { Format } from "./types";

/**
 * Rule constants. The in-app Rules page renders from these so it cannot drift from the engine.
 * Source: reference/prototype.html, docs/SPEC.md section 4, NSG Organized Play Policies v1.6.2.
 */
export const GAME_POINTS = { win: 3, tie: 1, loss: 0 } as const;

/** A bye scores as winning every game in the round. */
export function byePoints(format: Format): number {
  return format === "double" ? 2 * GAME_POINTS.win : GAME_POINTS.win;
}

export const CUT_SIZES = [0, 4, 8] as const;
export const DEFAULT_CUT_SIZE = 4;
export const SWISS_ROUNDS_MIN = 1;
export const SWISS_ROUNDS_MAX = 9;

/** Pairing search budget (nodes) per fallback pass. */
export const PAIRING_NODE_BUDGET = 20000;

export const DEFAULT_ROUNDS = {
  single: { threshold: 16, below: 5, atOrAbove: 6 },
  double: { threshold: 12, below: 3, atOrAbove: 4 },
} as const;

/** Recommended Swiss rounds for `players`, capped at players - 1 (minimum 1). */
export function defaultSwissRounds(format: Format, players: number): number {
  const d = DEFAULT_ROUNDS[format];
  const rec = players < d.threshold ? d.below : d.atOrAbove;
  return Math.max(1, Math.min(rec, players - 1));
}

/** League points per event placing. */
export const EVENT_POINTS = {
  champion: 10,
  finalist: 7,
  top4: 5,
  top8: 3,
  played: 1,
} as const;

/** Swiss-only events: points by final Swiss rank, using the same table. */
export function pointsForSwissRank(rank: number): number {
  if (rank === 1) return EVENT_POINTS.champion;
  if (rank === 2) return EVENT_POINTS.finalist;
  if (rank <= 4) return EVENT_POINTS.top4;
  if (rank <= 8) return EVENT_POINTS.top8;
  return EVENT_POINTS.played;
}

export const SEASON = { events: 4, daysBetweenEvents: 14, eventsPerMonth: 2 } as const;

/**
 * League season format (owner decision 2026-10-04): events 1-3 are Swiss only (no cut); the last
 * event is the season finale: Swiss, then a top 4 cut seeded from its own Swiss standings, played
 * as series matches (higher seed picks sides, sides swap, coin flip for a deciding game 3), worth
 * double league points. All of this is editable per event before it starts.
 */
/**
 * Round clock limits in minutes (league house rule, owner decision 2026-10-04): Swiss rounds 45
 * single-sided and 65 double-sided; a series cut match gets 65 for games 1-2 and 45 for a deciding
 * game 3; a single-game cut match 45.
 */
export const ROUND_MINUTES = { single: 45, double: 65, cutMatch: 65, cutDecider: 45, cutSingle: 45 } as const;

export const LEAGUE_EVENT = { swissRounds: 3, cutSize: 0 } as const;
export const FINALE = { pointsMultiplier: 2, swissRounds: 3, cutSize: 4, cutFormat: "series" } as const;

/**
 * The simplified league night (owner decision, SPEC §14): the format is fixed, so the site works
 * everything out from the number of players when the night starts.
 */
export const NIGHT = {
  /** Nights in a season. */
  nights: 4,
  /** Minutes on the round clock, Swiss and knockout alike. */
  roundMinutes: 40,
  /** Season points: for turning up, per win (a bye counts), and for winning the night. */
  points: { turnUp: 1, win: 1, champion: 3 },
  /** Players needed for a top 4 knockout; below this a final between the top 2 (3+ players). */
  topFourFrom: 8,
} as const;

/** Swiss rounds for a night of `n` players: ceil(log2 n) + 1, at most n - 1 (n even) or n (n odd), at least 1. */
export function swissRoundsFor(n: number): number {
  if (n < 2) return 1;
  const cap = n % 2 === 0 ? n - 1 : n;
  return Math.max(1, Math.min(Math.ceil(Math.log2(n)) + 1, cap));
}

/** Knockout size for `n` players: 8+ top 4, 3-7 a final between the top 2, 2 or fewer Swiss only. */
export function knockoutSizeFor(n: number): 0 | 2 | 4 {
  if (n >= NIGHT.topFourFrom) return 4;
  return n >= 3 ? 2 : 0;
}
