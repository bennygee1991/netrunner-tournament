import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { NightClock, NightClockControls } from "@/components/night/night-clock";
import { MatchRow } from "@/components/night/match-row";
import { MyNightMatch } from "@/components/night/my-night-match";
import { NightStandings } from "@/components/night/night-standings";
import { Card, CardTitle, Field, buttonStyles } from "@/components/ui";
import {
  addPlayerAction,
  addRoundAction,
  clockAction,
  dropAction,
  finishNightAction,
  pairNextAction,
  startKnockoutAction,
  undoRoundAction,
} from "@/app/tonight-actions";
import { formatDay } from "@/lib/tournament/dates";
import type { MyNight } from "@/lib/tournament/my-match";
import type { EventView, RoundView } from "@/lib/tournament/queries";

/** "Round 2 of 4", "Top 4 semis", "The final". */
function roundTitle(view: EventView, phase: "swiss" | "cut", r: RoundView): string {
  if (phase === "swiss")
    return `Round ${r.index + 1} of ${view.meta.swissRounds ?? view.meta.effectiveSwissRounds}`;
  return r.matches.length === 1 ? "The final" : r.matches.length === 2 ? "Top 4 semis" : r.label;
}

/**
 * A night in progress. Everyone sees the clock, their own match, the tables and the standings; the
 * organizer also gets tap-to-record winners and only the buttons that apply right now.
 */
export function LiveNight({
  view,
  admin,
  my,
  myEntrantId,
  profileOf,
}: {
  view: EventView;
  admin: boolean;
  my: MyNight | null;
  myEntrantId: string | undefined;
  profileOf: (id: string) => string | null;
}) {
  const { meta, loaded } = view;
  const phase: "swiss" | "cut" = meta.status === "CUT" ? "cut" : "swiss";
  const rounds = phase === "cut" ? view.cut : view.swiss;
  const current = rounds.at(-1);
  if (!current) return null;
  const playing = current.matches.filter((m) => m.b && m.g1 === null).length;
  const dropped = new Set(loaded.state.dropped);
  const earlier = view.swiss.slice(0, phase === "swiss" ? -1 : undefined);
  const knockoutLabel = meta.cutSize === 2 ? "Play the final" : `Play top ${meta.cutSize}`;
  const planned = meta.swissRounds ?? meta.effectiveSwissRounds;
  const fields = { eventId: meta.id, version: meta.version };

  return (
    <>
      <Card tone="magenta">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          {meta.name} · {formatDay(meta.date)}
        </p>
        <h2 className="text-2xl font-bold">{roundTitle(view, phase, current)}</h2>
        <p className="text-sm text-muted" aria-live="polite">
          {playing === 0 ? "Every game is in." : `${playing} game${playing === 1 ? "" : "s"} still playing`}
        </p>
      </Card>

      {view.clock && (
        <>
          <NightClock clock={view.clock.main} limitMin={view.clock.limitMin} complete={playing === 0} />
          {admin && <NightClockControls action={clockAction} eventId={meta.id} />}
        </>
      )}

      {my && <MyNightMatch my={my} />}

      <Card>
        <CardTitle>Tables</CardTitle>
        {admin && (
          <p className="mb-3 text-xs text-muted">
            Tap the winner&apos;s name to record it. Tap again to clear it.
          </p>
        )}
        <ul className="space-y-2" aria-label={roundTitle(view, phase, current)}>
          {current.matches.map((m) => (
            <MatchRow
              key={m.index}
              match={m}
              eventId={meta.id}
              phase={phase}
              round={current.index}
              admin={admin}
              editable
              mine={!!myEntrantId && (m.a.id === myEntrantId || m.b?.id === myEntrantId)}
            />
          ))}
        </ul>
      </Card>

      {admin && (
        <Card tone="warn">
          <CardTitle>Next</CardTitle>
          <div className="flex flex-col gap-2">
            {view.nextStep === "pair-next" && (
              <ActionForm action={pairNextAction} fields={fields}>
                <button type="submit" className={`${buttonStyles.primary} w-full`}>
                  Pair round {view.swiss.length + 1}
                </button>
              </ActionForm>
            )}
            {view.nextStep === "start-cut" && (
              <ActionForm action={startKnockoutAction} fields={fields}>
                <button type="submit" className={`${buttonStyles.primary} w-full`}>
                  {knockoutLabel}
                </button>
              </ActionForm>
            )}
            {view.nextStep === "finish" && (
              <ActionForm action={finishNightAction} fields={fields}>
                <button type="submit" className={`${buttonStyles.primary} w-full`}>
                  Finish night
                </button>
              </ActionForm>
            )}
            {(view.nextStep === "start-cut" || view.nextStep === "finish") && (
              <ActionForm action={addRoundAction} fields={fields}>
                <button type="submit" className={`${buttonStyles.secondary} w-full`}>
                  +1 round
                </button>
              </ActionForm>
            )}
            {view.nextStep === "report-results" && (
              <p className="text-sm text-muted">
                {phase === "swiss" && view.swiss.length >= planned
                  ? "Record the last results to continue."
                  : "Record every result to continue."}
                {phase === "cut" && " The next round starts by itself."}
              </p>
            )}
            <ActionForm action={undoRoundAction} fields={{ ...fields, phase }}>
              <ConfirmSubmit className="w-full">Undo round</ConfirmSubmit>
            </ActionForm>
          </div>
        </Card>
      )}

      {phase === "cut" && view.cut.length > 1 && (
        <Card tone="warn">
          <CardTitle>Earlier knockout rounds</CardTitle>
          {view.cut.slice(0, -1).map((r) => (
            <section key={r.index} className="mb-2">
              <h3 className="mb-1 font-mono text-xs tracking-widest text-muted uppercase">
                {roundTitle(view, "cut", r)}
              </h3>
              <ul className="space-y-2">
                {r.matches.map((m) => (
                  <MatchRow
                    key={m.index}
                    match={m}
                    eventId={meta.id}
                    phase="cut"
                    round={r.index}
                    admin={false}
                    editable={false}
                    mine={false}
                  />
                ))}
              </ul>
            </section>
          ))}
        </Card>
      )}

      {earlier.length > 0 && (
        <Card>
          <CardTitle>Earlier Swiss rounds</CardTitle>
          {admin && phase === "swiss" && (
            <p className="mb-2 text-xs text-muted">Tap to fix a result. Standings update at once.</p>
          )}
          {[...earlier].reverse().map((r) => (
            <details key={r.index} className="border-t border-border py-2">
              <summary className="cursor-pointer font-mono text-sm tracking-widest text-muted uppercase">
                Round {r.index + 1}
              </summary>
              <ul className="mt-2 space-y-2">
                {r.matches.map((m) => (
                  <MatchRow
                    key={m.index}
                    match={m}
                    eventId={meta.id}
                    phase="swiss"
                    round={r.index}
                    admin={admin}
                    editable={phase === "swiss"}
                    mine={!!myEntrantId && (m.a.id === myEntrantId || m.b?.id === myEntrantId)}
                  />
                ))}
              </ul>
            </details>
          ))}
        </Card>
      )}

      <Card>
        <CardTitle>Standings</CardTitle>
        <NightStandings
          standings={view.standings}
          nameOf={loaded.nameOf}
          profileOf={profileOf}
          cutSize={phase === "swiss" ? meta.cutSize : 0}
          dropped={dropped}
          mine={myEntrantId}
        />
      </Card>

      {admin && (
        <details className="my-3 rounded border border-border bg-surface p-4">
          <summary className="cursor-pointer font-mono text-sm tracking-widest text-cyan uppercase">
            Late arrivals and drops
          </summary>
          <div className="mt-3">
            <ActionForm action={addPlayerAction} fields={{ eventId: meta.id }}>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Field label="Add a player" name="name" maxLength={24} autoComplete="off" />
                </div>
                <button type="submit" className={`${buttonStyles.secondary} mb-4`}>
                  Add
                </button>
              </div>
              <p className="mb-3 -mt-2 text-xs text-muted">They join the next pairing with zero points.</p>
            </ActionForm>
            <ul className="divide-y divide-border">
              {view.entrants.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 py-1">
                  <span className={dropped.has(e.id) ? "text-muted line-through" : ""}>{e.name}</span>
                  <ActionForm
                    action={dropAction}
                    fields={{ eventId: meta.id, entrantId: e.id, undo: dropped.has(e.id) ? 1 : 0 }}
                    showMessage={false}
                  >
                    <button
                      type="submit"
                      aria-label={dropped.has(e.id) ? `Bring ${e.name} back` : `Drop ${e.name}`}
                      className="min-h-11 min-w-11 rounded border border-border px-2 font-mono hover:border-cyan"
                    >
                      {dropped.has(e.id) ? "↩" : "✕"}
                    </button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </>
  );
}
