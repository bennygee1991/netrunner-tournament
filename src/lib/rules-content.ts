import { BADGES, GAME_POINTS, NIGHT, knockoutSizeFor, swissRoundsFor } from "@/engine";

/**
 * The in-app Rules page, generated from the engine's constants so the text cannot drift from what
 * the engine does (SPEC §14). The original league format (Swiss rounds by format, series cut,
 * finale) is retired for new nights; old results keep their points.
 */
export interface RulesSection {
  id: string;
  title: string;
  tone: "cyan" | "magenta" | "warn";
  blocks: { heading?: string; items: string[] }[];
  /** The badge grid is drawn from BADGES instead of the text items. */
  badges?: boolean;
}

export const NSG_POLICIES_URL =
  "https://nullsignal.games/wp-content/uploads/2023/06/NSG_Organized_Play_Policies.pdf";

export function rulesContent(): RulesSection[] {
  const sizes = [2, 3, 4, 6, 8, 10];
  const roundsByPlayers = sizes.map((n) => `${n} players: ${swissRoundsFor(n)}`).join(" · ");
  const small = `3 to ${NIGHT.topFourFrom - 1}`;
  return [
    {
      id: "night",
      title: "How a night works",
      tone: "magenta",
      blocks: [
        {
          items: [
            "Sign up on your phone with the I'm in button, or get checked in by the organizer on the night.",
            "Swiss: round 1 is random, then winners play winners and losers play losers. A loss drops you down, but wins bring you straight back up, and you never play the same person twice in a night.",
            `The site works out the number of Swiss rounds from how many players turn up (${roundsByPlayers}).`,
            `Knockout: with ${NIGHT.topFourFrom}+ players the top ${knockoutSizeFor(NIGHT.topFourFrom)} play semi-finals and then a final. With ${small} players it is a final between the top 2. With 2 players there is no knockout. Knockout matches are single games.`,
            "Sides: the site keeps your Corp and Runner games even. In the knockout, whoever has played more Corp tonight plays Runner, and if it is level it is a coin flip.",
            "Check Tonight for your table and side.",
          ],
        },
      ],
    },
    {
      id: "scoring",
      title: "Scoring and time",
      tone: "cyan",
      blocks: [
        {
          items: [
            `Each game: win ${GAME_POINTS.win} · tie ${GAME_POINTS.tie} · loss ${GAME_POINTS.loss}, and a bye counts as a win.`,
            "Players level on points are split by strength of schedule (how strong your opponents were), then extended strength of schedule, then name.",
            `${NIGHT.roundMinutes}-minute rounds on the shared clock, Swiss and knockout alike. It starts by itself when a round is paired.`,
            "At time, the active player finishes their turn, then the other player gets one more. Most agenda points wins, and level is a tie.",
            "Knockout games cannot tie: the higher seed goes through.",
          ],
        },
      ],
    },
    {
      id: "season",
      title: "The season",
      tone: "warn",
      blocks: [
        {
          items: [
            `A season is ${NIGHT.nights} nights. Each night: ${NIGHT.points.turnUp} point for turning up, ${NIGHT.points.win} per win (Swiss or knockout, and a bye counts) and +${NIGHT.points.champion} for winning the night.`,
            `Most points after night ${NIGHT.nights} is season champion and goes in the Hall of Fame.`,
            "The Board ranks by points, then nights won, then total wins. Players level on all three share a place.",
          ],
        },
      ],
    },
    {
      id: "badges",
      title: "Badges",
      tone: "magenta",
      badges: true,
      blocks: [
        {
          items: [
            ...BADGES.filter((b) => b.group !== "archive").map((b) => `${b.label}: ${b.description}`),
            "Badges are worked out from finished nights and are never taken away. Walk-in guests do not earn them; register to start collecting.",
          ],
        },
        {
          heading: "Archive",
          items: [
            "Badges for features the league no longer runs (one-off events, reporting your own results). If you earned one, you keep it.",
            ...BADGES.filter((b) => b.group === "archive").map((b) => `${b.label}: ${b.description}`),
          ],
        },
      ],
    },
  ];
}
