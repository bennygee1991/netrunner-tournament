import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BadgeGrid } from "@/components/profile/badge-grid";
import { Badge, Card, CardTitle, PageTitle } from "@/components/ui";
import { db } from "@/lib/db";
import { iconOf } from "@/lib/tournament/badges";
import { formatDate } from "@/lib/format";
import { finishLabel, getProfile } from "@/lib/tournament/profiles";

function decode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
}

export async function generateMetadata({ params }: PageProps<"/players/[runnerName]">): Promise<Metadata> {
  return { title: decode((await params).runnerName) || "Player" };
}

export default async function PlayerPage({ params }: PageProps<"/players/[runnerName]">) {
  const name = decode((await params).runnerName);
  const profile = name ? await getProfile(db, name) : null;
  if (!profile) notFound();
  const { user, stats, grid, featured, standing, recent, cabinet } = profile;
  const live = new Set(
    (
      await db.event.findMany({
        where: { id: { in: recent.flatMap((r) => (r.eventId ? [r.eventId] : [])) } },
        select: { id: true },
      })
    ).map((e) => e.id),
  );

  return (
    <>
      <div className="mb-2 flex items-center gap-4">
        <Avatar avatar={user.avatar} seed={user.id} size={72} />
        <PageTitle kicker="runner">{user.runnerName}</PageTitle>
      </div>
      <p className="mb-4 font-mono text-xs text-muted">
        Member since {formatDate(user.createdAt)}{" "}
        {user.role === "ADMIN" && <Badge tone="cyan">Organizer</Badge>}
      </p>
      {featured.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2" aria-label="Featured trophies and badges">
          {featured.map((k) => {
            const i = iconOf(k)!;
            return (
              <li key={k} className="rounded border border-border px-2 py-1 text-sm">
                <span aria-hidden>{i.icon}</span> {i.label}
              </li>
            );
          })}
        </ul>
      )}
      {user.bio && <p className="mb-4 whitespace-pre-line">{user.bio}</p>}

      <section aria-label="Stats" className="mb-4">
        <dl className="grid grid-cols-2 gap-2 text-center font-mono sm:grid-cols-3">
          {[
            ["Nights", String(stats.events)],
            ["Record W-L-T", `${stats.record.w}-${stats.record.l}-${stats.record.t}`],
            ["Best finish", stats.bestFinish ?? "–"],
            ["As Corp W-L", `${stats.asCorp.w}-${stats.asCorp.l}`],
            ["As Runner W-L", `${stats.asRunner.w}-${stats.asRunner.l}`],
            ["Nights won", String(stats.titles)],
          ].map(([k, v]) => (
            <div key={k} className="rounded border border-border bg-surface p-2">
              <dt className="text-[11px] text-muted uppercase">{k}</dt>
              <dd className="text-xl text-cyan">{v}</dd>
            </div>
          ))}
        </dl>
        {standing && (
          <p className="mt-3 text-center font-mono text-sm">
            {standing.seasonName}: <span className="text-cyan">{finishLabel(standing.rank, "")}</span> ·{" "}
            {standing.total} pts
          </p>
        )}
      </section>

      {cabinet.length > 0 && (
        <Card tone="warn">
          <CardTitle>Trophies</CardTitle>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Trophies">
            {cabinet.map((t, i) => (
              <li key={`${t.kind}-${i}`} className="flex items-center gap-3 rounded border border-border p-2">
                <span className="text-2xl" aria-hidden>
                  {t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{t.label}</span>
                  <span className="block truncate font-mono text-xs text-muted">{t.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card tone="magenta">
        <BadgeGrid badges={grid} />
      </Card>

      <Card>
        <CardTitle>Recent nights</CardTitle>
        {recent.length === 0 ? (
          <p className="text-muted">No finished nights yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((r) => {
              const inner = (
                <span className="flex items-center justify-between gap-2 py-2 font-mono text-sm">
                  <span className="min-w-0 truncate">
                    {r.label} · {r.finish} · {r.record}
                  </span>
                  <span className="shrink-0 text-cyan">{r.oneOff ? "one-off" : `+${r.points}`}</span>
                </span>
              );
              return (
                <li key={r.id}>
                  {r.eventId && live.has(r.eventId) ? (
                    <Link href={`/events/${r.eventId}`} className="block hover:text-cyan">
                      {inner}
                    </Link>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
