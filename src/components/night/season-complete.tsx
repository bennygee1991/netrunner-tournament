import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Card, CardTitle } from "@/components/ui";
import { endSeasonAction } from "@/app/tonight-actions";

/**
 * Organizer: end the season and start the next one. Two taps; audited. After night 4 it is
 * "Start Season N+1"; mid-season it is "End season now".
 */
export function EndSeasonCard({
  seasonId,
  seasonName,
  nextName,
  complete,
}: {
  seasonId: string;
  seasonName: string;
  nextName: string;
  complete: boolean;
}) {
  return (
    <Card tone="warn">
      <CardTitle>{complete ? `${seasonName} is complete` : "End the season early"}</CardTitle>
      <p className="mb-3 text-sm text-muted">
        {complete
          ? "The board is frozen into the Hall of Fame, the podium gets trophies, and the next season starts."
          : "This freezes the board into the Hall of Fame and starts the next season. It can't be undone."}
      </p>
      <ActionForm action={endSeasonAction} fields={{ seasonId }}>
        <ConfirmSubmit className="w-full">{complete ? `Start ${nextName}` : "End season now"}</ConfirmSubmit>
      </ActionForm>
    </Card>
  );
}
