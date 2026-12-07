import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Card, CardTitle, Field, buttonStyles, cx } from "@/components/ui";
import { NIGHT, knockoutSizeFor, swissRoundsFor } from "@/engine";
import { addPlayerAction, cancelNightAction, startNightAction, tickAction } from "@/app/tonight-actions";
import type { CheckInChip } from "@/lib/tournament/tonight";

/** "9 players → 5 Swiss rounds, then top 4. 40-minute rounds." */
export function planSummary(n: number): string {
  if (n < 2) return n === 0 ? "Tick who's here to get started." : "1 player: you need at least 2.";
  const rounds = swissRoundsFor(n);
  const ko = knockoutSizeFor(n);
  const then = ko === 4 ? ", then top 4" : ko === 2 ? ", then a final" : ", no knockout";
  return `${n} players → ${rounds} Swiss round${rounds === 1 ? "" : "s"}${then}. ${NIGHT.roundMinutes}-minute rounds.`;
}

/**
 * Organizer check-in: every active player (and earlier guests) as a tappable chip, ticked when
 * they're here. Players who tapped "I'm in" start ticked, with a green ● marker.
 */
export function CheckInPanel({
  eventId,
  version,
  chips,
  entrants,
}: {
  eventId: string;
  version: number;
  chips: CheckInChip[];
  entrants: number;
}) {
  return (
    <Card tone="magenta">
      <CardTitle>Check-in</CardTitle>
      <p className="mb-3 text-sm text-muted">
        Tap a name to tick it. ● means they tapped &quot;I&apos;m in&quot;.
      </p>
      <ul className="mb-4 flex flex-wrap gap-2" aria-label="Players">
        {chips.map((c) => {
          const ticked = c.entrantId !== null;
          return (
            <li key={c.userId ?? `g:${c.name}`}>
              <ActionForm
                action={tickAction}
                fields={{ eventId, name: c.name, entrantId: c.entrantId ?? "" }}
                showMessage={false}
              >
                <button
                  type="submit"
                  aria-pressed={ticked}
                  className={cx(
                    "min-h-11 rounded-full border px-4 font-mono text-sm",
                    ticked
                      ? "border-cyan bg-cyan font-bold text-accent-fg"
                      : "border-border text-fg hover:border-cyan",
                  )}
                >
                  {c.signedUp && (
                    <span
                      aria-label="signed up online"
                      className={cx("mr-1.5", ticked ? "text-accent-fg" : "text-ok")}
                    >
                      ●
                    </span>
                  )}
                  {ticked && <span aria-hidden>✓ </span>}
                  {c.name}
                </button>
              </ActionForm>
            </li>
          );
        })}
        {chips.length === 0 && <li className="text-muted">No players yet. Add a name below.</li>}
      </ul>

      <ActionForm action={addPlayerAction} fields={{ eventId }}>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label="New player name" name="name" maxLength={24} autoComplete="off" />
          </div>
          <button type="submit" className={`${buttonStyles.secondary} mb-4`}>
            Add
          </button>
        </div>
      </ActionForm>

      <p className="mb-3 font-mono text-sm text-cyan" aria-live="polite">
        {planSummary(entrants)}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ActionForm action={startNightAction} fields={{ eventId, version }} className="flex-1">
          <button type="submit" disabled={entrants < 2} className={`${buttonStyles.primary} w-full`}>
            Start the night
          </button>
        </ActionForm>
        <ActionForm action={cancelNightAction} fields={{ eventId }}>
          <ConfirmSubmit className="w-full">Cancel night</ConfirmSubmit>
        </ActionForm>
      </div>
    </Card>
  );
}
