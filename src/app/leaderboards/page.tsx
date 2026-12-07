import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { PlayerLink } from "@/components/player-link";
import { Card, CardTitle, PageTitle, cx } from "@/components/ui";
import { db } from "@/lib/db";
import { type BoardView, getLiveBoards, getPastSeasons } from "@/lib/tournament/leaderboards";
import { getSeasonProgress } from "@/lib/tournament/night";

export const metadata: Metadata = { title: "Board" };
export const dynamic = "force-dynamic";

const DOT = { done: "bg-ok border-ok", live: "bg-magenta border-magenta", todo: "border-border" } as const;
const MEDAL = ["🥇", "🥈", "🥉"] as const;

function Podium({ board }: { board: BoardView }) {
  const top = board.rows.filter((r) => r.rank <= 3).slice(0, 3);
  if (!top.length) return null;
  return (
    <ol className="my-3 grid grid-cols-3 gap-2" aria-label="Top 3">
      {top.map((r) => (
        <li
          key={r.key}
          className={cx(
            "min-w-0 rounded border bg-surface p-2 text-center",
            r.rank === 1 ? "border-warn" : "border-border",
          )}
        >
          <p className={cx("font-mono text-xs", r.rank === 1 ? "text-warn" : "text-muted")}>#{r.rank}</p>
          <Avatar avatar={r.avatar} seed={r.key.replace(/^u:/, "")} size={40} className="mx-auto my-1" />
          <p className="truncate font-bold">
            <PlayerLink name={r.name} profile={r.profile} />
          </p>
          <p className="font-mono text-lg text-cyan">{r.total}</p>
        </li>
      ))}
    </ol>
  );
}

function BoardTable({ board }: { board: BoardView }) {
  if (!board.rows.length) {
    return (
      <p className="py-6 text-center text-muted">No results yet. Points appear when a night finishes.</p>
    );
  }
  return (
    <table className="w-full border-collapse font-mono text-sm">
      <caption className="sr-only">Season leaderboard</caption>
      <thead>
        <tr className="border-b border-border text-[11px] tracking-widest text-muted uppercase">
          <th scope="col" className="p-2 text-left">
            #
          </th>
          <th scope="col" className="p-2 text-left">
            Player
          </th>
          <th scope="col" className="p-2 text-right">
            Nights
          </th>
          <th scope="col" className="p-2 text-right">
            Wins
          </th>
          <th scope="col" className="p-2 text-right">
            Pts
          </th>
        </tr>
      </thead>
      <tbody>
        {board.rows.map((r) => (
          <tr key={r.key} className="border-b border-border">
            <td className="p-2 text-muted">{r.rank}</td>
            <td className="p-2 font-sans text-base font-semibold">
              <PlayerLink name={r.name} profile={r.profile} />
              {r.titles > 0 && (
                <span
                  className="ml-1"
                  role="img"
                  aria-label={`${r.titles} night${r.titles === 1 ? "" : "s"} won`}
                >
                  {"🏆".repeat(r.titles)}
                </span>
              )}
            </td>
            <td className="p-2 text-right">{r.played}</td>
            <td className="p-2 text-right">{r.wins}</td>
            <td className="p-2 text-right font-bold text-cyan">{r.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function HallOfFame() {
  const seasons = await getPastSeasons(db);
  return (
    <Card tone="warn">
      <CardTitle>Hall of Fame</CardTitle>
      {!seasons.length ? (
        <p className="py-3 text-center text-muted">
          Season champions show up here after the first season ends.
        </p>
      ) : (
        <ul className="space-y-3">
          {seasons.map((s) => {
            const rows = (s.boards.season?.rows ?? []).filter((r) => r.rank <= 3).slice(0, 3);
            return (
              <li key={s.id}>
                <p className="font-mono text-xs tracking-widest text-muted uppercase">{s.name}</p>
                <ol className="mt-1 space-y-0.5">
                  {rows.map((r) => (
                    <li key={r.key} className="flex justify-between gap-2">
                      <span>
                        <span aria-hidden>{MEDAL[r.rank - 1]}</span>
                        <span className="sr-only">#{r.rank}</span>{" "}
                        <PlayerLink name={r.name} profile={r.profile} />
                      </span>
                      <span className="font-mono text-cyan">{r.total} pts</span>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default async function BoardPage() {
  const [live, progress] = await Promise.all([getLiveBoards(db), getSeasonProgress(db)]);
  const board = live?.boards.season;
  const champions = progress?.complete && board ? board.rows.filter((r) => r.rank === 1) : [];
  return (
    <>
      <PageTitle kicker={live?.season.name ?? "league"}>Board</PageTitle>
      {progress && (
        <ol className="mb-4 flex items-center gap-3" aria-label="Season progress">
          {progress.dots.map((d, i) => (
            <li key={i} className="flex items-center gap-1 font-mono text-xs text-muted">
              <span className={cx("inline-block size-3 rounded-full border-2", DOT[d])} aria-hidden />
              <span>
                {i + 1}
                <span className="sr-only"> {d === "done" ? "done" : "not yet"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {champions.length > 0 && (
        <p className="mb-4 rounded border border-warn p-3 text-center font-bold">
          🏆 {champions.map((c) => c.name).join(" & ")} {champions.length === 1 ? "is" : "are"} season
          champion
          {champions.length === 1 ? "" : "s"}
        </p>
      )}
      {!board ? (
        <Card>
          <p className="py-6 text-center text-muted">The board starts when the first night is opened.</p>
        </Card>
      ) : (
        <Card tone="magenta">
          <CardTitle>{live.season.name}</CardTitle>
          <Podium board={board} />
          <BoardTable board={board} />
        </Card>
      )}
      <HallOfFame />
    </>
  );
}
