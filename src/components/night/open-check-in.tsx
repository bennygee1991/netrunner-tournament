"use client";

import { useActionState } from "react";
import { openNightAction } from "@/app/tonight-actions";
import { Card, CardTitle, Field, FormMessage, buttonStyles } from "@/components/ui";
import { initialFormState } from "@/lib/forms/state";

/** Organizer: "Night k of 4 · Next night not posted yet" plus a date and an Open check-in button. */
export function OpenCheckIn({ night, today }: { night: number; today: string }) {
  const [state, action, pending] = useActionState(openNightAction, initialFormState);
  return (
    <Card tone="magenta">
      <CardTitle>Night {night} of 4 · Next night not posted yet</CardTitle>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <form action={action} aria-busy={pending}>
        <Field
          label="Date"
          name="date"
          type="date"
          defaultValue={today}
          required
          error={state.fieldErrors?.date}
        />
        <details className="mb-4">
          <summary className="cursor-pointer font-mono text-sm text-cyan">
            Start time and venue (optional)
          </summary>
          <div className="mt-3">
            <Field label="Start time" name="startTime" type="time" error={state.fieldErrors?.startTime} />
            <Field label="Venue" name="venue" maxLength={120} error={state.fieldErrors?.venue} />
          </div>
        </details>
        <button type="submit" disabled={pending} className={`${buttonStyles.primary} w-full`}>
          {pending ? "Opening…" : "Open check-in"}
        </button>
      </form>
    </Card>
  );
}
