import {
  AdminInspectorActions,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { RiDeleteBinLine, RiEditLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import { formatAbsoluteTime, formatRelativeTime } from "@/date-format";
import { Typography } from "@/ui/typography";
import { resolveAnnouncementStatus } from "@/server/announcements/schedule";
import type { AnnouncementLifecycleInput } from "@/server/announcements/schemas";
import { AnnouncementStatusBadge } from "./AdminAnnouncementRow";
import type { AdminAnnouncement } from "./AdminAnnouncementRow";

function AnnouncementInspectorFooter({
  announcement,
  enabled,
  label,
  onEdit,
  onLifecycle,
}: {
  announcement: AdminAnnouncement;
  enabled: boolean;
  label: string;
  onEdit: (announcement: AdminAnnouncement) => void;
  onLifecycle: (input: AnnouncementLifecycleInput, label: string) => void;
}) {
  const lifecycle = (action: AnnouncementLifecycleInput["action"]) => () =>
    onLifecycle({ announcementId: announcement.id, action }, label);
  return (
    <AdminInspectorActions
      actions={[
        { label: "Edit", Icon: RiEditLine, tone: "neutral", onClick: () => onEdit(announcement) },
        enabled
          ? { label: "Disable", Icon: RiEyeOffLine, tone: "neutral", onClick: lifecycle("disable") }
          : { label: "Enable", Icon: RiEyeLine, tone: "primary", onClick: lifecycle("enable") },
        { label: "Delete", Icon: RiDeleteBinLine, tone: "error", onClick: lifecycle("delete") },
      ]}
    />
  );
}

function AnnouncementInspectorMeta({
  announcement,
  enabled,
}: {
  announcement: AdminAnnouncement;
  enabled: boolean;
}) {
  const expiresTitle = announcement.endsAt
    ? formatAbsoluteTime(announcement.endsAt.getTime(), "en")
    : undefined;
  const expiresLabel = announcement.endsAt
    ? formatRelativeTime(announcement.endsAt.getTime(), "en")
    : "Never";
  const countdownTitle = announcement.countdownAt
    ? formatAbsoluteTime(announcement.countdownAt.getTime(), "en")
    : undefined;

  return (
    <AdminInspectorMeta>
      <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
        {announcement.id}
      </AdminInspectorMetaRow>
      <AdminInspectorMetaRow label="Enabled" valueClassName="tabular-nums">
        {enabled ? "Yes" : "No"}
      </AdminInspectorMetaRow>
      <AdminInspectorMetaRow
        label="Starts"
        valueClassName="tabular-nums"
        title={formatAbsoluteTime(announcement.startsAt.getTime(), "en")}
      >
        {formatRelativeTime(announcement.startsAt.getTime(), "en")}
      </AdminInspectorMetaRow>
      <AdminInspectorMetaRow label="Expires" valueClassName="tabular-nums" title={expiresTitle}>
        {expiresLabel}
      </AdminInspectorMetaRow>
      <AdminInspectorMetaRow label="Countdown" valueClassName="tabular-nums" title={countdownTitle}>
        {announcement.countdownAt
          ? formatRelativeTime(announcement.countdownAt.getTime(), "en")
          : "None"}
      </AdminInspectorMetaRow>
      <AdminInspectorMetaRow label="CTA" valueClassName="break-all">
        {announcement.ctaHref ?? "—"}
      </AdminInspectorMetaRow>
      {announcement.ctaHref && (
        <AdminInspectorMetaRow label="CTA label" valueClassName="break-words">
          {announcement.ctaLabelId || announcement.ctaLabelEn || "Default"}
        </AdminInspectorMetaRow>
      )}
      <AdminInspectorMetaRow
        label="Updated"
        valueClassName="tabular-nums"
        title={formatAbsoluteTime(announcement.updatedAt.getTime(), "en")}
      >
        {formatRelativeTime(announcement.updatedAt.getTime(), "en")}
      </AdminInspectorMetaRow>
    </AdminInspectorMeta>
  );
}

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
  const enabled = announcement.enabled;

  return (
    <AdminInspectorPanel
      title="Announcement details"
      ariaLabel="Selected announcement details"
      footer={
        <AnnouncementInspectorFooter
          announcement={announcement}
          enabled={enabled}
          label={label}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      }
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <Typography as="h2" variant="label" className="min-w-0 break-words">
            {announcement.titleId}
          </Typography>
          <AnnouncementStatusBadge status={status} />
        </div>
        <Typography variant="caption" color="muted" className="mt-1 block break-words">
          {announcement.titleEn}
        </Typography>
      </div>
      <div className="space-y-2">
        <Typography variant="caption" color="muted" className="block break-words">
          {announcement.bodyId}
        </Typography>
        <Typography variant="caption" color="muted" className="block break-words">
          {announcement.bodyEn}
        </Typography>
      </div>
      <AnnouncementInspectorMeta announcement={announcement} enabled={enabled} />
    </AdminInspectorPanel>
  );
}
