import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NIGHT, seededRng } from "@/engine";
import type { PrismaClient } from "@/generated/prisma/client";
import { hasTestDb, resetDb, testDb } from "../../../tests/test-db";
import { loadBadges } from "./badges";
import { getLiveBoards } from "./leaderboards";
import { cancelNight, getSeasonProgress, openNight } from "./night";
import {
  opAddRound,
  opPairNext,
  opReopenNight,
  opSetResult,
  opStartCut,
  opStartSwiss,
  opUndoRound,
} from "./ops";
import { addPlayerByName, playerSignUp, playerWithdraw, removeEntrant } from "./registration";
import { endSeason } from "./resets";
import { createSeason } from "./season";
import { loadEvent } from "./state";

describe.skipIf(!hasTestDb)("simplified league nights (database)", () => {
  let db: PrismaClient;
  let admin: { id: string; runnerName: string };
  const rng = seededRng(21);
  const mk = async (name: string) =>
    db.user.create({ data: { runnerName: name, runnerNameLower: name.toLowerCase(), passwordHash: "x" } });

  beforeAll(() => {
    db = testDb();
  });
  beforeEach(async () => {
    await resetDb(db);
    const a = await db.user.create({
      data: { runnerName: "Org", runnerNameLower: "org", passwordHash: "x", role: "ADMIN" },
    });
    admin = { id: a.id, runnerName: "Org" };
  });
  afterAll(() => db.$disconnect());

  const open = async (date = "2026-12-05") => {
    const r = await openNight(db, admin, { date });
    if (!r.ok) throw new Error(JSON.stringify(r));
    return r;
  };

  /** Plays a whole night; the first-listed player of every match wins (game 1 = A). */
  async function playNight(eventId: string) {
    for (;;) {
      const l = await loadEvent(db, eventId);
      const s = l.state;
      if (s.status === "done") return l;
      const phase = s.status === "cut" ? "cut" : "swiss";
      const rounds = phase === "cut" ? s.cut : s.rounds;
      const ri = rounds.length - 1;
      for (const [mi, m] of rounds[ri]!.matches.entries()) {
        if (m.b === null || m.g1 !== null) continue;
        await opSetResult(db, admin, eventId, { phase, round: ri, match: mi, game: 1, result: "A" }, rng);
      }
      const after = (await loadEvent(db, eventId)).state;
      if (after.status === "done") continue;
      if (after.status === "swiss" && after.rounds.length < (after.swissRounds ?? 0))
        await opPairNext(db, admin, eventId, rng);
      else if (after.status === "swiss") {
        if (after.cutSize > 0) await opStartCut(db, admin, eventId, rng);
        else await db.$executeRaw`select 1`; // Swiss-only: finished by the caller
        if (after.cutSize === 0) return loadEvent(db, eventId);
      }
    }
  }

  it("opens one night at a time, creating Season N on the way", async () => {
    const r = await open();
    expect(r.night).toBe(1);
    const season = await db.season.findUniqueOrThrow({ where: { id: r.seasonId } });
    expect(season.name).toBe("Season 1");
    const ev = await db.event.findUniqueOrThrow({ where: { id: r.eventId } });
    expect(ev).toMatchObject({
      name: "Night 1",
      ruleset: 2,
      matchFormat: "SINGLE",
      cutFormat: "SINGLE",
      finale: false,
      status: "SIGNUP",
    });
    expect(await openNight(db, admin, { date: "2026-12-06" })).toMatchObject({
      ok: false,
      error: "Night 1 is already open.",
    });
    expect(await openNight(db, admin, { date: "nope" })).toMatchObject({ ok: false });
    expect(await db.auditLog.count({ where: { action: "night.open" } })).toBe(1);
  });

  it("clears empty events from the old season wizard, but never one that has data", async () => {
    const s = await createSeason(db, admin, { name: "Old", firstDate: "2026-12-05" });
    if (!s.ok) throw new Error();
    // Event 2 has a player: nothing may be deleted, and the organizer is told which event.
    const e2 = await db.event.findFirstOrThrow({ where: { seasonId: s.seasonId, index: 2 } });
    await addPlayerByName(db, admin, e2.id, "Walkin");
    const blocked = await openNight(db, admin, {});
    expect(blocked).toMatchObject({ ok: false });
    expect((blocked as { error: string }).error).toContain("Event 2");
    expect(await db.event.count({ where: { seasonId: s.seasonId } })).toBe(4);
    // Remove that player: all four are empty and get cleared, then the night opens.
    const entrant = await db.entrant.findFirstOrThrow({ where: { eventId: e2.id } });
    await removeEntrant(db, admin, e2.id, entrant.id);
    const r = await open();
    expect(r.seasonId).toBe(s.seasonId);
    expect(await db.event.count({ where: { seasonId: s.seasonId } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "season.clear_unused_events" } })).toBe(1);
  });

  it("'I'm in' ticks a player in on the check-in screen; dropping out unticks them", async () => {
    const r = await open();
    const ann = await mk("Ann");
    expect(await playerSignUp(db, ann.id, r.eventId)).toMatchObject({ ok: true });
    expect(await db.entrant.count({ where: { eventId: r.eventId, userId: ann.id } })).toBe(1);
    expect(await playerWithdraw(db, ann.id, r.eventId)).toMatchObject({ ok: true });
    expect(await db.entrant.count({ where: { eventId: r.eventId } })).toBe(0);
    expect(await db.signup.count({ where: { eventId: r.eventId } })).toBe(0);
  });

  it("cancelling a night that has not started deletes it; a started night cannot be cancelled", async () => {
    const r = await open();
    expect(await cancelNight(db, admin, r.eventId)).toMatchObject({ ok: true });
    expect(await db.event.count()).toBe(0);
    expect(await db.auditLog.count({ where: { action: "night.cancel" } })).toBe(1);

    const r2 = await open();
    for (const n of ["Alpha", "Bravo"]) await addPlayerByName(db, admin, r2.eventId, n);
    await opStartSwiss(db, admin, r2.eventId, rng);
    expect(await cancelNight(db, admin, r2.eventId)).toMatchObject({ ok: false });
  });

  it("runs a night: fixed format, the clock starts by itself, points are 1 + wins + 3, undo and +1 round work", async () => {
    const r = await open();
    const names = ["Ann", "Ben", "Cat", "Dan"];
    for (const n of names) await mk(n);
    for (const n of names) await addPlayerByName(db, admin, r.eventId, n);
    await opStartSwiss(db, admin, r.eventId, rng);
    const ev = await db.event.findUniqueOrThrow({ where: { id: r.eventId } });
    expect(ev).toMatchObject({ swissRounds: 3, cutSize: 2, matchFormat: "SINGLE" });
    const clock = ev.clockJson as { round: string; main: { startedAt: string } };
    expect(clock.round).toBe("swiss:0");
    expect(clock.main.startedAt).toBeTruthy();

    // Undo round 1 goes back to check-in; start again.
    expect(await opUndoRound(db, admin, r.eventId, "swiss")).toMatchObject({ ok: true });
    expect((await db.event.findUniqueOrThrow({ where: { id: r.eventId } })).status).toBe("SIGNUP");
    await opStartSwiss(db, admin, r.eventId, rng);

    const l = await playNight(r.eventId);
    expect(l.state.status).toBe("done");
    const recs = await db.eventRecord.findMany({ where: { eventKey: r.eventId }, orderBy: { rank: "asc" } });
    expect(recs).toHaveLength(4);
    const champ = recs[0]!;
    expect(champ).toMatchObject({ placing: "Champion", champion: true, eventIndex: 1 });
    // A 4-player night ends in a final: points are 1 + Swiss wins, +1 for winning the final, +3 for the night.
    for (const x of recs) {
      const finalWin = x.champion ? 1 : 0;
      expect(x.points).toBe(1 + x.wins + finalWin + (x.champion ? 3 : 0));
    }
    expect(await db.trophy.count({ where: { eventId: r.eventId, kind: "event-champion" } })).toBe(1);

    const progress = await getSeasonProgress(db);
    expect(progress).toMatchObject({ done: 1, open: null, complete: false, nextNight: 2 });
    expect(progress!.dots).toEqual(["done", "todo", "todo", "todo"]);
  });

  it("+1 round extends a Swiss-only night", async () => {
    const r = await open();
    for (const n of ["Pone", "Ptwo"]) await addPlayerByName(db, admin, r.eventId, n);
    await opStartSwiss(db, admin, r.eventId, rng);
    expect(await opAddRound(db, admin, r.eventId)).toMatchObject({ ok: false });
    await opSetResult(
      db,
      admin,
      r.eventId,
      { phase: "swiss", round: 0, match: 0, game: 1, result: "A" },
      rng,
    );
    expect(await opAddRound(db, admin, r.eventId)).toMatchObject({ ok: true });
    expect(await opPairNext(db, admin, r.eventId, rng)).toMatchObject({ ok: true });
    const ev = await db.event.findUniqueOrThrow({ where: { id: r.eventId } });
    expect(ev.swissRounds).toBe(2);
    expect((ev.clockJson as { round: string }).round).toBe("swiss:1");
  });

  it("season: 4 nights complete it, the board ranks it, ending starts the next season and fills the Hall of Fame", async () => {
    const names = ["Ann", "Ben"];
    for (const n of names) await mk(n);
    for (let night = 1; night <= NIGHT.nights; night++) {
      const r = await open(`2026-12-0${night}`);
      expect(r.night).toBe(night);
      for (const n of names) await addPlayerByName(db, admin, r.eventId, n);
      await opStartSwiss(db, admin, r.eventId, rng);
      await opSetResult(
        db,
        admin,
        r.eventId,
        { phase: "swiss", round: 0, match: 0, game: 1, result: "A" },
        rng,
      );
      const { opFinish } = await import("./ops");
      expect(await opFinish(db, admin, r.eventId)).toMatchObject({ ok: true });
    }
    const progress = await getSeasonProgress(db);
    expect(progress).toMatchObject({ done: 4, complete: true, nextNight: null });
    expect(await openNight(db, admin, {})).toMatchObject({ ok: false });

    const live = await getLiveBoards(db);
    expect(live!.boards.season.rows).toHaveLength(2);
    expect(live!.boards.season.rows[0]).toMatchObject({ rank: 1 });

    expect(await endSeason(db, admin, progress!.season.id)).toMatchObject({ ok: true });
    expect(await db.season.count({ where: { status: "ARCHIVED" } })).toBe(1);
    const next = await db.season.findFirstOrThrow({ where: { status: "ACTIVE" } });
    expect(next.name).toBe("Season 2");
    expect(await db.trophy.count({ where: { kind: "season-champion" } })).toBeGreaterThanOrEqual(1);
    expect(await db.leaderboardSnapshot.count({ where: { boardKey: "season" } })).toBe(1);
    expect(await db.leaderboardSnapshot.count({ where: { boardKey: { startsWith: "month" } } })).toBe(0);
    expect(await db.auditLog.count({ where: { action: "season.end" } })).toBe(1);
    // Earned badges and records survive the season ending.
    expect(await db.eventRecord.count()).toBe(8);
    const badges = await loadBadges(db);
    expect([...badges.byUser.values()].flat().some((b) => b.key === "first-event")).toBe(true);
  });

  it("only the most recent night can be reopened", async () => {
    const names = ["Ann", "Ben"];
    const ids: string[] = [];
    for (let night = 1; night <= 2; night++) {
      const r = await open(`2026-12-0${night}`);
      ids.push(r.eventId);
      for (const n of names) await addPlayerByName(db, admin, r.eventId, n);
      await opStartSwiss(db, admin, r.eventId, rng);
      await opSetResult(
        db,
        admin,
        r.eventId,
        { phase: "swiss", round: 0, match: 0, game: 1, result: "A" },
        rng,
      );
      const { opFinish } = await import("./ops");
      await opFinish(db, admin, r.eventId);
    }
    expect(await opReopenNight(db, admin, ids[0])).toMatchObject({
      ok: false,
      error: "Only the most recent night can be reopened.",
    });
    expect(await opReopenNight(db, admin, ids[1])).toMatchObject({ ok: true });
    expect(await db.eventRecord.count({ where: { eventKey: ids[1] } })).toBe(0);
  });

  it("Giant killer goes to the player who beats the season leader", async () => {
    const [ann, ben, cat] = [await mk("Ann"), await mk("Ben"), await mk("Cat")];
    // Night 1: Ann leads (beats Ben, Cat has the bye).
    let r = await open("2026-12-01");
    for (const n of ["Ann", "Ben"]) await addPlayerByName(db, admin, r.eventId, n);
    await opStartSwiss(db, admin, r.eventId, rng);
    const first = (await loadEvent(db, r.eventId)).state.rounds[0]!.matches[0]!;
    const annIsA = (await loadEvent(db, r.eventId)).nameOf(first.a) === "Ann";
    await opSetResult(
      db,
      admin,
      r.eventId,
      { phase: "swiss", round: 0, match: 0, game: 1, result: annIsA ? "A" : "B" },
      rng,
    );
    const { opFinish } = await import("./ops");
    await opFinish(db, admin, r.eventId);
    // Night 2: Ben beats Ann, the leader.
    r = await open("2026-12-02");
    for (const n of ["Ann", "Ben"]) await addPlayerByName(db, admin, r.eventId, n);
    await opStartSwiss(db, admin, r.eventId, rng);
    const m = (await loadEvent(db, r.eventId)).state.rounds[0]!.matches[0]!;
    const l2 = await loadEvent(db, r.eventId);
    const benIsA = l2.nameOf(m.a) === "Ben";
    await opSetResult(
      db,
      admin,
      r.eventId,
      { phase: "swiss", round: 0, match: 0, game: 1, result: benIsA ? "A" : "B" },
      rng,
    );
    await opFinish(db, admin, r.eventId);
    expect(
      await db.eventRecord.findFirstOrThrow({ where: { eventKey: r.eventId, userId: ben.id } }),
    ).toMatchObject({ beatLeader: true });
    expect(
      await db.eventRecord.findFirstOrThrow({ where: { eventKey: r.eventId, userId: ann.id } }),
    ).toMatchObject({ beatLeader: false });
    void cat;
    const badges = await loadBadges(db);
    expect(badges.byUser.get(ben.id)!.map((b) => b.key)).toContain("giant-killer");
    expect(badges.byUser.get(ann.id)!.map((b) => b.key)).not.toContain("giant-killer");
  });
});
