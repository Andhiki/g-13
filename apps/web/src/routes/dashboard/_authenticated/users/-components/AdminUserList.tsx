import { canModerate } from "@g13/auth";
import { formatMonthYear } from "@/date-format";
import {
  AdminTableInspectButton,
  AdminTableMeta,
  AdminTableRow,
} from "@/routes/dashboard/_authenticated/-components/AdminTable";
import type { loadAdminUsers } from "@/server/users/handler";
import { Badge } from "@/ui/badge";
import { Typography } from "@/ui/typography";
import { AccountAvatar } from "./AccountAvatar";

export const userTableColumns = "lg:grid-cols-[minmax(0,1fr)_104px_120px]";

export type AdminUser = Awaited<ReturnType<typeof loadAdminUsers>>["rows"][number];

export function AdminUserRow({
  user,
  isSelf,
  selected,
  onSelect,
}: {
  user: AdminUser;
  isSelf: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const approved = canModerate(user.role);
  const joined = formatMonthYear(user.createdAt, "en");
  const summary = `${user.email} · ${joined}`;
  return (
    <AdminTableRow
      selected={selected}
      onSelect={onSelect}
      className={`grid-cols-[minmax(0,1fr)_auto] ${userTableColumns}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AccountAvatar name={user.name} image={user.image} />
        <div className="min-w-0">
          <AdminTableInspectButton
            as="p"
            ariaLabel={`Inspect account ${user.name}`}
            selected={selected}
            onSelect={onSelect}
            className="truncate"
          >
            {user.name}
          </AdminTableInspectButton>
          <Typography variant="caption" color="muted" className="hidden truncate lg:block">
            {user.email}
          </Typography>
          <AdminTableMeta>
            <span className="truncate" title={summary}>
              {summary}
            </span>
          </AdminTableMeta>
        </div>
      </div>
      <Typography
        variant="caption"
        color="strong"
        className="hidden text-center tabular-nums lg:block"
      >
        {joined}
      </Typography>
      <div className="flex justify-end max-lg:self-start lg:justify-center">
        <Badge.Root
          size="medium"
          variant={approved ? "light" : "warning"}
          className="justify-center"
        >
          <span className="capitalize">{approved ? user.role : "Pending"}</span>
          {approved && isSelf && (
            <>
              <span aria-hidden="true">·</span>
              <span>You</span>
            </>
          )}
        </Badge.Root>
      </div>
    </AdminTableRow>
  );
}
