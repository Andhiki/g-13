import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RiGroupLine } from "@remixicon/react";
import { canModerate } from "@g13/auth";
import { changeUserRole } from "@/server/users/handler";
import { userStatuses } from "@/server/users/schemas";
import type { AssignRoleInput, UserStatus } from "@/server/users/schemas";
import { Button } from "@/ui/button";
import { actionError } from "../-client/action-error";
import { loadAdminRoute } from "../-client/admin-query";
import { validateUserListSearch } from "../-client/search-params";
import { useAdminList } from "../-client/useAdminList";
import { useLinkedSelection } from "../-client/useLinkedSelection";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminListView } from "../-components/AdminListView";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { ConfirmActionModal } from "../-components/ConfirmActionModal";
import { ConfirmationChange } from "../-components/ConfirmationChange";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminUserQuery, adminUsersQuery } from "./-client/queries";
import { AdminUserRow, userTableColumns } from "./-components/AdminUserList";
import { roleOptions } from "./-components/role-options";
import type { AssignableRole } from "./-components/role-options";
import { UserAccessInspector } from "./-components/UserAccessInspector";

export const Route = createFileRoute("/dashboard/_authenticated/users/")({
  validateSearch: validateUserListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(adminUsersQuery()), {
      forbiddenTo: "/dashboard/lecturer-reviews",
    }),
  pendingComponent: DashboardRoutePending,
  component: AdminUsersPage,
});

const USER_EMPTY_DESCRIPTIONS: Record<UserStatus, string> = {
  all: "Accounts are created on a user's first GitHub sign-in. New accounts appear here until an admin assigns access.",
  pending: "New GitHub sign-ins wait here until an admin assigns an access role.",
  approved: "Accounts with an assigned dashboard role appear here.",
};

function RoleLabel({ role }: { role: AssignableRole }) {
  const option = roleOptions.find(({ value }) => value === role);
  if (!option) return null;
  return (
    <span className="flex items-center gap-1.5 text-label-sm font-semibold">
      <option.Icon aria-hidden="true" className="size-4 shrink-0" />
      {option.label}
    </span>
  );
}

function AdminUsersPage() {
  const initialData = Route.useLoaderData();
  const { identity } = initialData;
  const { user: linkedUserId } = Route.useSearch();
  const {
    status: userStatus,
    setStatus: setUserStatus,
    hasRows,
    listState,
    rows: visibleRows,
    pagination,
  } = useAdminList(
    userStatuses,
    "all",
    (nextOffset, nextStatus: UserStatus) => adminUsersQuery(nextOffset, nextStatus),
    initialData.hasRows,
  );
  const selection = useLinkedSelection({
    linkedId: linkedUserId,
    rows: visibleRows,
    listState,
    recordQuery: adminUserQuery,
    fallback: (rows) => rows.find((user) => !canModerate(user.role)) ?? rows[0],
  });
  const [confirmation, setConfirmation] = useState<{
    input: AssignRoleInput;
    label: string;
    from: AssignableRole;
  } | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: AssignRoleInput) => changeUserRole({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      setConfirmation(null);
    },
  });

  function confirmRole(input: AssignRoleInput, label: string) {
    if (!selection.selected) return;
    mutation.reset();
    setConfirmation({
      input,
      label,
      from: canModerate(selection.selected.role) ? selection.selected.role : "user",
    });
  }

  const switchStatus = (next: UserStatus) => {
    setUserStatus(next);
    selection.clearSelection();
  };

  return (
    <>
      <AdminPageHeader title="User access" />
      <AdminFilterBar
        ariaLabel="Account approval filters"
        tabs={userStatuses.map((value) => ({
          value,
          label:
            value === "all"
              ? "All accounts"
              : value === "pending"
                ? "Pending approval"
                : "Approved",
          has: value === "pending" && hasRows.pending,
        }))}
        activeTab={userStatus}
        onTabChange={switchStatus}
        detailsToggle={selection.detailsToggle}
      />
      <AdminListView
        inspectorTitle="Account details"
        {...selection.inspector}
        details={
          selection.selected && (
            <UserAccessInspector
              key={selection.selected.id}
              user={selection.selected}
              identityId={identity.id}
              onAssign={confirmRole}
            />
          )
        }
        {...listState}
        errorMessage="Could not load accounts. Try again or sign in again."
        pagination={{ ...pagination, label: "accounts" }}
        columns={userTableColumns}
        header={
          <>
            <span>Account</span>
            <span className="text-center">Joined</span>
            <span className="text-center">Role</span>
          </>
        }
        isEmpty={visibleRows.length === 0}
        emptyState={{
          icon: <RiGroupLine />,
          title: userStatus === "all" ? "No accounts yet" : `No ${userStatus} accounts`,
          description: USER_EMPTY_DESCRIPTIONS[userStatus],
          action:
            userStatus !== "all" && hasRows.all ? (
              <Button.Root
                size="small"
                variant="neutral"
                mode="stroke"
                onClick={() => switchStatus("all")}
              >
                View all accounts
              </Button.Root>
            ) : undefined,
        }}
      >
        {visibleRows.map((user) => (
          <AdminUserRow
            key={user.id}
            user={user}
            isSelf={user.id === identity.id}
            selected={selection.selected?.id === user.id}
            onSelect={() => selection.select(user.id)}
          />
        ))}
      </AdminListView>
      <ConfirmActionModal
        open={confirmation !== null}
        destructive={confirmation?.input.role === "user"}
        title={confirmation?.input.role === "user" ? "Revoke access" : "Confirm role change"}
        description={
          <>
            <strong className="text-text-strong-950">{confirmation?.label}</strong>. Access updates
            on their next request.
          </>
        }
        confirmLabel={confirmation?.input.role === "user" ? "Revoke access" : "Save role"}
        error={
          mutation.isError
            ? actionError(mutation.error, "Could not update the role.", {
                NOT_FOUND: "This account no longer exists.",
              })
            : undefined
        }
        pending={mutation.isPending}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation) mutation.mutate(confirmation.input);
        }}
      >
        {confirmation && (
          <ConfirmationChange
            from={<RoleLabel role={confirmation.from} />}
            to={<RoleLabel role={confirmation.input.role} />}
          />
        )}
      </ConfirmActionModal>
    </>
  );
}
