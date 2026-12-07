import { CheckInPanel } from "@/components/night/check-in-panel";
import { ImIn } from "@/components/night/im-in";
import { Card, CardTitle, buttonStyles } from "@/components/ui";
import { eventWhen } from "@/components/tournament/event-when";
import Link from "next/link";
import type { EventView } from "@/lib/tournament/queries";
import type { CheckInChip } from "@/lib/tournament/tonight";

/** An open night before it starts: sign-up for players, the check-in screen for the organizer. */
export function CheckInView({
  view,
  chips,
  viewer,
}: {
  view: EventView;
  chips: CheckInChip[];
  viewer: { id: string; runnerName: string; admin: boolean } | null;
}) {
  const { meta } = view;
  const isIn = !!viewer && view.entrants.some((e) => e.userId === viewer.id);
  return (
    <>
      <Card tone="magenta">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">{meta.seasonName}</p>
        <h2 className="text-2xl font-bold">{meta.name} · check-in open</h2>
        <p className="font-mono text-sm text-muted">{eventWhen(meta)}</p>
      </Card>
      {viewer ? (
        <ImIn eventId={meta.id} runnerName={viewer.runnerName} isIn={isIn} nightName={meta.name} />
      ) : (
        <Card>
          <p>
            <Link href="/login" className={buttonStyles.link}>
              Log in
            </Link>{" "}
            or{" "}
            <Link href="/register" className={buttonStyles.link}>
              register
            </Link>{" "}
            to sign up and collect badges.
          </p>
        </Card>
      )}
      {viewer?.admin ? (
        <CheckInPanel
          eventId={meta.id}
          version={meta.version}
          chips={chips}
          entrants={view.entrants.length}
        />
      ) : (
        <Card>
          <CardTitle>Who&apos;s coming ({view.entrants.length})</CardTitle>
          {view.entrants.length ? (
            <ul className="flex flex-wrap gap-2">
              {view.entrants.map((e) => (
                <li key={e.id} className="rounded-full border border-border px-3 py-1 text-sm">
                  {e.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Nobody yet. Be the first.</p>
          )}
        </Card>
      )}
    </>
  );
}
