import { RiDeleteBinLine, RiEditLine, RiRestartLine } from "@remixicon/react";
import { AdminInspectorActions } from "./AdminInspector";
import { AdminTableAction } from "./AdminTable";

export function CatalogRowActions({
  deleted,
  onEdit,
  onDelete,
  onRestore,
}: {
  deleted: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
}) {
  return (
    <div className="hidden items-center justify-end gap-1 lg:flex">
      {!deleted ? (
        <>
          <AdminTableAction label="Edit" onClick={onEdit}>
            <RiEditLine aria-hidden="true" className="size-3.5" />
          </AdminTableAction>
          <AdminTableAction label="Delete" variant="error" onClick={onDelete}>
            <RiDeleteBinLine aria-hidden="true" className="size-3.5" />
          </AdminTableAction>
        </>
      ) : (
        <AdminTableAction label="Restore" onClick={onRestore}>
          <RiRestartLine aria-hidden="true" className="size-3.5" />
        </AdminTableAction>
      )}
    </div>
  );
}

export function CatalogInspectorActions({
  deleted,
  restoreLabel,
  onEdit,
  onDelete,
  onRestore,
}: {
  deleted: boolean;
  restoreLabel: string;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
}) {
  return (
    <AdminInspectorActions
      actions={
        deleted
          ? [{ label: restoreLabel, Icon: RiRestartLine, tone: "primary", onClick: onRestore }]
          : [
              { label: "Edit", Icon: RiEditLine, tone: "neutral", onClick: onEdit },
              { label: "Delete", Icon: RiDeleteBinLine, tone: "error", onClick: onDelete },
            ]
      }
    />
  );
}
