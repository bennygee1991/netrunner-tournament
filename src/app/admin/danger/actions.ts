"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminActor } from "@/lib/auth/admin-action";
import { db } from "@/lib/db";
import { type FormState, str } from "@/lib/forms/state";
import { resetEverything } from "@/lib/tournament/resets";

export async function resetAllAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await adminActor();
  const deleteAccounts = form.get("deleteAccounts") === "on";
  const result = await resetEverything(db, actor, str(form, "confirm"), deleteAccounts);
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  redirect(`/admin/danger?notice=${deleteAccounts ? "reset-all-accounts" : "reset-all"}`);
}
