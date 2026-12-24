import type { AnnouncementId } from "@g13/domain/announcements";
import { AdminSearchHighlightScope } from "../-client/search-highlight";
import { useAdminList } from "../-client/useAdminList";
import { validateAdminListSearch } from "../-client/search-params";
import { RiMegaphoneLine } from "@remixicon/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { formatAbsoluteTime } from "@/date-format";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { Typography } from "@/ui/typography";
import { AdminFilterBar, AdminSearchInput } from "../-components/AdminFilterBar";
import { AdminInspectorLayout, desktopInspectorQuery } from "../-components/AdminInspector";
import { useAdminLayout } from "../-components/AdminLayoutContext";
import { AdminPageHeader, DetailsToggleButton } from "../-components/AdminPageHeader";
import { AdminPagination } from "../-components/AdminPagination";
import { AdminTableHeader } from "../-components/AdminTable";
import { ConfirmActionModal } from "../-components/ConfirmActionModal";
import { DashboardEmptyState } from "../-components/DashboardEmptyState";
import { DashboardPending, DashboardRoutePending } from "../-components/DashboardPending";
import { announcementTableColumns } from "./-components/AdminAnnouncementRow";
import { adminAnnouncementsQuery } from "./-client/queries";
import { AdminAnnouncementRow } from "./-components/AdminAnnouncementRow";
import type { AdminAnnouncement } from "./-components/AdminAnnouncementRow";
import { AnnouncementFormModal } from "./-components/AnnouncementFormModal";
import { AnnouncementInspector } from "./-components/AnnouncementInspector";
import {
  changeAdminAnnouncementLifecycle,
  createAdminAnnouncement,
  updateAdminAnnouncement,
} from "@/server/announcements/handler";
import { announcementStatuses } from "@/server/announcements/schemas";
import type {
  AnnouncementFields,
  AnnouncementLifecycleInput,
  AnnouncementStatus,
} from "@/server/announcements/schemas";
import type { AnnouncementConflict } from "@/server/announcements/errors";
import { announcementStatusLabel } from "./-shared/status";
import { failureCode } from "@/server/failure-code";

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

export const Route = createFileRoute("/dashboard/_authenticated/announcements/")({
  validateSearch: validateAdminListSearch,
  loader: async ({ context }) => {
    try {
      return await context.queryClient.fetchQuery(adminAnnouncementsQuery());
    } catch (error) {
      if (failureCode(error) === "UNAUTHENTICATED") throw redirect({ to: "/dashboard/login" });
      if (failureCode(error) === "FORBIDDEN") throw redirect({ to: "/dashboard/lecturer-reviews" });
      throw error;
    }
  },
  pendingComponent: DashboardRoutePending,
  component: AdminAnnouncementsPage,
});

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

function AnnouncementsListBody({
  queryState,
  visibleRows,
  needle,
  status,
  selectedId,
  onClearSearch,
  onOpenCreate,
  onSelect,
  onEdit,
  onLifecycle,
}: {
  queryState: { isError: boolean; isPending: boolean };
  visibleRows: AdminAnnouncement[];
  needle: string;
  status: AnnouncementStatus;
  selectedId?: string;
  onClearSearch: () => void;
  onOpenCreate: () => void;
  onSelect: (id: string) => void;
  onEdit: (announcement: AdminAnnouncement) => void;
  onLifecycle: (input: AnnouncementLifecycleInput, label: string) => void;
}) {
  if (queryState.isError) {
    return (
      <div className="p-4">
        <Typography role="alert">
          Could not load announcements. Refresh or sign in again.
        </Typography>
      </div>
    );
  }
  if (queryState.isPending) return <DashboardPending />;
  const emptyAction = needle ? (
    <Button.Root size="small" variant="neutral" mode="stroke" onClick={onClearSearch}>
      Clear search
    </Button.Root>
  ) : status === "live" ? (
    <FancyButton.Root size="small" onClick={onOpenCreate}>
      Add announcement
    </FancyButton.Root>
  ) : undefined;

  return (
    <>
      <AdminTableHeader
        className={`hidden lg:sticky lg:top-0 lg:z-10 lg:grid ${announcementTableColumns}`}
      >
        <span>Announcement</span>
        <span>Schedule</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </AdminTableHeader>
      {visibleRows.length === 0 && (
        <DashboardEmptyState
          icon={<RiMegaphoneLine />}
          title={needle ? "No matching announcements" : emptyStateCopy[status].title}
          description={
            needle
              ? "Try another search term or clear the search to see announcements."
              : emptyStateCopy[status].description
          }
          action={emptyAction}
        />
      )}
      <AdminSearchHighlightScope needle={needle}>
        {visibleRows.map((announcement) => (
          <AdminAnnouncementRow
            key={announcement.id}
            announcement={announcement}
            selected={selectedId === announcement.id}
            onSelect={() => onSelect(announcement.id)}
            onEdit={onEdit}
            onLifecycle={onLifecycle}
          />
        ))}
      </AdminSearchHighlightScope>
    </>
  );
}

function AnnouncementsContent({
  queryState,
  visibleRows,
  count,
  offset,
  hasNext,
  needle,
  status,
  selectedAnnouncement,
  detailsVisible,
  mobileDetailsOpen,
  onMobileDetailsOpenChange,
  onPreviousPage,
  onNextPage,
  onClearSearch,
  onOpenCreate,
  onSelect,
  onEdit,
  onLifecycle,
}: {
  queryState: { isError: boolean; isPending: boolean };
  visibleRows: AdminAnnouncement[];
  count: number;
  offset: number;
  hasNext: boolean;
  needle: string;
  status: AnnouncementStatus;
  selectedAnnouncement: AdminAnnouncement | undefined;
  detailsVisible: boolean;
  mobileDetailsOpen: boolean;
  onMobileDetailsOpenChange: (open: boolean) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onClearSearch: () => void;
  onOpenCreate: () => void;
  onSelect: (id: string) => void;
  onEdit: (announcement: AdminAnnouncement) => void;
  onLifecycle: (input: AnnouncementLifecycleInput, label: string) => void;
}) {
  return (
    <AdminInspectorLayout
      title="Announcement details"
      desktopOpen={detailsVisible}
      pending={queryState.isPending}
      mobileOpen={mobileDetailsOpen}
      onMobileOpenChange={onMobileDetailsOpenChange}
      details={
        selectedAnnouncement &&
        !queryState.isPending &&
        !queryState.isError && (
          <AnnouncementInspector
            key={selectedAnnouncement.id}
            announcement={selectedAnnouncement}
            onEdit={onEdit}
            onLifecycle={onLifecycle}
          />
        )
      }
    >
      {!queryState.isPending && !queryState.isError && (
        <AdminPagination
          count={count}
          offset={offset}
          label="announcements"
          hasNext={hasNext}
          onPrevious={onPreviousPage}
          onNext={onNextPage}
        />
      )}
      <div
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-white-0 ${count === 0 ? "flex flex-col" : ""}`}
      >
        <AnnouncementsListBody
          queryState={queryState}
          visibleRows={visibleRows}
          needle={needle}
          status={status}
          selectedId={selectedAnnouncement?.id}
          onClearSearch={onClearSearch}
          onOpenCreate={onOpenCreate}
          onSelect={onSelect}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      </div>
    </AdminInspectorLayout>
  );
}

function AnnouncementLifecycleModal({
  children,
  confirmation,
  isError,
  isPending,
  onClose,
  onConfirm,
}: {
  children?: ReactNode;
  confirmation: { input: AnnouncementLifecycleInput; label: string } | null;
  isError: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const confirmCopy = confirmation ? CONFIRM_COPY[confirmation.input.action] : null;
  const description = (
    <span>
      <strong className="text-text-strong-950">{confirmation?.label}</strong>.{" "}
      {confirmCopy?.description}
    </span>
  );

  return (
    <ConfirmActionModal
      open={confirmation !== null}
      destructive={confirmation?.input.action === "delete"}
      title={confirmCopy?.title ?? ""}
      description={description}
      confirmLabel={confirmCopy?.confirmLabel ?? ""}
      error={isError ? "Update failed. Refresh and try again." : undefined}
      pending={isPending}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      {children}
    </ConfirmActionModal>
  );
}

type SavePayload = {
  announcementId?: string;
  values: AnnouncementFields;
  confirmedConflictIds?: AnnouncementId[];
};

type Replacement = { conflicts: AnnouncementConflict[] } & (
  { kind: "save"; payload: SavePayload } | { kind: "enable"; input: AnnouncementLifecycleInput }
);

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

function AdminAnnouncementsPage() {
  const initialData = Route.useLoaderData();
  const { detailsOpen, setDetailsOpen } = useAdminLayout();
  const {
    query,
    setQuery,
    needle,
    offset,
    status,
    setStatus,
    result: announcementsQuery,
    hasRows,
    listState,
    rows: visibleRows,
    page,
  } = useAdminList("live", adminAnnouncementsQuery, initialData.hasRows);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [formModal, setFormModal] = useState<{
    open: boolean;
    announcement: AdminAnnouncement | null;
  }>({
    open: false,
    announcement: null,
  });
  const [confirmation, setConfirmation] = useState<{
    input: AnnouncementLifecycleInput;
    label: string;
  } | null>(null);

  const [replacement, setReplacement] = useState<Replacement | null>(null);

  const queryClient = useQueryClient();

  const count = visibleRows.length;
  const selectedAnnouncement =
    visibleRows.find((announcement) => announcement.id === selectedId) ?? visibleRows[0];
  const detailsVisible =
    detailsOpen &&
    !announcementsQuery.isError &&
    (announcementsQuery.isPending || !!selectedAnnouncement);

  async function invalidateAnnouncementQueries() {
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
        setReplacement({ kind: "save", payload, conflicts: result.conflicts });
        return;
      }
      setReplacement(null);
      await invalidateAnnouncementQueries();
      setFormModal({ open: false, announcement: null });
      if (result.created) {
        setStatus("live");
        setSelectedId(result.id);
      }
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: (input: AnnouncementLifecycleInput) =>
      changeAdminAnnouncementLifecycle({ data: input }),
    onSuccess: async (result, input) => {
      if ("conflicts" in result) {
        setReplacement({ kind: "enable", input, conflicts: result.conflicts });
        return;
      }
      setReplacement(null);
      await invalidateAnnouncementQueries();
      setConfirmation(null);
    },
  });

  function openCreateModal() {
    saveMutation.reset();
    setFormModal({ open: true, announcement: null });
  }

  function openEditModal(announcement: AdminAnnouncement) {
    saveMutation.reset();
    setFormModal({ open: true, announcement });
  }

  function confirmLifecycle(input: AnnouncementLifecycleInput, label: string) {
    lifecycleMutation.reset();
    setConfirmation({ input, label });
  }

  const searchAndDetails = (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <AdminSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Filter announcement or title…"
        ariaLabel="Filter announcements"
      />
      <DetailsToggleButton
        available={announcementsQuery.isPending || !!selectedAnnouncement}
        visible={detailsVisible}
        onToggle={() => setDetailsOpen((open) => !open)}
      />
    </div>
  );

  return (
    <>
      <AdminPageHeader
        title="Announcements"
        action={
          <FancyButton.Root size="xxsmall" onClick={openCreateModal}>
            Add announcement
          </FancyButton.Root>
        }
      />
      <AdminFilterBar
        ariaLabel="Announcement status filters"
        tabs={announcementStatuses.map((value) => ({
          value,
          label: announcementStatusLabel(value),
          has: hasRows[value],
        }))}
        activeTab={status}
        onTabChange={(value) => {
          setStatus(value);
          setSelectedId(null);
        }}
      >
        {searchAndDetails}
      </AdminFilterBar>
      <AnnouncementsContent
        queryState={listState}
        visibleRows={visibleRows}
        count={count}
        offset={offset}
        needle={needle}
        status={status}
        selectedAnnouncement={selectedAnnouncement}
        detailsVisible={detailsVisible}
        mobileDetailsOpen={mobileDetailsOpen}
        onMobileDetailsOpenChange={setMobileDetailsOpen}
        hasNext={page.hasNext}
        onPreviousPage={page.previous}
        onNextPage={page.next}
        onClearSearch={() => setQuery("")}
        onOpenCreate={openCreateModal}
        onSelect={(id) => {
          setSelectedId(id);
          setDetailsOpen(true);
          setMobileDetailsOpen(!window.matchMedia(desktopInspectorQuery).matches);
        }}
        onEdit={openEditModal}
        onLifecycle={confirmLifecycle}
      />
      <AnnouncementMutationModals
        formModal={formModal}
        confirmation={confirmation}
        replacement={replacement}
        onCancelReplacement={() => setReplacement(null)}
        saveMutation={saveMutation}
        lifecycleMutation={lifecycleMutation}
        onCloseForm={() => setFormModal({ open: false, announcement: null })}
        onCloseLifecycle={() => setConfirmation(null)}
      />
    </>
  );
}

function AnnouncementMutationModals({
  formModal,
  confirmation,
  replacement,
  onCancelReplacement,
  saveMutation,
  lifecycleMutation,
  onCloseForm,
  onCloseLifecycle,
}: {
  formModal: { open: boolean; announcement: AdminAnnouncement | null };
  confirmation: { input: AnnouncementLifecycleInput; label: string } | null;
  replacement: Replacement | null;
  onCancelReplacement: () => void;
  saveMutation: {
    isPending: boolean;
    isError: boolean;
    reset: () => void;
    mutate: (payload: SavePayload) => void;
  };
  lifecycleMutation: {
    isPending: boolean;
    isError: boolean;
    reset: () => void;
    mutate: (input: AnnouncementLifecycleInput) => void;
  };
  onCloseForm: () => void;
  onCloseLifecycle: () => void;
}) {
  const replacementMutation = replacement?.kind === "save" ? saveMutation : lifecycleMutation;
  const replacementModal = replacement && (
    <AnnouncementReplacementModal
      conflicts={replacement.conflicts}
      pending={replacementMutation.isPending}
      isError={replacementMutation.isError}
      onClose={() => {
        replacementMutation.reset();
        onCancelReplacement();
      }}
      onConfirm={(confirmedConflictIds) => {
        if (replacement.kind === "save") {
          saveMutation.mutate({ ...replacement.payload, confirmedConflictIds });
        } else {
          lifecycleMutation.mutate({ ...replacement.input, confirmedConflictIds });
        }
      }}
    />
  );

  return (
    <>
      <AnnouncementFormModal
        open={formModal.open}
        announcement={formModal.announcement}
        pending={saveMutation.isPending}
        error={
          saveMutation.isError && !replacement
            ? "Could not save announcement. Refresh and try again."
            : undefined
        }
        onClose={onCloseForm}
        onSubmit={(values) =>
          saveMutation.mutate({ announcementId: formModal.announcement?.id, values })
        }
      >
        {replacement?.kind === "save" && replacementModal}
      </AnnouncementFormModal>
      <AnnouncementLifecycleModal
        confirmation={confirmation}
        isError={lifecycleMutation.isError && !replacement}
        isPending={lifecycleMutation.isPending}
        onClose={onCloseLifecycle}
        onConfirm={() => {
          if (confirmation) lifecycleMutation.mutate(confirmation.input);
        }}
      >
        {replacement?.kind === "enable" && replacementModal}
      </AnnouncementLifecycleModal>
    </>
  );
}
