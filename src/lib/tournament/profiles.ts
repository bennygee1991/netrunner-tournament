import { BADGES, type BadgeDef } from "@/engine";
import type { PrismaClient } from "@/generated/prisma/client";
import { runnerNameKey } from "../validation";
import { STORED_TROPHIES, loadBadges, rarity } from "./badges";
import { seasonBoards } from "./boards";

export interface ProfileTrophy {
  kind: string;
  label: string;
  icon: string;
  detail: string;
}

export interface ProfileBadge extends BadgeDef {
  /** Event where it was earned, when tied to one. */
  earnedAt: string | null;
  held: number;
  of: number;
  /** Nights it was earned, for repeatable badges (1 otherwise); 0 while locked. */
  times: number;
  earned: boolean;
}

/** "Champion", "Finalist", "Top 4", then "5th" and so on. */
export function finishLabel(rank: number, placing: string): string {
  if (placing === "Champion" || placing === "Finalist" || placing === "Top 4") return placing;
  const n = rank;
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** "S2" for "Season 2"; any other season name is used as it is. */
export function seasonShort(name: string): string {
  const m = /^Season (\d+)$/.exec(name);
  return m ? `S${m[1]}` : name;
}

/** Public profile: trophies, milestones, all-time stats, current season standing and history. */
export async function getProfile(db: PrismaClient, runnerName: string) {
  if (runnerName.length > 64) return null;
  const user = await db.user.findUnique({
    where: { runnerNameLower: runnerNameKey(runnerName) },
    select: {
      id: true,
      runnerName: true,
      bio: true,
      avatar: true,
      role: true,
      createdAt: true,
      disabledAt: true,
      featuredBadges: true,
    },
  });
  if (!user || user.disabledAt) return null;

  const [records, trophies, season, summary] = await Promise.all([
    db.eventRecord.findMany({
      where: { userId: user.id },
      orderBy: [{ eventDate: "desc" }, { createdAt: "desc" }],
    }),
    db.trophy.findMany({ where: { userId: user.id }, orderBy: { awardedAt: "desc" } }),
    db.season.findFirst({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    loadBadges(db),
  ]);

  // Games played, byes excluded. Records written before Corp/Runner losses were kept (statsVersion
  // below 3) fall back to their Swiss record.
  const full = records.filter((r) => r.statsVersion >= 3);
  const game = (r: (typeof records)[number]) =>
    r.statsVersion >= 3
      ? {
          w: r.corpWins + r.runnerWins,
          l: r.corpLosses + r.runnerLosses,
          t: r.draws + r.cutDraws,
        }
      : { w: r.wins, l: r.losses, t: r.draws };
  const record = records.reduce(
    (t, r) => {
      const g = game(r);
      return { w: t.w + g.w, l: t.l + g.l, t: t.t + g.t };
    },
    { w: 0, l: 0, t: 0 },
  );
  const best = records.reduce<(typeof records)[number] | null>(
    (b, r) => (b === null || r.rank < b.rank ? r : b),
    null,
  );
  const stats = {
    events: records.length,
    titles: records.filter((r) => r.champion).length,
    leaguePoints: records.reduce((t, r) => t + r.points, 0),
    wins: records.reduce((t, r) => t + r.wins, 0),
    draws: records.reduce((t, r) => t + r.draws, 0),
    losses: records.reduce((t, r) => t + r.losses, 0),
    undefeatedRuns: records.filter((r) => r.undefeated).length,
    record,
    asCorp: { w: full.reduce((t, r) => t + r.corpWins, 0), l: full.reduce((t, r) => t + r.corpLosses, 0) },
    asRunner: {
      w: full.reduce((t, r) => t + r.runnerWins, 0),
      l: full.reduce((t, r) => t + r.runnerLosses, 0),
    },
    bestFinish: best ? finishLabel(best.rank, best.placing) : null,
  };

  const eventName = new Map(records.map((r) => [r.eventKey, `${r.eventName} · ${r.seasonName}`]));
  const earned = summary.byUser.get(user.id) ?? [];
  const earnedKeys = new Set(earned.map((b) => b.key));
  const times = summary.timesByUser.get(user.id);
  const toBadge = (b: BadgeDef): ProfileBadge => {
    const e = earned.find((x) => x.key === b.key);
    return {
      ...b,
      earnedAt: e?.eventKey ? (eventName.get(e.eventKey) ?? null) : null,
      ...rarity(summary, b.key),
      earned: !!e,
      times: e ? (times?.get(b.key) ?? 1) : 0,
    };
  };

  const cabinet: ProfileTrophy[] = trophies.map((t) => ({
    kind: t.kind,
    label: STORED_TROPHIES[t.kind]?.label ?? t.kind,
    icon: STORED_TROPHIES[t.kind]?.icon ?? "🏅",
    detail: t.eventName ? `${t.eventName} · ${t.seasonName}` : t.seasonName,
  }));
  cabinet.sort((a, b) => (STORED_TROPHIES[a.kind]?.order ?? 9) - (STORED_TROPHIES[b.kind]?.order ?? 9));
  for (const b of BADGES.filter((x) => x.group === "trophy" && earnedKeys.has(x.key))) {
    const pb = toBadge(b);
    cabinet.push({ kind: b.key, label: b.label, icon: b.icon, detail: pb.earnedAt ?? b.description });
  }
  const badges = BADGES.filter((b) => b.group !== "trophy" && earnedKeys.has(b.key)).map(toBadge);
  const locked = BADGES.filter((b) => !earnedKeys.has(b.key)).map(toBadge);
  // The grid: every badge a player can still earn, plus any retired badge they hold.
  const grid = BADGES.filter((b) => b.group !== "archive" || earnedKeys.has(b.key)).map(toBadge);
  const held = new Set([...earnedKeys, ...trophies.map((t) => t.kind)]);
  const featured = user.featuredBadges.filter((k) => held.has(k));

  let standing: { seasonName: string; rank: number; total: number; of: number } | null = null;
  if (season) {
    const { boards } = await seasonBoards(db, season.id);
    const row = boards.season.find((r) => r.id === `u:${user.id}`);
    if (row)
      standing = { seasonName: season.name, rank: row.rank, total: row.total, of: boards.season.length };
  }

  const recent = records.slice(0, 6).map((r) => ({
    id: r.id,
    eventId: r.eventId,
    label: `${seasonShort(r.seasonName)} · ${r.eventIndex > 0 ? `Night ${r.eventIndex}` : r.eventName}`,
    finish: finishLabel(r.rank, r.placing),
    record: (() => {
      const g = game(r);
      return `${g.w}-${g.l}${g.t ? `-${g.t}` : ""}`;
    })(),
    points: r.points,
    oneOff: r.oneOff,
  }));
  return { user, stats, cabinet, badges, locked, grid, featured, standing, records, recent };
}
