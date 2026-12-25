import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryKey, UseQueryOptions } from "@tanstack/react-query";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { useAdminList } from "../-client/useAdminList";
import { useAdminSelection } from "../-client/useAdminSelection";
import { AdminFilterBar } from "./AdminFilterBar";
import { AdminFormModal } from "./AdminFormModal";
import { AdminListView } from "./AdminListView";
import { AdminPageHeader } from "./AdminPageHeader";
import { RecordLifecycleModal } from "./RecordLifecycleModal";

type CatalogStatus = "active" | "deleted";

const catalogStatuses = ["active", "deleted"] as const satisfies readonly CatalogStatus[];

function catalogEmptyAction({
  needle,
  status,
  activeHasRows,
  pluralLabel,
  addLabel,
  onClearSearch,
  onViewActive,
  onCreate,
}: {
  needle: string;
  status: CatalogStatus;
  activeHasRows: boolean;
  pluralLabel: string;
  addLabel: string;
  onClearSearch: () => void;
  onViewActive: () => void;
  onCreate: () => void;
}) {
  if (needle) {
    return (
      <Button.Root size="small" variant="neutral" mode="stroke" onClick={onClearSearch}>
        Clear search
      </Button.Root>
    );
  }
  if (status === "deleted" && activeHasRows) {
    return (
      <Button.Root size="small" variant="neutral" mode="stroke" onClick={onViewActive}>
        View active {pluralLabel}
      </Button.Root>
    );
  }
  if (status === "active") {
    return (
      <FancyButton.Root size="small" onClick={onCreate}>
        {addLabel}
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
  const [formModal, setFormModal] = useState<{ open: boolean; item: Row | null }>({
    open: false,
    item: null,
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
      setFormModal({ open: false, item: null });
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
  });

  return {
    formModal,
    confirmation,
    saveMutation,
    lifecycleMutation,
    openCreate: () => {
      saveMutation.reset();
      setFormModal({ open: true, item: null });
    },
    openEdit: (item: Row) => {
      saveMutation.reset();
      setFormModal({ open: true, item });
    },
    closeForm: () => setFormModal({ open: false, item: null }),
    submitForm: (values: Fields) => saveMutation.mutate({ id: formModal.item?.id, values }),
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
  pluralLabel: string;
  addLabel: string;
  filterAriaLabel: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  inspectorTitle: string;
  errorMessage: string;
  saveErrorMessage: string;
  formatSaveError?: (error: unknown) => string | undefined;
  deleteSummary: string;
  restoreSummary: string;
  emptyIcon: ReactNode;
  emptyCopy: {
    searchTitle: string;
    searchDescription: string;
    activeTitle: string;
    activeDescription: string;
    deletedTitle: string;
    deletedDescription: string;
  };
  columns: string;
  tableHeader: ReactNode;
  formModalClassName: string;
  initialHasRows: Record<CatalogStatus, boolean>;
  listQuery: (
    offset: number,
    status: CatalogStatus,
    needle: string,
  ) => UseQueryOptions<Data, Error, Data, Key>;
  publicQueryKey: QueryKey;
  create: (values: Fields) => Promise<{ id: string }>;
  update: (id: Data["rows"][number]["id"], values: Fields) => Promise<object>;
  changeLifecycle: (input: LifecycleInput) => Promise<object>;
  transformRows?: (rows: Data["rows"], needle: string) => Data["rows"];
  onResetView?: () => void;
  banner?: ReactNode;
  wrapRows?: (ctx: { rows: Data["rows"]; children: ReactNode }) => ReactNode;
  renderRow: (
    row: Data["rows"][number],
    ctx: {
      selected: boolean;
      query: string;
      needle: string;
      rowsCount: number;
      onSelect: () => void;
      onEdit: (row: Data["rows"][number]) => void;
      onLifecycle: (input: LifecycleInput, label: string) => void;
    },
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
  const {
    query,
    setQuery,
    needle,
    offset,
    status,
    setStatus,
    hasRows,
    listState,
    rows: baseRows,
    page,
  } = useAdminList("active", props.listQuery, props.initialHasRows);
  const visibleRows = props.transformRows ? props.transformRows(baseRows, needle) : baseRows;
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
    ? (props.formatSaveError?.(crud.saveMutation.error) ?? props.saveErrorMessage)
    : undefined;

  const renderedRows = visibleRows.map((row) =>
    props.renderRow(row, {
      selected: selection.selected?.id === row.id,
      query,
      needle,
      rowsCount: visibleRows.length,
      onSelect: () => selection.select(row.id),
      onEdit: crud.openEdit,
      onLifecycle: crud.confirmLifecycle,
    }),
  );

  return (
    <>
      <AdminPageHeader
        title={props.title}
        action={
          <FancyButton.Root size="xxsmall" onClick={crud.openCreate}>
            {props.addLabel}
          </FancyButton.Root>
        }
      />
      <AdminFilterBar
        ariaLabel={props.filterAriaLabel}
        tabs={catalogStatuses.map((value) => ({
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
        detailsToggle={{
          available: listState.isPending || !!selection.selected,
          visible: selection.detailsVisible,
          onToggle: selection.toggleDetails,
        }}
      />
      <AdminListView
        inspectorTitle={props.inspectorTitle}
        detailsVisible={selection.detailsVisible}
        mobileDetailsOpen={selection.mobileDetailsOpen}
        onMobileDetailsOpenChange={selection.setMobileDetailsOpen}
        details={
          selection.selected &&
          props.renderInspector(selection.selected, {
            onEdit: crud.openEdit,
            onLifecycle: crud.confirmLifecycle,
          })
        }
        isPending={listState.isPending}
        isError={listState.isError}
        errorMessage={props.errorMessage}
        pagination={{
          count: visibleRows.length,
          offset,
          label: props.pluralLabel,
          hasNext: page.hasNext,
          onPrevious: () => {
            props.onResetView?.();
            page.previous();
          },
          onNext: () => {
            props.onResetView?.();
            page.next();
          },
        }}
        banner={props.banner}
        columns={props.columns}
        header={props.tableHeader}
        isEmpty={visibleRows.length === 0}
        emptyState={{
          icon: props.emptyIcon,
          title: needle
            ? props.emptyCopy.searchTitle
            : status === "active"
              ? props.emptyCopy.activeTitle
              : props.emptyCopy.deletedTitle,
          description: needle
            ? props.emptyCopy.searchDescription
            : status === "active"
              ? props.emptyCopy.activeDescription
              : props.emptyCopy.deletedDescription,
          action: catalogEmptyAction({
            needle,
            status,
            activeHasRows: hasRows.active,
            pluralLabel: props.pluralLabel,
            addLabel: props.addLabel,
            onClearSearch: () => setQuery(""),
            onViewActive: () => switchStatus("active"),
            onCreate: crud.openCreate,
          }),
        }}
        needle={needle}
      >
        {props.wrapRows
          ? props.wrapRows({ rows: visibleRows, children: renderedRows })
          : renderedRows}
      </AdminListView>
      <AdminFormModal
        open={crud.formModal.open}
        pending={crud.saveMutation.isPending}
        formKey={crud.formModal.item?.id ?? "new"}
        contentClassName={props.formModalClassName}
        onClose={crud.closeForm}
      >
        {props.renderForm({
          item: crud.formModal.item,
          pending: crud.saveMutation.isPending,
          error: formError,
          onClose: crud.closeForm,
          onSubmit: crud.submitForm,
        })}
      </AdminFormModal>
      <RecordLifecycleModal
        record={props.record}
        confirmation={crud.confirmation}
        deleteSummary={props.deleteSummary}
        restoreSummary={props.restoreSummary}
        isError={crud.lifecycleMutation.isError}
        isPending={crud.lifecycleMutation.isPending}
        onClose={crud.closeConfirmation}
        onConfirm={crud.confirmActiveLifecycle}
      />
    </>
  );
}
