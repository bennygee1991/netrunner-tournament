import { redirect } from "next/navigation";

/** The Hall of champions moved to the Board (Hall of Fame). */
export default function TrophiesPage() {
  redirect("/leaderboards");
}
