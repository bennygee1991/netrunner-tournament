import { ActionForm } from "@/components/action-form";
import { Card, cx } from "@/components/ui";
import { toggleInAction } from "@/app/tonight-actions";

/** "Playing as <runner name>" with one button: I'm in / You're in ✓ (tap again to drop out). */
export function ImIn({
  eventId,
  runnerName,
  isIn,
  nightName,
}: {
  eventId: string;
  runnerName: string;
  isIn: boolean;
  nightName: string;
}) {
  return (
    <Card tone="magenta">
      <p className="mb-2 font-mono text-xs tracking-widest text-muted uppercase">
        Playing as <span className="text-cyan">{runnerName}</span> · {nightName}
      </p>
      <ActionForm action={toggleInAction} fields={{ eventId, in: isIn ? 1 : 0 }} showMessage={false}>
        <button
          type="submit"
          aria-pressed={isIn}
          className={cx(
            "min-h-14 w-full rounded border px-4 font-mono text-lg font-bold tracking-wider uppercase",
            isIn
              ? "border-ok bg-ok text-accent-fg"
              : "border-magenta text-magenta hover:bg-magenta hover:text-accent-fg",
          )}
        >
          {isIn ? "You're in ✓" : "I'm in"}
        </button>
      </ActionForm>
      {isIn && <p className="mt-2 text-xs text-muted">Tap again if you can&apos;t make it.</p>}
    </Card>
  );
}
