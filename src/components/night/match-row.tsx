import { ActionForm } from "@/components/action-form";
import { cx } from "@/components/ui";
import { winnerAction } from "@/app/tonight-actions";
import type { MatchView } from "@/lib/tournament/queries";

type Side = "A" | "B";

function SidePill({
  name,
  role,
  state,
}: {
  name: string;
  role: "Corp" | "Runner" | null;
  state: "won" | "lost" | "tie" | "open";
}) {
  return (
    <>
      <span className="w-full truncate font-semibold">{name}</span>
      {role && (
        <span
          className={cx(
            "font-mono text-[10px] tracking-widest uppercase",
            role === "Corp" ? "text-magenta" : "text-cyan",
          )}
        >
          {role}
        </span>
      )}
      {state === "won" && <span className="sr-only"> (winner)</span>}
    </>
  );
}

const box = (state: "won" | "lost" | "tie" | "open") =>
  cx(
    "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center rounded border px-2 py-2 text-center",
    state === "won" ? "border-ok bg-ok/10 text-ok" : "border-border",
    state === "lost" && "border-dashed text-muted",
  );

/**
 * One table. Organizer: tap the winner's name to record it (tap again to clear); in Swiss a small
 * "tie" button sits between the names. One tap saves, there is no submit step. Everyone else sees
 * the same row read-only. `mine` outlines the signed-in player's own table.
 */
export function MatchRow({
  match,
  eventId,
  phase,
  round,
  admin,
  mine,
  editable,
}: {
  match: MatchView;
  eventId: string;
  phase: "swiss" | "cut";
  round: number;
  admin: boolean;
  mine: boolean;
  /** Whether results in this round can still be changed. */
  editable: boolean;
}) {
  const table = match.index + 1;
  if (!match.b) {
    return (
      <li className="rounded border border-border px-3 py-2">
        <span className="font-semibold text-ok">{match.a.name}</span>{" "}
        <span className="font-mono text-xs text-muted">BYE · counts as a win</span>
      </li>
    );
  }
  const g = match.g1;
  const stateOf = (side: Side) => (!g ? "open" : g === "D" ? "tie" : g === side ? "won" : "lost");
  const corpA = match.corpId === null ? null : match.corpId === match.a.id;
  const roleA = corpA === null ? null : corpA ? "Corp" : "Runner";
  const roleB = corpA === null ? null : corpA ? "Runner" : "Corp";
  const frame = cx("rounded border p-2", mine ? "border-2 border-magenta" : "border-border");

  if (!(admin && editable)) {
    return (
      <li className={frame} aria-label={mine ? `Table ${table} (your match)` : `Table ${table}`}>
        <p className="mb-1 font-mono text-[11px] tracking-widest text-muted uppercase">
          Table {table}
          {mine && <span className="ml-2 text-magenta">your match</span>}
        </p>
        <div className="flex items-stretch gap-2">
          <div className={box(stateOf("A"))}>
            <SidePill name={match.a.name} role={roleA} state={stateOf("A")} />
          </div>
          <span className="flex w-10 shrink-0 items-center justify-center font-mono text-xs text-muted uppercase">
            {g === "D" ? "tie" : "vs"}
          </span>
          <div className={box(stateOf("B"))}>
            <SidePill name={match.b.name} role={roleB} state={stateOf("B")} />
          </div>
        </div>
      </li>
    );
  }

  // Tapping the result that is already recorded clears it.
  const tap = (side: Side | "D") => (g === side ? "" : side);
  const btn = (side: Side | "D", children: React.ReactNode, className: string) => (
    <button
      type="submit"
      name="result"
      value={tap(side)}
      aria-pressed={g === side}
      aria-label={
        side === "D"
          ? `Tie, table ${table}`
          : `${side === "A" ? match.a.name : match.b!.name} won, table ${table}`
      }
      className={className}
    >
      {children}
    </button>
  );
  return (
    <li className={frame}>
      <p className="mb-1 font-mono text-[11px] tracking-widest text-muted uppercase">
        Table {table}
        {mine && <span className="ml-2 text-magenta">your match</span>}
      </p>
      <ActionForm
        action={winnerAction}
        fields={{ eventId, phase, round, match: match.index, a: match.a.id, b: match.b.id }}
        showMessage={false}
      >
        <div className="flex items-stretch gap-2">
          {btn(
            "A",
            <SidePill name={match.a.name} role={roleA} state={stateOf("A")} />,
            cx(box(stateOf("A")), "hover:border-cyan"),
          )}
          {phase === "swiss" ? (
            btn(
              "D",
              "tie",
              cx(
                "w-10 shrink-0 self-center rounded border px-1 py-2 font-mono text-[11px] uppercase",
                g === "D"
                  ? "border-warn bg-warn text-accent-fg"
                  : "border-border text-muted hover:border-warn",
              ),
            )
          ) : (
            <span className="flex w-6 shrink-0 items-center justify-center font-mono text-xs text-muted">
              vs
            </span>
          )}
          {btn(
            "B",
            <SidePill name={match.b.name} role={roleB} state={stateOf("B")} />,
            cx(box(stateOf("B")), "hover:border-cyan"),
          )}
        </div>
      </ActionForm>
    </li>
  );
}
