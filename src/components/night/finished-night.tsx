import { PlayerLink } from "@/components/player-link";
import { MatchCard } from "@/components/tournament/match-card";
import { WinToast } from "@/components/night/win-toast";
import { Card, CardTitle, cx } from "@/components/ui";
import type { EventView } from "@/lib/tournament/queries";
import { formatDay } from "@/lib/tournament/dates";

type Earned = { icon: string; label: string; key: string }[];

/** A finished night: who won, the results table, badges earned that night, and every game. */
export function FinishedNight({
  view,
  earned,
  profileOf,
}: {
  view: EventView;
  earned: Map<string, Earned>;
  profileOf: (id: string) => string | null;
}) {
  const { meta, loaded } = view;
  const results = view.results;
  if (!results) return null;
  const rows = [...results].sort((a, b) => a[1].rank - b[1].rank || b[1].points - a[1].points);
  const champion = rows.find(([, r]) => r.label === "Champion")?.[0] ?? null;
  const record = new Map(view.standings.map((s) => [s.id, s]));
  const double = meta.matchFormat === "DOUBLE";
  return (
    <>
      {champion && (
        <>
          <WinToast winner={loaded.nameOf(champion)} finishedAt={meta.updatedAt.toISOString()} />
          <Card tone="warn">
            <p className="font-mono text-xs tracking-widest text-muted uppercase">
              {meta.seasonName} · {meta.name} · {formatDay(meta.date)}
            </p>
            <p className="text-2xl font-bold">
              🏆 <PlayerLink name={loaded.nameOf(champion)} profile={profileOf(champion)} /> wins the night
            </p>
          </Card>
        </>
      )}
      <Card>
        <CardTitle>Results</CardTitle>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Results (scrolls sideways)">
          <table className="w-full border-collapse font-mono text-sm">
            <caption className="sr-only">Night results</caption>
            <thead>
              <tr className="border-b border-border text-[11px] tracking-widest text-muted uppercase">
                <th scope="col" className="p-2 text-left">
                  #
                </th>
                <th scope="col" className="p-2 text-left">
                  Player
                </th>
                <th scope="col" className="p-2 text-right">
                  W-L
                </th>
                <th scope="col" className="p-2 text-left">
                  Badges
                </th>
                <th scope="col" className="p-2 text-right">
                  Season pts
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([id, r]) => {
                const s = record.get(id);
                const name = loaded.nameOf(id);
                const items = earned.get(name) ?? [];
                return (
                  <tr key={id} className="border-b border-border align-top">
                    <td className="p-2">{r.rank === 1 ? "🏆" : r.rank}</td>
                    <td className="p-2 font-sans text-base font-semibold">
                      <PlayerLink name={name} profile={profileOf(id)} />
                      <span
                        className={cx(
                          "block font-mono text-xs font-normal",
                          r.label === "Champion" ? "text-warn" : "text-muted",
                        )}
                      >
                        {r.label}
                      </span>
                    </td>
                    <td className="p-2 text-right">
                      {s ? `${s.wins}-${s.losses}${s.draws ? `-${s.draws}` : ""}` : "-"}
                    </td>
                    <td className="p-2 font-sans text-base">
                      {items.length === 0 ? (
                        <span className="text-muted">-</span>
                      ) : (
                        <ul className="flex flex-wrap gap-x-2" aria-label={`Earned by ${name}`}>
                          {items.map((i) => (
                            <li key={i.key} title={i.label}>
                              <span aria-hidden>{i.icon}</span>
                              <span className="sr-only">{i.label}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="p-2 text-right font-bold text-cyan">
                      {meta.oneOff ? "-" : `+${r.points}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <details className="my-3 rounded border border-border bg-surface p-4">
        <summary className="cursor-pointer font-mono text-sm tracking-widest text-cyan uppercase">
          All games
        </summary>
        {[...view.swiss, ...view.cut].map((r, i) => (
          <section key={`${i}-${r.label}`} className="mt-3">
            <h3 className="mb-1 font-mono text-sm tracking-widest text-magenta uppercase">{r.label}</h3>
            {r.matches.map((m) => (
              <MatchCard key={m.index} match={m} double={double} table={m.b ? m.index + 1 : undefined} />
            ))}
          </section>
        ))}
      </details>
    </>
  );
}
