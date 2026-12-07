import { PlayerLink } from "@/components/player-link";
import { cx } from "@/components/ui";
import { GAME_POINTS, type Standing } from "@/engine";

/**
 * Simple standings: #, Player (tap for the profile), W-L(-T), Pts. During Swiss the rows that would
 * make the knockout are highlighted. SoS and the other tiebreaks decide the order but stay hidden.
 */
export function NightStandings({
  standings,
  nameOf,
  profileOf,
  cutSize,
  dropped,
  mine,
}: {
  standings: Standing[];
  nameOf: (id: string) => string;
  profileOf: (id: string) => string | null;
  cutSize: number;
  dropped: Set<string>;
  mine?: string;
}) {
  if (!standings.length) return <p className="text-muted">Standings appear once the night starts.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Standings (scrolls sideways)">
      <table className="w-full border-collapse font-mono text-sm">
        <caption className="sr-only">Standings</caption>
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
            <th scope="col" className="p-2 text-right">
              Pts
            </th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => {
            const inCut = cutSize > 0 && s.rank <= cutSize;
            return (
              <tr
                key={s.id}
                className={cx(
                  "border-b border-border",
                  inCut && "bg-cyan/10",
                  mine === s.id && "outline-2 -outline-offset-2 outline-magenta",
                )}
              >
                <td className={cx("p-2", inCut ? "text-cyan" : "text-muted")}>{s.rank}</td>
                <td className="p-2 font-sans text-base font-semibold">
                  <PlayerLink name={nameOf(s.id)} profile={profileOf(s.id)} />
                  {dropped.has(s.id) && (
                    <span className="ml-1 text-xs font-normal text-muted">(dropped)</span>
                  )}
                </td>
                <td className="p-2 text-right">
                  {s.wins}-{s.losses}
                  {s.draws > 0 && `-${s.draws}`}
                </td>
                <td className="p-2 text-right font-bold text-cyan">{s.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        Win {GAME_POINTS.win} · tie {GAME_POINTS.tie} · loss {GAME_POINTS.loss}.
        {cutSize > 0 && ` Highlighted rows would make the top ${cutSize === 2 ? "2" : cutSize}.`}
      </p>
    </div>
  );
}
