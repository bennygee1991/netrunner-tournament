import { CheckInView } from "@/components/night/check-in-view";
import { FinishedNight } from "@/components/night/finished-night";
import { LiveNight } from "@/components/night/live-night";
import { LiveRefresh } from "@/components/live-refresh";
import { myNightMatch } from "@/lib/tournament/my-match";
import type { EventView } from "@/lib/tournament/queries";
import type { CheckInChip } from "@/lib/tournament/tonight";

export interface Viewer {
  id: string;
  runnerName: string;
  admin: boolean;
}

/** A night in whatever state it is in: check-in, live, or finished. */
export function NightView({
  view,
  viewer,
  chips = [],
  earned = new Map(),
}: {
  view: EventView;
  viewer: Viewer | null;
  chips?: CheckInChip[];
  earned?: Map<string, { icon: string; label: string; key: string }[]>;
}) {
  const { meta } = view;
  const profiles = new Map(view.entrants.map((e) => [e.id, e.userId ? e.name : null]));
  const profileOf = (id: string) => profiles.get(id) ?? null;
  const me = viewer ? view.entrants.find((e) => e.userId === viewer.id) : undefined;

  if (meta.status === "SIGNUP") {
    return (
      <>
        <LiveRefresh seconds={15} />
        <CheckInView view={view} chips={chips} viewer={viewer} />
      </>
    );
  }
  if (meta.status === "DONE") {
    return <FinishedNight view={view} earned={earned} profileOf={profileOf} />;
  }
  return (
    <>
      <LiveRefresh seconds={10} />
      <LiveNight
        view={view}
        admin={!!viewer?.admin}
        my={myNightMatch(view, viewer?.id)}
        myEntrantId={me?.id}
        profileOf={profileOf}
      />
    </>
  );
}
