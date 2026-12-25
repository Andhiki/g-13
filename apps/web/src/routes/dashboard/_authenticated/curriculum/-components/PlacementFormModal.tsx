import { useState } from "react";
import type { Placement } from "@g13/domain/curricula";
import { AdminForm } from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { emptyPlacement, placementDraft, placementFromDraft } from "../-client/placement-draft";
import type { PlacementErrors } from "../-client/placement-draft";
import { PlacementFields } from "./PlacementFields";

/** Adds a placement to a course, or edits one when `placement` is set. */
export function PlacementForm({
  placement,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  placement: Placement | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (placement: Placement) => void;
}) {
  const [draft, setDraft] = useState(() =>
    placement ? placementDraft(placement) : emptyPlacement,
  );
  const [errors, setErrors] = useState<PlacementErrors>({});

  return (
    <AdminForm
      title={placement ? "Edit placement" : "Add placement"}
      submitLabel={placement ? "Save changes" : "Add placement"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const result = placementFromDraft(draft);
        if ("errors" in result) {
          setErrors(result.errors);
          return false;
        }
        onSubmit(result.placement);
      }}
    >
      <PlacementFields
        draft={draft}
        errors={errors}
        onChange={(next) => {
          setDraft(next);
          setErrors({});
        }}
      />
    </AdminForm>
  );
}
