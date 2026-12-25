import {
  AdminInspectorActions,
  AdminInspectorHeader,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
  AdminInspectorTimeRow,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { EnumBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import { RiDeleteBinLine, RiEditLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import { Typography } from "@/ui/typography";
import { resolveAnnouncementStatus } from "@/server/announcements/schedule";
import type { AnnouncementLifecycleInput } from "@/server/announcements/schemas";
import { announcementStatusAppearance } from "../-shared/status";
import type { AdminAnnouncement } from "./AdminAnnouncementRow";

export function AnnouncementInspector({
  announcement,
  onEdit,
  onLifecycle,
}: {
  announcement: AdminAnnouncement;
  onEdit: (announcement: AdminAnnouncement) => void;
  onLifecycle: (input: AnnouncementLifecycleInput, label: string) => void;
}) {
  const status = resolveAnnouncementStatus(announcement);
  const label = announcement.titleId;
  const lifecycle = (action: AnnouncementLifecycleInput["action"]) => () =>
    onLifecycle({ announcementId: announcement.id, action }, label);

  return (
    <AdminInspectorPanel
      title="Announcement details"
      ariaLabel="Selected announcement details"
      footer={
        <AdminInspectorActions
          actions={[
            {
              label: "Edit",
              Icon: RiEditLine,
              tone: "neutral",
              onClick: () => onEdit(announcement),
            },
            announcement.enabled
              ? {
                  label: "Disable",
                  Icon: RiEyeOffLine,
                  tone: "neutral",
                  onClick: lifecycle("disable"),
                }
              : { label: "Enable", Icon: RiEyeLine, tone: "primary", onClick: lifecycle("enable") },
            { label: "Delete", Icon: RiDeleteBinLine, tone: "error", onClick: lifecycle("delete") },
          ]}
        />
      }
    >
      <AdminInspectorHeader
        title={announcement.titleId}
        subtitle={announcement.titleEn}
        badge={<EnumBadge appearance={announcementStatusAppearance[status]} />}
      />
      <div className="space-y-2">
        <Typography variant="caption" color="muted" className="block break-words">
          {announcement.bodyId}
        </Typography>
        <Typography variant="caption" color="muted" className="block break-words">
          {announcement.bodyEn}
        </Typography>
      </div>
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
          {announcement.id}
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="Enabled" valueClassName="tabular-nums">
          {announcement.enabled ? "Yes" : "No"}
        </AdminInspectorMetaRow>
        <AdminInspectorTimeRow label="Starts" date={announcement.startsAt} />
        <AdminInspectorTimeRow label="Expires" date={announcement.endsAt} empty="Never" />
        <AdminInspectorTimeRow label="Countdown" date={announcement.countdownAt} empty="None" />
        <AdminInspectorMetaRow label="CTA" valueClassName="break-all">
          {announcement.ctaHref ?? "—"}
        </AdminInspectorMetaRow>
        {announcement.ctaHref && (
          <AdminInspectorMetaRow label="CTA label" valueClassName="break-words">
            {announcement.ctaLabelId || announcement.ctaLabelEn || "Default"}
          </AdminInspectorMetaRow>
        )}
        <AdminInspectorTimeRow label="Updated" date={announcement.updatedAt} />
      </AdminInspectorMeta>
    </AdminInspectorPanel>
  );
}
