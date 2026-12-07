"use server";

import { revalidatePath } from "next/cache";
import { adminActor } from "@/lib/auth/admin-action";
import { assertSameOrigin, requireUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { type FormState, str } from "@/lib/forms/state";
import { opClock } from "@/lib/tournament/clock-ops";
import { cancelNight, openNight } from "@/lib/tournament/night";
import {
  opAddRound,
  opDrop,
  opFinish,
  opPairNext,
  opReopenNight,
  opSetResult,
  opStartCut,
  opStartSwiss,
  opUndoRound,
  opUndrop,
} from "@/lib/tournament/ops";
import { addPlayerByName, playerSignUp, playerWithdraw, removeEntrant } from "@/lib/tournament/registration";
import { endSeason } from "@/lib/tournament/resets";
import { cryptoRng } from "@/lib/tournament/rng";

/** Everything on Tonight, the Board and profiles may have changed. */
function refresh() {
  revalidatePath("/", "layout");
}

type Res =
  { ok: true; message?: string } | { ok: false; error?: string; fieldErrors?: FormState["fieldErrors"] };

function done(res: Res, okMessage?: string): FormState {
  if (!res.ok) return { error: res.error, fieldErrors: res.fieldErrors };
  refresh();
  return { message: ("message" in res && res.message) || okMessage };
}

// ------------------------------------------------------------------ players

/** "I'm in" / "You're in ✓": one tap signs up, the next drops out. */
export async function toggleInAction(_p: FormState, form: FormData): Promise<FormState> {
  await assertSameOrigin();
  const user = await requireUser();
  const eventId = str(form, "eventId");
  const res =
    str(form, "in") === "1"
      ? await playerWithdraw(db, user.id, eventId)
      : await playerSignUp(db, user.id, eventId);
  return done(res);
}

// ------------------------------------------------------------------ organizer: check-in

export async function openNightAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const res = await openNight(db, actor, {
    date: str(form, "date"),
    startTime: str(form, "startTime"),
    venue: str(form, "venue"),
  });
  return done(res);
}

/** Taps a name chip: ticks a player in, or unticks them again. */
export async function tickAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const eventId = str(form, "eventId");
  const entrantId = str(form, "entrantId");
  const res = entrantId
    ? await removeEntrant(db, actor, eventId, entrantId)
    : await addPlayerByName(db, actor, eventId, str(form, "name"));
  return done(res);
}

/** The "New player name" box: a walk-in guest (or an account of that name). */
export async function addPlayerAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await addPlayerByName(db, actor, str(form, "eventId"), str(form, "name")));
}

export async function startNightAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opStartSwiss(db, actor, str(form, "eventId"), cryptoRng, str(form, "version")));
}

export async function cancelNightAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await cancelNight(db, actor, str(form, "eventId")));
}

// ------------------------------------------------------------------ organizer: running the night

/** Tap the winner's name (or "tie"); tapping the same one again clears it. One tap saves. */
export async function winnerAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const res = await opSetResult(
    db,
    actor,
    str(form, "eventId"),
    {
      phase: str(form, "phase"),
      round: str(form, "round"),
      match: str(form, "match"),
      game: "1",
      result: str(form, "result"),
      a: str(form, "a"),
      b: str(form, "b"),
    },
    cryptoRng,
  );
  return done(res);
}

export async function pairNextAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opPairNext(db, actor, str(form, "eventId"), cryptoRng, str(form, "version")));
}

export async function startKnockoutAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opStartCut(db, actor, str(form, "eventId"), cryptoRng, str(form, "version")));
}

export async function finishNightAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opFinish(db, actor, str(form, "eventId"), str(form, "version")));
}

export async function addRoundAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opAddRound(db, actor, str(form, "eventId"), str(form, "version")), "Extra round added.");
}

export async function undoRoundAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const res = await opUndoRound(db, actor, str(form, "eventId"), str(form, "phase"), str(form, "version"));
  return done(res, "Round undone.");
}

export async function dropAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const eventId = str(form, "eventId");
  const entrantId = str(form, "entrantId");
  const res =
    str(form, "undo") === "1"
      ? await opUndrop(db, actor, eventId, entrantId)
      : await opDrop(db, actor, eventId, entrantId);
  return done(res);
}

export async function clockAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const res = await opClock(db, actor, str(form, "eventId"), { target: "round", op: str(form, "op") });
  if (!res.ok) return { error: res.error };
  refresh();
  return {};
}

export async function reopenNightAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await opReopenNight(db, actor, str(form, "eventId")), "Night reopened.");
}

/** "Start Season N+1" / "End season now": the second tap is on the button. */
export async function endSeasonAction(_p: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  return done(await endSeason(db, actor, str(form, "seasonId")));
}
