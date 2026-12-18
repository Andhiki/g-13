import { RiDeleteBinLine, RiEditLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import {
  AdminTableAction,
  AdminTableInspectButton,
  AdminTableMeta,
  AdminTableRow,
} from "@/routes/dashboard/_authenticated/-components/AdminTable";
import { Badge } from "@/ui/badge";
import { Typography } from "@/ui/typography";
import { formatAbsoluteTime } from "@/date-format";
import type { loadAdminAnnouncements } from "@/server/announcements/handler";
import { resolveAnnouncementStatus } from "@/server/announcements/schedule";
import type { AnnouncementStatus } from "@/server/announcements/schedule";
import { announcementStatusLabel } from "../-shared/status";
import { createSearchHighlight } from "../../-client/search-highlight";
import { announcementSearchFields } from "@/server/announcements/schemas";
import type { AnnouncementLifecycleInput } from "@/server/announcements/schemas";

const Highlight = createSearchHighlight(announcementSearchFields);

export const announcementTableColumns = "lg:grid-cols-[minmax(0,1fr)_200px_110px_176px]";

export type AdminAnnouncement = Awaited<ReturnType<typeof loadAdminAnnouncements>>["rows"][number];

const statusBadgeVariants = {
  live: "success",
  scheduled: "information",
  expired: "light",
  disabled: "light",
} as const satisfies Record<AnnouncementStatus, "success" | "information" | "light">;

export function AnnouncementStatusBadge({ status }: { status: AnnouncementStatus }) {
  return (
    <Badge.Root size="medium" variant={statusBadgeVariants[status]} className="shrink-0">
      {announcementStatusLabel(status)}
    </Badge.Root>
  );
}

export function AdminAnnouncementRow({
  announcement,
  selected,
  onSelect,
  onEdit,
  onLifecycle,
}: {
  announcement: AdminAnnouncement;
  selected: boolean;
  onSelect: () => void;
  onEdit: (announcement: AdminAnnouncement) => void;
  onLifecycle: (input: AnnouncementLifecycleInput, label: string) => void;
}) {
  const label = announcement.titleId;
  const start = formatAbsoluteTime(announcement.startsAt.getTime(), "en");
  const expiry =
    announcement.endsAt === null
      ? "No expiry"
      : `→ ${formatAbsoluteTime(announcement.endsAt.getTime(), "en")}`;
  const countdown =
    announcement.countdownAt === null
      ? null
      : `Countdown · ${formatAbsoluteTime(announcement.countdownAt.getTime(), "en")}`;
  const schedule = [start, expiry, countdown].filter(Boolean).join(" · ");
  const summary = `${schedule} · ${announcement.titleEn}`;

  return (
    <AdminTableRow
      selected={selected}
      onSelect={onSelect}
      className={`${announcementTableColumns} lg:items-center`}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2 lg:block">
          <AdminTableInspectButton
            ariaLabel={`Inspect ${label}`}
            selected={selected}
            onSelect={onSelect}
          >
            <Highlight field="titleId">{announcement.titleId}</Highlight>
          </AdminTableInspectButton>
          <div className="lg:hidden">
            <AnnouncementStatusBadge status={resolveAnnouncementStatus(announcement)} />
          </div>
        </div>
        <Typography variant="caption" color="muted" className="mt-0.5 hidden truncate lg:block">
          <Highlight field="titleEn">{announcement.titleEn}</Highlight>
        </Typography>
        <AdminTableMeta>
          <span className="truncate" title={summary}>
            {schedule} · <Highlight field="titleEn">{announcement.titleEn}</Highlight>
          </span>
        </AdminTableMeta>
      </div>

      <div className="hidden min-w-0 lg:block">
        <Typography variant="caption" color="strong" className="block">
          {start}
        </Typography>
        <Typography variant="caption" color="muted" className="mt-0.5 block">
          {expiry}
        </Typography>
        {countdown && (
          <Typography variant="caption" color="muted" className="mt-0.5 block">
            {countdown}
          </Typography>
        )}
      </div>

      <div className="hidden lg:block">
        <AnnouncementStatusBadge status={resolveAnnouncementStatus(announcement)} />
      </div>

      <div className="hidden items-center justify-end gap-1 lg:flex">
        <AdminTableAction label="Edit" variant="neutral" onClick={() => onEdit(announcement)}>
          <RiEditLine aria-hidden="true" className="size-3.5" />
        </AdminTableAction>
        {announcement.enabled ? (
          <AdminTableAction
            label="Disable"
            variant="neutral"
            onClick={() =>
              onLifecycle({ announcementId: announcement.id, action: "disable" }, label)
            }
          >
            <RiEyeOffLine aria-hidden="true" className="size-3.5" />
          </AdminTableAction>
        ) : (
          <AdminTableAction
            label="Enable"
            variant="neutral"
            onClick={() =>
              onLifecycle({ announcementId: announcement.id, action: "enable" }, label)
            }
          >
            <RiEyeLine aria-hidden="true" className="size-3.5" />
          </AdminTableAction>
        )}
        <AdminTableAction
          label="Delete"
          variant="error"
          onClick={() => onLifecycle({ announcementId: announcement.id, action: "delete" }, label)}
        >
          <RiDeleteBinLine aria-hidden="true" className="size-3.5" />
        </AdminTableAction>
      </div>
    </AdminTableRow>
  );
}
