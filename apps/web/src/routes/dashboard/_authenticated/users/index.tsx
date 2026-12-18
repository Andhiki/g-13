import { RiGroupLine } from "@remixicon/react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { canModerate } from "@g13/auth";
import { changeUserRole } from "@/server/users/handler";
import type { loadAdminUsers } from "@/server/users/handler";
import { adminUsersQuery } from "./-client/queries";
import { userStatuses } from "@/server/users/schemas";
import type { AssignRoleInput, UserStatus } from "@/server/users/schemas";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { useAdminLayout } from "../-components/AdminLayoutContext";
import { AdminInspectorLayout, desktopInspectorQuery } from "../-components/AdminInspector";
import { AdminPageHeader, DetailsToggleButton } from "../-components/AdminPageHeader";
import { AdminPagination } from "../-components/AdminPagination";
import { ConfirmationChange } from "../-components/ConfirmationChange";
import { DashboardEmptyState } from "../-components/DashboardEmptyState";
import { DashboardPending, DashboardRoutePending } from "../-components/DashboardPending";
import { ConfirmActionModal } from "../-components/ConfirmActionModal";
import { AdminUserList } from "./-components/AdminUserList";
import { roleOptions } from "./-components/role-options";
import type { AssignableRole } from "./-components/role-options";
import { UserAccessInspector } from "./-components/UserAccessInspector";
import { failureCode } from "@/server/http-failure";

export const Route = createFileRoute("/dashboard/_authenticated/users/")({
  loader: async ({ context }) => {
    try {
      return await context.queryClient.fetchQuery(adminUsersQuery());
    } catch (error) {
      if (failureCode(error) === "UNAUTHENTICATED") throw redirect({ to: "/dashboard/login" });
      if (failureCode(error) === "FORBIDDEN") throw redirect({ to: "/dashboard/lecturer-reviews" });
      throw error;
    }
  },
  pendingComponent: DashboardRoutePending,
  component: AdminUsersPage,
});

const USER_EMPTY_DESCRIPTIONS: Record<UserStatus, string> = {
  all: "AchasRows are created on a user's first GitHub sign-in. New achasRows appear here until an admin assigns access.",
  pending: "New GitHub sign-ins wait here until an admin assigns an access role.",
  approved: "AchasRows with an assigned dashboard role appear here.",
};

function UsersTableBody({
  users,
  visibleRows,
  userStatus,
  allHasRows,
  identityId,
  selectedUserId,
  onSelectUser,
  onShowAll,
}: {
  users: { isError: boolean; isPending: boolean };
  visibleRows: Awaited<ReturnType<typeof loadAdminUsers>>["rows"];
  userStatus: UserStatus;
  allHasRows: boolean;
  identityId: string;
  selectedUserId?: string;
  onSelectUser: (id: string) => void;
  onShowAll: () => void;
}) {
  if (users.isError) {
    return (
      <div className="p-4">
        <Typography role="alert">Could not load achasRows. Refresh or sign in again.</Typography>
      </div>
    );
  }
  if (users.isPending) return <DashboardPending />;
  return (
    <>
      <AdminUserList
        users={visibleRows}
        identityId={identityId}
        selectedId={selectedUserId}
        onSelect={onSelectUser}
      />
      {visibleRows.length === 0 && (
        <DashboardEmptyState
          icon={<RiGroupLine />}
          title={userStatus === "all" ? "No achasRows yet" : `No ${userStatus} achasRows`}
          description={USER_EMPTY_DESCRIPTIONS[userStatus]}
          action={
            userStatus !== "all" && allHasRows ? (
              <Button.Root size="small" variant="neutral" mode="stroke" onClick={onShowAll}>
                View all achasRows
              </Button.Root>
            ) : undefined
          }
        />
      )}
    </>
  );
}

function UsersContent({
  users,
  visibleRows,
  count,
  offset,
  hasNext,
  userStatus,
  allHasRows,
  identityId,
  selectedUser,
  detailsVisible,
  mobileDetailsOpen,
  onMobileDetailsOpenChange,
  onPreviousPage,
  onNextPage,
  onSelectUser,
  onShowAll,
  onAssignRole,
}: {
  users: { isError: boolean; isPending: boolean };
  visibleRows: Awaited<ReturnType<typeof loadAdminUsers>>["rows"];
  count: number;
  offset: number;
  hasNext: boolean;
  userStatus: UserStatus;
  allHasRows: boolean;
  identityId: string;
  selectedUser: Awaited<ReturnType<typeof loadAdminUsers>>["rows"][number] | undefined;
  detailsVisible: boolean;
  mobileDetailsOpen: boolean;
  onMobileDetailsOpenChange: (open: boolean) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onSelectUser: (id: string) => void;
  onShowAll: () => void;
  onAssignRole: (input: AssignRoleInput, label: string) => void;
}) {
  return (
    <AdminInspectorLayout
      title="Account details"
      desktopOpen={detailsVisible}
      pending={users.isPending}
      mobileOpen={mobileDetailsOpen}
      onMobileOpenChange={onMobileDetailsOpenChange}
      details={
        selectedUser &&
        !users.isPending &&
        !users.isError && (
          <UserAccessInspector
            key={selectedUser.id}
            user={selectedUser}
            identityId={identityId}
            onAssign={onAssignRole}
          />
        )
      }
    >
      {!users.isPending && !users.isError && (
        <AdminPagination
          count={count}
          offset={offset}
          label="achasRows"
          hasNext={hasNext}
          onPrevious={onPreviousPage}
          onNext={onNextPage}
        />
      )}
      <div
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-white-0 ${count === 0 ? "flex flex-col" : ""}`}
      >
        <UsersTableBody
          users={users}
          visibleRows={visibleRows}
          userStatus={userStatus}
          allHasRows={allHasRows}
          identityId={identityId}
          selectedUserId={selectedUser?.id}
          onSelectUser={onSelectUser}
          onShowAll={onShowAll}
        />
      </div>
    </AdminInspectorLayout>
  );
}

function UsersConfirmationModal({
  confirmation,
  isError,
  isPending,
  onClose,
  onConfirm,
}: {
  confirmation: { input: AssignRoleInput; label: string; from: AssignableRole } | null;
  isError: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmActionModal
      open={confirmation !== null}
      destructive={confirmation?.input.role === "user"}
      title={confirmation?.input.role === "user" ? "Revoke access" : "Confirm role change"}
      description={
        <>
          <strong className="text-text-strong-950">{confirmation?.label}</strong>. Access updates on
          their next request.
        </>
      }
      confirmLabel={confirmation?.input.role === "user" ? "Revoke access" : "Save role"}
      error={isError ? "Update failed. Refresh and try again." : undefined}
      pending={isPending}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      {confirmation && (
        <ConfirmationChange
          from={<RoleLabel role={confirmation.from} />}
          to={<RoleLabel role={confirmation.input.role} />}
        />
      )}
    </ConfirmActionModal>
  );
}

function AdminUsersPage() {
  const initialData = Route.useLoaderData();
  const { identity } = initialData;
  const { detailsOpen, setDetailsOpen } = useAdminLayout();
  const [offset, setOffset] = useState(0);
  const [userStatus, setUserStatus] = useState<UserStatus>("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    input: AssignRoleInput;
    label: string;
    from: AssignableRole;
  } | null>(null);
  const queryClient = useQueryClient();
  const users = useQuery(adminUsersQuery(offset, userStatus));
  const hasRows = users.data?.hasRows ?? initialData.hasRows;
  const userRows = users.data?.rows ?? [];
  const visibleRows = userRows.slice(0, 50);
  const count = visibleRows.length;
  // The server returns one row past the page, which is what proves a next page.
  const hasNext = userRows.length > 50;
  const selectedUser =
    visibleRows.find((user) => user.id === selectedUserId) ??
    visibleRows.find((user) => !canModerate(user.role)) ??
    visibleRows[0];
  const detailsVisible = detailsOpen && !users.isError && (users.isPending || !!selectedUser);
  const mutation = useMutation({
    mutationFn: (input: AssignRoleInput) => changeUserRole({ data: input }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["lecturer-reviews"] }),
      ]);
      setConfirmation(null);
    },
  });

  function confirmRole(input: AssignRoleInput, label: string) {
    if (!selectedUser) return;
    mutation.reset();
    setConfirmation({
      input,
      label,
      from: canModerate(selectedUser.role) ? selectedUser.role : "user",
    });
  }

  return (
    <>
      <AdminPageHeader title="User access" />
      <AdminFilterBar
        ariaLabel="Account approval filters"
        tabs={userStatuses.map((value) => ({
          value,
          label:
            value === "all"
              ? "All achasRows"
              : value === "pending"
                ? "Pending approval"
                : "Approved",
          has: hasRows[value],
        }))}
        activeTab={userStatus}
        onTabChange={(value) => {
          setUserStatus(value);
          setOffset(0);
          setSelectedUserId(null);
        }}
      >
        <DetailsToggleButton
          available={users.isPending || !!selectedUser}
          visible={detailsVisible}
          onToggle={() => setDetailsOpen((open) => !open)}
        />
      </AdminFilterBar>
      <UsersContent
        users={users}
        visibleRows={visibleRows}
        count={count}
        offset={offset}
        hasNext={hasNext}
        userStatus={userStatus}
        allHasRows={hasRows.all}
        identityId={identity.id}
        selectedUser={selectedUser}
        detailsVisible={detailsVisible}
        mobileDetailsOpen={mobileDetailsOpen}
        onMobileDetailsOpenChange={setMobileDetailsOpen}
        onPreviousPage={() => setOffset((current) => Math.max(0, current - 50))}
        onNextPage={() => setOffset((current) => current + 50)}
        onSelectUser={(id) => {
          setSelectedUserId(id);
          setDetailsOpen(true);
          setMobileDetailsOpen(!window.matchMedia(desktopInspectorQuery).matches);
        }}
        onShowAll={() => {
          setUserStatus("all");
          setOffset(0);
        }}
        onAssignRole={confirmRole}
      />
      <UsersConfirmationModal
        confirmation={confirmation}
        isError={mutation.isError}
        isPending={mutation.isPending}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation) mutation.mutate(confirmation.input);
        }}
      />
    </>
  );
}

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
