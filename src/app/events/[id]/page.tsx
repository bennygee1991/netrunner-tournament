import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NightView } from "@/components/night/night-view";
import { PageTitle } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { earnedAtEvent } from "@/lib/tournament/badges";
import { getEventView } from "@/lib/tournament/queries";
import { getCheckInChips } from "@/lib/tournament/tonight";

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const { id } = await params;
  const ev = id.length <= 64 ? await db.event.findUnique({ where: { id }, select: { name: true } }) : null;
  return { title: ev?.name ?? "Night" };
}

/** One night (any state), reached by tapping it from a profile or the Board. */
export default async function EventPage({ params }: PageProps<"/events/[id]">) {
  const { id } = await params;
  const [view, user] = await Promise.all([getEventView(db, id), getCurrentUser()]);
  if (!view) notFound();
  const { meta } = view;
  const admin = user?.role === "ADMIN";
  const viewer = user ? { id: user.id, runnerName: user.runnerName, admin: !!admin } : null;
  const legacyOpen = meta.ruleset !== 2 && meta.status !== "DONE";
  const earned = new Map<string, { icon: string; label: string; key: string }[]>();
  if (meta.status === "DONE") for (const e of await earnedAtEvent(db, meta.id)) earned.set(e.name, e.items);
  const chips = meta.status === "SIGNUP" && admin ? await getCheckInChips(db, meta.id) : [];

  return (
    <>
      <PageTitle kicker={meta.oneOff ? "One-off event" : meta.seasonName}>{meta.name}</PageTitle>
      {legacyOpen ? (
        <p className="mb-4">
          This event was set up in the original league format and is no longer run from the app.
          {admin && " Opening a new night will tell you if it has to be cleared first."}
        </p>
      ) : (
        <NightView view={view} viewer={viewer} chips={chips} earned={earned} />
      )}
    </>
  );
}
