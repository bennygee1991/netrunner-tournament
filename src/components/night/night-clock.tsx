"use client";

import { ActionForm } from "@/components/action-form";
import { cx } from "@/components/ui";
import { type Clock, formatClock, remainingMs } from "@/lib/clock";
import type { FormState } from "@/lib/forms/state";
import { useNow } from "@/components/tournament/round-clock";

/**
 * The round clock everyone watches: a big mm:ss countdown from the server's start time. Yellow in
 * the last 5 minutes, a flashing TIME at 0 (steady with reduced motion), a tick once every result
 * for the round is in.
 */
export function NightClock({
  clock,
  limitMin,
  complete,
}: {
  clock: Clock | null;
  limitMin: number;
  complete: boolean;
}) {
  const now = useNow();
  const left = now === null ? null : remainingMs(clock, limitMin, now);
  const over = left !== null && left <= 0;
  const low = left !== null && left > 0 && left < 5 * 60 * 1000;
  const text = complete
    ? "✓"
    : over
      ? "TIME"
      : !clock
        ? `${limitMin}:00`
        : left === null
          ? "--:--"
          : formatClock(left);
  const label = complete
    ? "Round complete: every result is in"
    : over
      ? "Time is up"
      : `${text} left in the round`;
  return (
    <div
      role="timer"
      aria-label={label}
      className={cx(
        "mb-3 rounded border px-3 py-3 text-center font-mono",
        complete
          ? "border-ok text-ok"
          : over
            ? "border-danger text-danger"
            : low
              ? "border-warn text-warn"
              : "border-cyan text-cyan",
      )}
    >
      <span
        className={cx(
          "block text-5xl font-bold tabular-nums",
          over && !complete && "motion-safe:animate-pulse",
        )}
      >
        {text}
      </span>
      <span className="block text-[11px] tracking-widest text-muted uppercase">
        {complete ? "all results in" : "round clock"}
      </span>
    </div>
  );
}

/** Organizer clock buttons: restart the clock, or give the round 5 more minutes. */
export function NightClockControls({
  action,
  eventId,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  eventId: string;
}) {
  const btn = (op: string, text: string) => (
    <button
      type="submit"
      name="op"
      value={op}
      className="min-h-11 flex-1 rounded border border-border px-2 font-mono text-sm uppercase hover:border-cyan"
    >
      {text}
    </button>
  );
  return (
    <ActionForm action={action} fields={{ eventId }} showMessage={false}>
      <div className="mb-3 flex gap-2" role="group" aria-label="Clock controls">
        {btn("restart", "Restart clock")}
        {btn("add5", "+5 min")}
      </div>
    </ActionForm>
  );
}
