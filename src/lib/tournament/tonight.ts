import { runnerNameKey } from "../validation";
import type { PrismaClient } from "@/generated/prisma/client";
import { earnedAtEvent } from "./badges";
import { getSeasonProgress } from "./night";
import { type EventView, getEventView } from "./queries";

export interface CheckInChip {
  /** Name to tick (an account's runner name, or a guest's name). */
  name: string;
  userId: string | null;
  /** Entrant id when ticked in. */
  entrantId: string | null;
  /** Signed up online ("I'm in"). */
  signedUp: boolean;
}

/** Everyone the organizer can tick: every active player, plus guests added at earlier nights. */
export async function getCheckInChips(db: PrismaClient, eventId: string): Promise<CheckInChip[]> {
  const [users, entrants, signups, guestRows] = await Promise.all([
    db.user.findMany({
      where: { disabledAt: null },
      select: { id: true, runnerName: true },
      orderBy: { runnerNameLower: "asc" },
    }),
    db.entrant.findMany({ where: { eventId }, select: { id: true, userId: true, guestName: true } }),
    db.signup.findMany({ where: { eventId }, select: { userId: true } }),
    db.entrant.findMany({
      where: { userId: null, guestName: { not: null } },
      select: { guestName: true },
      distinct: ["guestName"],
      orderBy: { guestName: "asc" },
      take: 200,
    }),
  ]);
  const signed = new Set(signups.map((s) => s.userId));
  const byUser = new Map(entrants.filter((e) => e.userId).map((e) => [e.userId!, e.id]));
  const accountKeys = new Set(users.map((u) => runnerNameKey(u.runnerName)));
  const chips: CheckInChip[] = users.map((u) => ({
    name: u.runnerName,
    userId: u.id,
    entrantId: byUser.get(u.id) ?? null,
    signedUp: signed.has(u.id),
  }));
  const seen = new Set<string>();
  for (const g of guestRows) {
    const name = g.guestName!;
    const key = runnerNameKey(name);
    if (accountKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    const here = entrants.find((e) => !e.userId && e.guestName && runnerNameKey(e.guestName) === key);
    chips.push({ name, userId: null, entrantId: here?.id ?? null, signedUp: false });
  }
  return chips;
}

export interface FinishedNight {
  view: EventView;
  /** Per player: badges and trophies earned that night. */
  earned: Map<string, { icon: string; label: string; key: string }[]>;
}

/** The most recent finished night of the running season (or, with none, of any season). */
export async function getLastFinished(db: PrismaClient, seasonId: string | null) {
  const event = await db.event.findFirst({
    where: { status: "DONE", ...(seasonId ? { seasonId } : {}) },
    orderBy: [{ date: "desc" }, { index: "desc" }],
    select: { id: true },
  });
  if (!event) return null;
  const view = await getEventView(db, event.id);
  if (!view) return null;
  const earned = new Map<string, { icon: string; label: string; key: string }[]>();
  for (const e of await earnedAtEvent(db, event.id)) earned.set(e.name, e.items);
  return { view, earned };
}

/** Everything the Tonight tab needs for one request. */
export async function getTonight(db: PrismaClient) {
  const progress = await getSeasonProgress(db);
  const openId = progress?.open?.id ?? null;
  const open = openId ? await getEventView(db, openId) : null;
  const last = await getLastFinished(db, progress?.season.id ?? null);
  const chips = open?.meta.status === "SIGNUP" ? await getCheckInChips(db, open.meta.id) : [];
  // Players who can be linked to profiles (accounts only).
  const profileOf = new Map<string, string>();
  for (const view of [open, last?.view]) {
    if (!view) continue;
    for (const e of view.entrants) if (e.userId) profileOf.set(e.id, e.name);
  }
  return { progress, open, last, chips, profileOf };
}
