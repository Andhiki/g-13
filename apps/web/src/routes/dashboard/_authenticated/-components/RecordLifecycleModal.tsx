import { ConfirmActionModal } from "./ConfirmActionModal";
import { ConfirmationChange } from "./ConfirmationChange";
import { RecordStatusBadge } from "./RecordStatusBadge";

/** Confirms deleting or restoring a soft-deleted record. */
export function RecordLifecycleModal({
  record,
  confirmation,
  deleteSummary,
  restoreSummary,
  isError,
  isPending,
  onClose,
  onConfirm,
}: {
  /** The record kind in the confirm button, such as "course". */
  record: string;
  confirmation: { input: { action: "delete" | "restore" }; label: string } | null;
  deleteSummary: string;
  restoreSummary: string;
  isError: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const deleting = confirmation?.input.action === "delete";
  return (
    <ConfirmActionModal
      open={confirmation !== null}
      destructive={deleting}
      title={deleting ? "Confirm delete" : "Confirm restore"}
      description={
        <>
          <strong className="text-text-strong-950">{confirmation?.label}</strong>.{" "}
          {deleting ? deleteSummary : restoreSummary}
        </>
      }
      confirmLabel={deleting ? `Delete ${record}` : `Restore ${record}`}
      error={isError ? "Update failed. Refresh and try again." : undefined}
      pending={isPending}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      {confirmation && (
        <ConfirmationChange
          from={<RecordStatusBadge deleted={!deleting} />}
          to={<RecordStatusBadge deleted={deleting} />}
        />
      )}
    </ConfirmActionModal>
  );
}
