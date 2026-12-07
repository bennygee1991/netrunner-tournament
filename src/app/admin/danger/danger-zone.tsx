"use client";

import { TypedConfirmForm } from "@/components/typed-confirm";
import { Card, CardTitle } from "@/components/ui";
import { resetAllAction } from "./actions";

export function ResetAllCard() {
  return (
    <Card tone="danger">
      <CardTitle>Reset everything</CardTitle>
      <p className="mb-3 text-sm text-muted">
        Wipes every season, night, result, past season, trophy and sign-up. This cannot be undone. The audit
        log is kept. Download a backup first.
      </p>
      <TypedConfirmForm
        id="reset-all"
        action={resetAllAction}
        phrase="RESET"
        label="Type RESET to unlock"
        buttonText="Wipe all data"
      >
        <label className="mb-4 flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="deleteAccounts" className="size-5 accent-danger" />
          Also delete all player accounts (admin accounts are kept)
        </label>
      </TypedConfirmForm>
    </Card>
  );
}
