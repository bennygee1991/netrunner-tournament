import { cx } from "@/components/ui";
import type { MyNight } from "@/lib/tournament/my-match";

/** "Your match · Table 3 · vs Noah · You are CORP", and what happens after the result. */
export function MyNightMatch({ my }: { my: MyNight }) {
  const frame = "mb-3 rounded border-2 px-4 py-4 text-center";
  if (my.kind === "playing") {
    const corp = my.side === "Corp";
    return (
      <section
        aria-label="Your match"
        className={cx(frame, my.side === null ? "border-cyan" : corp ? "border-magenta" : "border-cyan")}
      >
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          Your match · Table {my.table}
        </p>
        <p className="my-1 text-3xl font-bold">
          vs <span className="break-words">{my.opponent}</span>
        </p>
        {my.side && (
          <p className="text-lg">
            You are{" "}
            <strong
              className={cx("font-mono tracking-widest uppercase", corp ? "text-magenta" : "text-cyan")}
            >
              {my.side}
            </strong>
          </p>
        )}
      </section>
    );
  }
  const text =
    my.kind === "bye"
      ? "Bye this round. Counts as a win. Grab a drink."
      : my.kind === "out"
        ? "Out of the knockout. Grab a drink and cheer on the final."
        : my.outcome === "win"
          ? "You won ✓"
          : `Result in: ${my.outcome}. Next one's yours.`;
  return (
    <section
      aria-label="Your match"
      className={cx(frame, my.kind === "result" && my.outcome === "win" ? "border-ok" : "border-border")}
    >
      <p className="font-mono text-xs tracking-widest text-muted uppercase">Your match</p>
      <p className="mt-1 text-xl font-bold">{text}</p>
    </section>
  );
}
