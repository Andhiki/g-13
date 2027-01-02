import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RiMegaphoneLine } from "@remixicon/react";
import type { AnnouncementId } from "@g13/domain/announcements";
import { formatAbsoluteTime } from "@/date-format";
import type { AnnouncementConflict } from "@/server/announcements/errors";
import {
  changeAdminAnnouncementLifecycle,
  createAdminAnnouncement,
  updateAdminAnnouncement,
} from "@/server/announcements/handler";
import { resolveAnnouncementStatus } from "@/server/announcements/schedule";
import { announcementStatuses } from "@/server/announcements/schemas";
import type {
  AnnouncementFields,
  AnnouncementLifecycleInput,
  AnnouncementStatus,
} from "@/server/announcements/schemas";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { Typography } from "@/ui/typography";
import { actionError, alreadyChanged } from "../-client/action-error";
import { loadAdminRoute } from "../-client/admin-query";
import { validateAdminListSearch } from "../-client/search-params";
import { useAdminList } from "../-client/useAdminList";
import { useAdminSelection } from "../-client/useAdminSelection";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminListView } from "../-components/AdminListView";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { ConfirmActionModal } from "../-components/ConfirmActionModal";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminAnnouncementsQuery } from "./-client/queries";
import { AdminAnnouncementRow, announcementTableColumns } from "./-components/AdminAnnouncementRow";
import type { AdminAnnouncement } from "./-components/AdminAnnouncementRow";
import { AnnouncementFormModal } from "./-components/AnnouncementFormModal";
import { AnnouncementInspector } from "./-components/AnnouncementInspector";
import { announcementStatusAppearance } from "./-shared/status";

const emptyStateCopy: Record<AnnouncementStatus, { title: string; description: string }> = {
  live: {
    title: "No live announcements",
    description:
      "Announcements shown above the navbar are managed here. Add one to tell visitors about new features or schedule changes.",
  },
  scheduled: {
    title: "No scheduled announcements",
    description: "Announcements with a future start date appear here until they go live.",
  },
  expired: {
    title: "No expired announcements",
    description: "Announcements whose expiry date has passed are kept here for reference.",
  },
  disabled: {
    title: "No disabled announcements",
    description:
      "Disabled announcements are hidden from the site while keeping their content and schedule for later.",
  },
};

const CONFIRM_COPY: Record<
  AnnouncementLifecycleInput["action"],
  { title: string; description: string; confirmLabel: string }
> = {
  delete: {
    title: "Confirm delete",
    description: "This permanently removes the announcement from the site and the admin list.",
    confirmLabel: "Delete announcement",
  },
  disable: {
    title: "Confirm disable",
    description:
      "This hides the announcement from the site while keeping its content and schedule, so you can re-enable it later.",
    confirmLabel: "Disable announcement",
  },
  enable: {
    title: "Confirm enable",
    description:
      "This makes the announcement eligible to appear above the navbar within its schedule.",
    confirmLabel: "Enable announcement",
  },
};

export const Route = createFileRoute("/dashboard/_authenticated/announcements/")({
  validateSearch: validateAdminListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(adminAnnouncementsQuery()), {
      forbiddenTo: "/dashboard/lecturer-reviews",
    }),
  pendingComponent: DashboardRoutePending,
  component: AdminAnnouncementsPage,
});

type SavePayload = {
  announcementId?: string;
  values: AnnouncementFields;
  confirmedConflictIds?: AnnouncementId[];
};

type AnnouncementDialog =
  | { kind: "closed" }
  | {
      kind: "form";
      announcement: AdminAnnouncement | null;
      conflicts?: { payload: SavePayload; list: AnnouncementConflict[] };
    }
  | {
      kind: "confirm";
      input: AnnouncementLifecycleInput;
      label: string;
      conflicts?: { input: AnnouncementLifecycleInput; list: AnnouncementConflict[] };
    };

function useAnnouncementMutations(onCreated: (id: string, status: AnnouncementStatus) => void) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<AnnouncementDialog>({ kind: "closed" });

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: ["announcements"] }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async ({ announcementId, values, confirmedConflictIds }: SavePayload) => {
      const data = { ...values, confirmedConflictIds };
      if (announcementId) {
        const updated = await updateAdminAnnouncement({ data: { ...data, announcementId } });
        return "conflicts" in updated ? updated : { id: updated.announcementId, created: false };
      }
      const created = await createAdminAnnouncement({ data });
      return "conflicts" in created ? created : { id: created.id, created: true };
    },
    onSuccess: async (result, payload) => {
      if ("conflicts" in result) {
        setDialog((current) =>
          current.kind === "form"
            ? { ...current, conflicts: { payload, list: result.conflicts } }
            : current,
        );
        return;
      }
      await invalidate();
      setDialog({ kind: "closed" });
      if (result.created) {
        const { enabled, startsAt, endsAt } = payload.values;
        const status = resolveAnnouncementStatus({
          enabled,
          startsAt: new Date(startsAt),
          endsAt: endsAt === null ? null : new Date(endsAt),
        });
        onCreated(result.id, status);
      }
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: (input: AnnouncementLifecycleInput) =>
      changeAdminAnnouncementLifecycle({ data: input }),
    onSuccess: async (result, input) => {
      if ("conflicts" in result) {
        setDialog((current) =>
          current.kind === "confirm"
            ? { ...current, conflicts: { input, list: result.conflicts } }
            : current,
        );
        return;
      }
      await invalidate();
      setDialog({ kind: "closed" });
    },
    // A rejected change usually means another admin changed the announcement first.
    onError: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });

  return {
    dialog,
    saveMutation,
    lifecycleMutation,
    openCreate: () => {
      saveMutation.reset();
      setDialog({ kind: "form", announcement: null });
    },
    openEdit: (announcement: AdminAnnouncement) => {
      saveMutation.reset();
      setDialog({ kind: "form", announcement });
    },
    closeForm: () => setDialog({ kind: "closed" }),
    confirmLifecycle: (input: AnnouncementLifecycleInput, label: string) => {
      lifecycleMutation.reset();
      setDialog({ kind: "confirm", input, label });
    },
    closeConfirmation: () => setDialog({ kind: "closed" }),
    clearConflicts: () =>
      setDialog((current) =>
        current.kind === "closed" ? current : { ...current, conflicts: undefined },
      ),
  };
}

function announcementEmptyAction({
  urlQuery,
  status,
  onClearSearch,
  onCreate,
}: {
  urlQuery: string;
  status: AnnouncementStatus;
  onClearSearch: () => void;
  onCreate: () => void;
}) {
  if (urlQuery) {
    return (
      <Button.Root size="small" variant="neutral" mode="stroke" onClick={onClearSearch}>
        Clear search
      </Button.Root>
    );
  }
  if (status === "live") {
    return (
      <FancyButton.Root size="small" onClick={onCreate}>
        Add announcement
      </FancyButton.Root>
    );
  }
  return undefined;
}

function AnnouncementReplacementModal({
  conflicts,
  pending,
  isError,
  onClose,
  onConfirm,
}: {
  conflicts: AnnouncementConflict[];
  pending: boolean;
  isError: boolean;
  onClose: () => void;
  onConfirm: (ids: AnnouncementId[]) => void;
}) {
  return (
    <ConfirmActionModal
      open
      title="Replace overlapping announcements?"
      description="This schedule overlaps with the enabled announcements below. Confirming will disable them and enable this announcement."
      confirmLabel="Disable and enable"
      pending={pending}
      error={isError ? "Replacement failed. Try again." : undefined}
      onClose={onClose}
      onConfirm={() => onConfirm(conflicts.map(({ id }) => id))}
    >
      <ul className="mt-3 max-h-48 divide-y divide-stroke-soft-200 overflow-y-auto rounded-10 border border-stroke-soft-200 bg-bg-weak-50">
        {conflicts.map(({ id, titleEn, startsAt, endsAt }) => (
          <li key={id} className="space-y-1 px-3 py-2">
            <Typography variant="labelSmall" color="strong" className="wrap-break-word">
              {titleEn}
            </Typography>
            <Typography variant="caption" color="muted">
              {formatAbsoluteTime(startsAt.getTime(), "en")}{" "}
              {endsAt ? `→ ${formatAbsoluteTime(endsAt.getTime(), "en")}` : "· No expiry"}
            </Typography>
          </li>
        ))}
      </ul>
    </ConfirmActionModal>
  );
}

function AnnouncementModals({
  mutations,
}: {
  mutations: ReturnType<typeof useAnnouncementMutations>;
}) {
  const { dialog, saveMutation, lifecycleMutation, closeForm, closeConfirmation, clearConflicts } =
    mutations;

  const formDialog = dialog.kind === "form" ? dialog : null;
  const confirmDialog = dialog.kind === "confirm" ? dialog : null;
  const formConflicts = formDialog?.conflicts;
  const confirmConflicts = confirmDialog?.conflicts;
  const confirmCopy = confirmDialog ? CONFIRM_COPY[confirmDialog.input.action] : null;

  return (
    <>
      <AnnouncementFormModal
        open={formDialog !== null}
        announcement={formDialog?.announcement ?? null}
        pending={saveMutation.isPending}
        error={
          saveMutation.isError && !formConflicts
            ? actionError(saveMutation.error, "Could not save the announcement.", {
                CONFLICT: "This announcement was deleted. Copy your text before you close this.",
              })
            : undefined
        }
        onClose={closeForm}
        onSubmit={(values) =>
          saveMutation.mutate({ announcementId: formDialog?.announcement?.id, values })
        }
      >
        {formConflicts && (
          <AnnouncementReplacementModal
            conflicts={formConflicts.list}
            pending={saveMutation.isPending}
            isError={saveMutation.isError}
            onClose={() => {
              saveMutation.reset();
              clearConflicts();
            }}
            onConfirm={(confirmedConflictIds) =>
              saveMutation.mutate({ ...formConflicts.payload, confirmedConflictIds })
            }
          />
        )}
      </AnnouncementFormModal>
      <ConfirmActionModal
        open={confirmDialog !== null}
        destructive={confirmDialog?.input.action === "delete"}
        title={confirmCopy?.title ?? ""}
        description={
          <span>
            <strong className="text-text-strong-950">{confirmDialog?.label}</strong>.{" "}
            {confirmCopy?.description}
          </span>
        }
        confirmLabel={confirmCopy?.confirmLabel ?? ""}
        error={
          lifecycleMutation.isError && !confirmConflicts
            ? actionError(lifecycleMutation.error, "Could not update the announcement.", {
                CONFLICT: alreadyChanged,
              })
            : undefined
        }
        pending={lifecycleMutation.isPending}
        onClose={closeConfirmation}
        onConfirm={() => {
          if (confirmDialog) lifecycleMutation.mutate(confirmDialog.input);
        }}
      >
        {confirmConflicts && (
          <AnnouncementReplacementModal
            conflicts={confirmConflicts.list}
            pending={lifecycleMutation.isPending}
            isError={lifecycleMutation.isError}
            onClose={() => {
              lifecycleMutation.reset();
              clearConflicts();
            }}
            onConfirm={(confirmedConflictIds) =>
              lifecycleMutation.mutate({ ...confirmConflicts.input, confirmedConflictIds })
            }
          />
        )}
      </ConfirmActionModal>
    </>
  );
}

function AdminAnnouncementsPage() {
  const initialData = Route.useLoaderData();
  const {
    query,
    setQuery,
    urlQuery,
    status,
    setStatus,
    hasRows,
    listState,
    rows: visibleRows,
    pagination,
  } = useAdminList("live", adminAnnouncementsQuery, initialData.hasRows);
  const selection = useAdminSelection(visibleRows, listState);
  const mutations = useAnnouncementMutations((id, createdStatus) => {
    setStatus(createdStatus);
    selection.setSelectedId(id);
  });

  return (
    <>
      <AdminPageHeader
        title="Announcements"
        action={
          <FancyButton.Root size="xxsmall" onClick={mutations.openCreate}>
            Add announcement
          </FancyButton.Root>
        }
      />
      <AdminFilterBar
        ariaLabel="Status filters"
        tabs={announcementStatuses.map((value) => ({
          value,
          label: announcementStatusAppearance[value].label,
          has: hasRows[value],
        }))}
        activeTab={status}
        onTabChange={(value) => {
          setStatus(value);
          selection.setSelectedId(null);
        }}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: "Filter announcement or title…",
          ariaLabel: "Filter announcements",
        }}
        detailsToggle={selection.detailsToggle}
      />
      <AdminListView
        inspectorTitle="Announcement details"
        {...selection.inspector}
        details={
          selection.selected && (
            <AnnouncementInspector
              key={selection.selected.id}
              announcement={selection.selected}
              onEdit={mutations.openEdit}
              onLifecycle={mutations.confirmLifecycle}
            />
          )
        }
        {...listState}
        errorMessage="Could not load announcements. Refresh or sign in again."
        pagination={{ ...pagination, label: "announcements" }}
        columns={announcementTableColumns}
        header={
          <>
            <span>Announcement</span>
            <span>Schedule</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </>
        }
        isEmpty={visibleRows.length === 0}
        emptyState={{
          icon: <RiMegaphoneLine />,
          title: urlQuery ? "No matching announcements" : emptyStateCopy[status].title,
          description: urlQuery
            ? "Try another search term or clear the search to see announcements."
            : emptyStateCopy[status].description,
          action: announcementEmptyAction({
            urlQuery,
            status,
            onClearSearch: () => setQuery(""),
            onCreate: mutations.openCreate,
          }),
        }}
        searchTerm={urlQuery}
      >
        {visibleRows.map((announcement) => (
          <AdminAnnouncementRow
            key={announcement.id}
            announcement={announcement}
            selected={selection.selected?.id === announcement.id}
            onSelect={() => selection.select(announcement.id)}
            onEdit={mutations.openEdit}
            onLifecycle={mutations.confirmLifecycle}
          />
        ))}
      </AdminListView>
      <AnnouncementModals mutations={mutations} />
    </>
  );
}
