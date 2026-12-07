import { Notice } from "@/components/notice";
import { NightView } from "@/components/night/night-view";
import { OpenCheckIn } from "@/components/night/open-check-in";
import { EndSeasonCard } from "@/components/night/season-complete";
import { Card, CardTitle, PageTitle, cx } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { todayIso } from "@/lib/tournament/dates";
import { getTonight } from "@/lib/tournament/tonight";

export const dynamic = "force-dynamic";

const DOT = {
  done: "bg-ok border-ok",
  live: "bg-magenta border-magenta motion-safe:animate-pulse",
  todo: "border-border",
} as const;
const DOT_LABEL = { done: "done", live: "live", todo: "not yet" } as const;

/** Tonight: check-in, the live round, or last night's results. */
export default async function TonightPage({ searchParams }: PageProps<"/">) {
  const { notice } = await searchParams;
  const [user, tonight] = await Promise.all([getCurrentUser(), getTonight(db)]);
  const { progress, open, last, chips } = tonight;
  const admin = user?.role === "ADMIN";
  const viewer = user ? { id: user.id, runnerName: user.runnerName, admin: !!admin } : null;
  const next = progress?.nextNight ?? 1;

  return (
    <>
      <PageTitle kicker={progress?.season.name ?? "Netrunner Circuit"}>Tonight</PageTitle>
      <Notice code={notice} />
      {progress && (
        <ol className="mb-4 flex items-center gap-2" aria-label="Season progress">
          {progress.dots.map((d, i) => (
            <li key={i} className="flex items-center gap-1 font-mono text-xs text-muted">
              <span className={cx("inline-block size-3 rounded-full border-2", DOT[d])} aria-hidden />
              <span>
                Night {i + 1}
                <span className="sr-only"> {DOT_LABEL[d]}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {open ? (
        <NightView view={open} viewer={viewer} chips={chips} />
      ) : (
        <>
          {progress?.complete ? (
            admin ? (
              <EndSeasonCard
                seasonId={progress.season.id}
                seasonName={progress.season.name}
                nextName={`Season ${(await db.season.count()) + 1}`}
                complete
              />
            ) : (
              <Card tone="warn">
                <CardTitle>{progress.season.name} is complete</CardTitle>
                <p className="text-muted">The organizer will start the next season soon. See the Board.</p>
              </Card>
            )
          ) : admin ? (
            <OpenCheckIn night={next} today={todayIso()} />
          ) : (
            <Card tone="magenta">
              <CardTitle>Night {next} of 4 · Next night not posted yet</CardTitle>
              <p className="text-muted">Check back soon: the organizer opens check-in on the night.</p>
            </Card>
          )}
          {last && <NightView view={last.view} viewer={viewer} earned={last.earned} />}
        </>
      )}

      {admin && progress && !progress.complete && progress.done > 0 && !open && (
        <EndSeasonCard
          seasonId={progress.season.id}
          seasonName={progress.season.name}
          nextName={`Season ${(await db.season.count()) + 1}`}
          complete={false}
        />
      )}
    </>
  );
}
