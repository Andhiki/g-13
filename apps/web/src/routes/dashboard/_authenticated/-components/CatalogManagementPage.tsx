import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryKey, UseQueryOptions } from "@tanstack/react-query";
import { softDeleteStatuses } from "@/server/admin/schemas";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { actionError, alreadyChanged } from "../-client/action-error";
import { useAdminList } from "../-client/useAdminList";
import { useAdminSelection } from "../-client/useAdminSelection";
import { AdminFilterBar } from "./AdminFilterBar";
import { AdminFormModal } from "./AdminFormModal";
import { AdminListView } from "./AdminListView";
import { AdminPageHeader } from "./AdminPageHeader";
import { RecordLifecycleModal } from "./RecordLifecycleModal";

type CatalogStatus = (typeof softDeleteStatuses)[number];

function catalogEmptyAction({
  urlQuery,
  status,
  activeHasRows,
  record,
  onClearSearch,
  onViewActive,
  onCreate,
}: {
  urlQuery: string;
  status: CatalogStatus;
  activeHasRows: boolean;
  record: string;
  onClearSearch: () => void;
  onViewActive: () => void;
  onCreate: () => void;
}) {
  if (urlQuery) {
    return (
      <Button.Root size="small" variant="neutral" mode="stroke" onClick={onClearSearch}>
        Clear search
      </Button.Root>
    );
  }
  if (status === "deleted" && activeHasRows) {
    return (
      <Button.Root size="small" variant="neutral" mode="stroke" onClick={onViewActive}>
        View active {record}s
      </Button.Root>
    );
  }
  if (status === "active") {
    return (
      <FancyButton.Root size="small" onClick={onCreate}>
        Add {record}
      </FancyButton.Root>
    );
  }
  return undefined;
}

function useCatalogCrud<
  Row extends { id: string },
  Fields,
  LifecycleInput extends { action: "delete" | "restore" },
>({
  publicQueryKey,
  create,
  update,
  changeLifecycle,
  onCreated,
  onMutated,
}: {
  publicQueryKey: QueryKey;
  create: (values: Fields) => Promise<{ id: string }>;
  update: (id: Row["id"], values: Fields) => Promise<object>;
  changeLifecycle: (input: LifecycleInput) => Promise<object>;
  onCreated: (id: string) => void;
  onMutated?: () => void;
}) {
  const queryClient = useQueryClient();
  const [formModal, setFormModal] = useState<{ isOpen: boolean; record: Row | null }>({
    isOpen: false,
    record: null,
  });
  const [confirmation, setConfirmation] = useState<{
    input: LifecycleInput;
    label: string;
  } | null>(null);

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: publicQueryKey }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: { id?: Row["id"]; values: Fields }) => {
      if (payload.id) {
        await update(payload.id, payload.values);
        return { id: payload.id, created: false };
      }
      const created = await create(payload.values);
      return { id: created.id, created: true };
    },
    onSuccess: async (result) => {
      await invalidate();
      onMutated?.();
      setFormModal({ isOpen: false, record: null });
      if (result.created) onCreated(result.id);
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: changeLifecycle,
    onSuccess: async () => {
      await invalidate();
      onMutated?.();
      setConfirmation(null);
    },
    // A rejected change usually means another moderator changed the record first.
    onError: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });

  return {
    formModal,
    confirmation,
    saveMutation,
    lifecycleMutation,
    openCreate: () => {
      saveMutation.reset();
      setFormModal({ isOpen: true, record: null });
    },
    openEdit: (record: Row) => {
      saveMutation.reset();
      setFormModal({ isOpen: true, record });
    },
    closeForm: () => setFormModal({ isOpen: false, record: null }),
    submitForm: (values: Fields) => saveMutation.mutate({ id: formModal.record?.id, values }),
    confirmLifecycle: (input: LifecycleInput, label: string) => {
      lifecycleMutation.reset();
      setConfirmation({ input, label });
    },
    closeConfirmation: () => setConfirmation(null),
    confirmActiveLifecycle: () => {
      if (confirmation) lifecycleMutation.mutate(confirmation.input);
    },
  };
}

type CatalogListResult = {
  rows: { id: string }[];
  hasRows: Record<CatalogStatus, boolean>;
  hasNext: boolean;
};

type CatalogManagementPageProps<
  Data extends CatalogListResult,
  Fields,
  LifecycleInput extends { action: "delete" | "restore" },
  Key extends QueryKey,
> = {
  title: string;
  record: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  /** A clearer reason for a failed save, when the screen knows one. */
  formatSaveError?: (error: unknown, editing: boolean) => string | undefined;
  deleteSummary: string;
  restoreSummary: string;
  emptyIcon: ReactNode;
  emptyCopy: {
    searchDescription: string;
    activeTitle: string;
    activeDescription: string;
    deletedDescription: string;
  };
  columns: string;
  tableHeader: ReactNode;
  formModalClassName: string;
  initialHasRows: Record<CatalogStatus, boolean>;
  listQuery: (
    offset: number,
    status: CatalogStatus,
    urlQuery: string,
  ) => UseQueryOptions<Data, Error, Data, Key>;
  publicQueryKey: QueryKey;
  create: (values: Fields) => Promise<{ id: string }>;
  update: (id: Data["rows"][number]["id"], values: Fields) => Promise<object>;
  changeLifecycle: (input: LifecycleInput) => Promise<object>;
  transformRows?: (rows: Data["rows"], urlQuery: string) => Data["rows"];
  onResetView?: () => void;
  banner?: ReactNode;
  wrapRows?: (ctx: { rows: Data["rows"]; children: ReactNode }) => ReactNode;
  renderRow: (
    row: Data["rows"][number],
    ctx: {
      selected: boolean;
      onSelect: () => void;
      onEdit: (row: Data["rows"][number]) => void;
      onLifecycle: (input: LifecycleInput, label: string) => void;
    },
    list: { query: string; urlQuery: string; rowsCount: number },
  ) => ReactNode;
  renderInspector: (
    row: Data["rows"][number],
    ctx: {
      onEdit: (row: Data["rows"][number]) => void;
      onLifecycle: (input: LifecycleInput, label: string) => void;
    },
  ) => ReactNode;
  renderForm: (ctx: {
    item: Data["rows"][number] | null;
    pending: boolean;
    error?: string;
    onClose: () => void;
    onSubmit: (values: Fields) => void;
  }) => ReactNode;
};

export function CatalogManagementPage<
  Data extends CatalogListResult,
  Fields,
  LifecycleInput extends { action: "delete" | "restore" },
  Key extends QueryKey,
>(props: CatalogManagementPageProps<Data, Fields, LifecycleInput, Key>) {
  type Row = Data["rows"][number];
  const { record } = props;
  const recordTitle = record.charAt(0).toUpperCase() + record.slice(1);
  const {
    query,
    setQuery,
    urlQuery,
    status,
    setStatus,
    hasRows,
    listState,
    rows: baseRows,
    pagination,
  } = useAdminList("active", props.listQuery, props.initialHasRows);
  const visibleRows = props.transformRows ? props.transformRows(baseRows, urlQuery) : baseRows;
  const selection = useAdminSelection<Row>(visibleRows, listState);
  const crud = useCatalogCrud<Row, Fields, LifecycleInput>({
    publicQueryKey: props.publicQueryKey,
    create: props.create,
    update: props.update,
    changeLifecycle: props.changeLifecycle,
    onMutated: props.onResetView,
    onCreated: (id) => {
      setStatus("active");
      selection.setSelectedId(id);
    },
  });

  const switchStatus = (next: CatalogStatus) => {
    setStatus(next);
    selection.setSelectedId(null);
    props.onResetView?.();
  };

  const formError = crud.saveMutation.isError
    ? (props.formatSaveError?.(crud.saveMutation.error, crud.formModal.record !== null) ??
      actionError(crud.saveMutation.error, `Could not save the ${record}.`, {
        CONFLICT: `This ${record} was deleted. Restore it from the Deleted tab to edit it.`,
      }))
    : undefined;

  const renderedRows = visibleRows.map((row) =>
    props.renderRow(
      row,
      {
        selected: selection.selected?.id === row.id,
        onSelect: () => selection.select(row.id),
        onEdit: crud.openEdit,
        onLifecycle: crud.confirmLifecycle,
      },
      { query, urlQuery, rowsCount: visibleRows.length },
    ),
  );

  return (
    <>
      <AdminPageHeader
        title={props.title}
        action={
          <FancyButton.Root size="xxsmall" onClick={crud.openCreate}>
            Add {record}
          </FancyButton.Root>
        }
      />
      <AdminFilterBar
        ariaLabel={`${recordTitle} status filters`}
        tabs={softDeleteStatuses.map((value) => ({
          value,
          label: value === "active" ? "Active" : "Deleted",
          has: hasRows[value],
        }))}
        activeTab={status}
        onTabChange={switchStatus}
        search={{
          value: query,
          onChange: (value) => {
            props.onResetView?.();
            setQuery(value);
          },
          placeholder: props.searchPlaceholder,
          ariaLabel: props.searchAriaLabel,
        }}
        detailsToggle={selection.detailsToggle}
      />
      <AdminListView
        inspectorTitle={`${recordTitle} details`}
        {...selection.inspector}
        details={
          selection.selected &&
          props.renderInspector(selection.selected, {
            onEdit: crud.openEdit,
            onLifecycle: crud.confirmLifecycle,
          })
        }
        {...listState}
        errorMessage={`Could not load ${record}s. Refresh or sign in again.`}
        pagination={{
          ...pagination,
          label: `${record}s`,
          onPrevious: () => {
            props.onResetView?.();
            pagination.onPrevious();
          },
          onNext: () => {
            props.onResetView?.();
            pagination.onNext();
          },
        }}
        banner={props.banner}
        columns={props.columns}
        header={props.tableHeader}
        isEmpty={visibleRows.length === 0}
        emptyState={{
          icon: props.emptyIcon,
          title: urlQuery
            ? `No matching ${record}s`
            : status === "active"
              ? props.emptyCopy.activeTitle
              : `No deleted ${record}s`,
          description: urlQuery
            ? props.emptyCopy.searchDescription
            : status === "active"
              ? props.emptyCopy.activeDescription
              : props.emptyCopy.deletedDescription,
          action: catalogEmptyAction({
            urlQuery,
            status,
            activeHasRows: hasRows.active,
            record,
            onClearSearch: () => setQuery(""),
            onViewActive: () => switchStatus("active"),
            onCreate: crud.openCreate,
          }),
        }}
        searchTerm={urlQuery}
      >
        {props.wrapRows
          ? props.wrapRows({ rows: visibleRows, children: renderedRows })
          : renderedRows}
      </AdminListView>
      <AdminFormModal
        open={crud.formModal.isOpen}
        pending={crud.saveMutation.isPending}
        formKey={crud.formModal.record?.id ?? "new"}
        contentClassName={props.formModalClassName}
        onClose={crud.closeForm}
      >
        {props.renderForm({
          item: crud.formModal.record,
          pending: crud.saveMutation.isPending,
          error: formError,
          onClose: crud.closeForm,
          onSubmit: crud.submitForm,
        })}
      </AdminFormModal>
      <RecordLifecycleModal
        record={record}
        confirmation={crud.confirmation}
        deleteSummary={props.deleteSummary}
        restoreSummary={props.restoreSummary}
        error={
          crud.lifecycleMutation.isError
            ? actionError(crud.lifecycleMutation.error, `Could not update the ${record}.`, {
                CONFLICT: alreadyChanged,
              })
            : undefined
        }
        isPending={crud.lifecycleMutation.isPending}
        onClose={crud.closeConfirmation}
        onConfirm={crud.confirmActiveLifecycle}
      />
    </>
  );
}
