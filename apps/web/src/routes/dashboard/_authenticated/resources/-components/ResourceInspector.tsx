import {
  AdminInspectorHeader,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
  AdminInspectorTimeRow,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { CatalogInspectorActions } from "@/routes/dashboard/_authenticated/-components/CatalogLifecycleActions";
import { RecordStatusBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import { Typography } from "@/ui/typography";
import type { ResourceLifecycleInput } from "@/server/resources/schemas";
import type { AdminResource } from "./AdminResourceRow";

export function ResourceInspector({
  resource,
  onEdit,
  onLifecycle,
}: {
  resource: AdminResource;
  onEdit: (resource: AdminResource) => void;
  onLifecycle: (input: ResourceLifecycleInput, label: string) => void;
}) {
  const deleted = resource.deletedAt !== null;
  const label = resource.titleId;

  return (
    <AdminInspectorPanel
      title="Resource details"
      ariaLabel="Selected learning resource details"
      footer={
        <CatalogInspectorActions
          deleted={deleted}
          restoreLabel="Restore resource"
          onEdit={() => onEdit(resource)}
          onDelete={() => onLifecycle({ resourceId: resource.id, action: "delete" }, label)}
          onRestore={() => onLifecycle({ resourceId: resource.id, action: "restore" }, label)}
        />
      }
    >
      <AdminInspectorHeader
        title={resource.titleId}
        subtitle={resource.titleEn}
        badge={<RecordStatusBadge deleted={deleted} />}
      />
      <div className="space-y-2">
        <Typography variant="caption" color="muted" className="block break-words">
          {resource.descriptionId}
        </Typography>
        <Typography variant="caption" color="muted" className="block break-words">
          {resource.descriptionEn}
        </Typography>
      </div>
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
          {resource.id}
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="Link" valueClassName="break-all">
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:underline"
          >
            {resource.url}
          </a>
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="Order" valueClassName="tabular-nums">
          {resource.sortOrder}
        </AdminInspectorMetaRow>
        <AdminInspectorTimeRow label="Updated" date={resource.updatedAt} />
        {resource.deletedAt && <AdminInspectorTimeRow label="Deleted" date={resource.deletedAt} />}
      </AdminInspectorMeta>
    </AdminInspectorPanel>
  );
}
