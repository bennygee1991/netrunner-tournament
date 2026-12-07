import type { EventView } from "./queries";

/** What the signed-in player sees at the top of a live night. */
export type MyNight =
  | { kind: "playing"; table: number; opponent: string; side: "Corp" | "Runner" | null; roundLabel: string }
  | { kind: "result"; outcome: "win" | "loss" | "tie"; roundLabel: string }
  | { kind: "bye"; roundLabel: string }
  | { kind: "out" };

/** The signed-in player's match in the current round, or why they have none. */
export function myNightMatch(view: EventView, userId: string | undefined): MyNight | null {
  if (!userId) return null;
  const me = view.entrants.find((e) => e.userId === userId);
  if (!me || me.dropped) return null;
  const status = view.meta.status;
  if (status !== "SWISS" && status !== "CUT") return null;
  const round = (status === "SWISS" ? view.swiss : view.cut).at(-1);
  if (!round) return null;
  const m = round.matches.find((x) => x.a.id === me.id || x.b?.id === me.id);
  // Not in this knockout round: knocked out (or never made it).
  if (!m) return status === "CUT" ? { kind: "out" } : null;
  if (!m.b) return { kind: "bye", roundLabel: round.label };
  const iAmA = m.a.id === me.id;
  if (m.g1 === null) {
    return {
      kind: "playing",
      table: m.index + 1,
      opponent: (iAmA ? m.b : m.a).name,
      side: m.corpId === null ? null : m.corpId === me.id ? "Corp" : "Runner",
      roundLabel: round.label,
    };
  }
  const outcome = m.g1 === "D" ? "tie" : (m.g1 === "A") === iAmA ? "win" : "loss";
  // A lost knockout match ends the night for you.
  if (status === "CUT" && outcome === "loss") return { kind: "out" };
  return { kind: "result", outcome, roundLabel: round.label };
}
