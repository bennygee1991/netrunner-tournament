import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { PageTitle } from "@/components/ui";
import { ResetAllCard } from "./danger-zone";

export const metadata: Metadata = { title: "Danger zone" };

export default async function DangerPage({ searchParams }: PageProps<"/admin/danger">) {
  const { notice } = await searchParams;
  return (
    <>
      <PageTitle kicker="organizer">Danger zone</PageTitle>
      <Notice code={notice} />
      <ResetAllCard />
    </>
  );
}
