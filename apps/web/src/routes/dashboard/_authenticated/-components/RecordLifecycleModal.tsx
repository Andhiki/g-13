import { ConfirmActionModal } from "./ConfirmActionModal";
import { ConfirmationChange } from "./ConfirmationChange";
import { RecordStatusBadge } from "./EnumBadge";

/** Confirms deleting or restoring a soft-deleted record. */
export function RecordLifecycleModal({
  record,
  confirmation,
  deleteSummary,
  restoreSummary,
  error,
  isPending,
  onClose,
  onConfirm,
}: {
  /** The record kind in the confirm button, such as "course". */
  record: string;
  confirmation: { input: { action: "delete" | "restore" }; label: string } | null;
  deleteSummary: string;
  restoreSummary: string;
  error: string | undefined;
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
      error={error}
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
