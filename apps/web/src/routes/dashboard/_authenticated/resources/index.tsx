import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { RiLinksLine } from "@remixicon/react";
import type { ResourceId } from "@g13/domain/resources";
import { invalidInputMessage } from "@/server/failure-code";
import {
  changeAdminResourceLifecycle,
  createAdminResource,
  reorderAdminResources,
  updateAdminResource,
} from "@/server/resources/handler";
import type {
  ReorderResourcesInput,
  ResourceFields,
  ResourceLifecycleInput,
} from "@/server/resources/schemas";
import { Typography } from "@/ui/typography";
import { loadAdminRoute } from "../-client/admin-query";
import { validateAdminListSearch } from "../-client/search-params";
import { CatalogManagementPage } from "../-components/CatalogManagementPage";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminResourcesQuery } from "./-client/queries";
import { AdminResourceRow, resourceTableColumns } from "./-components/AdminResourceRow";
import type { AdminResource } from "./-components/AdminResourceRow";
import { ResourceForm } from "./-components/ResourceFormModal";
import { ResourceInspector } from "./-components/ResourceInspector";

export const Route = createFileRoute("/dashboard/_authenticated/resources/")({
  validateSearch: validateAdminListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(adminResourcesQuery())),
  pendingComponent: DashboardRoutePending,
  component: AdminResourcesPage,
});

function SortableResourceRows({
  rows,
  onReorder,
  children,
}: {
  rows: readonly AdminResource[];
  onReorder: (movedId: ResourceId, orderedIds: ResourceId[]) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = rows.map((resource) => resource.id);
    const movedId = ids.find((id) => id === active.id);
    const overId = ids.find((id) => id === over.id);
    if (movedId === undefined || overId === undefined) return;
    onReorder(movedId, arrayMove(ids, ids.indexOf(movedId), ids.indexOf(overId)));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext
        items={rows.map((resource) => resource.id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

function AdminResourcesPage() {
  const initialData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [orderedIds, setOrderedIds] = useState<ResourceId[] | null>(null);

  const reorderMutation = useMutation({
    mutationFn: (input: ReorderResourcesInput) => reorderAdminResources({ data: input }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["resources"] }),
      ]);
      setOrderedIds(null);
    },
    onError: () => setOrderedIds(null),
  });

  function reorderResources(movedId: ResourceId, ids: ResourceId[]) {
    setOrderedIds(ids);
    reorderMutation.mutate({ movedId, orderedIds: ids });
  }

  return (
    <CatalogManagementPage
      title="Learning resources"
      record="resource"
      pluralLabel="resources"
      addLabel="Add resource"
      filterAriaLabel="Resource status filters"
      searchPlaceholder="Filter title, description, or link…"
      searchAriaLabel="Filter learning resources"
      inspectorTitle="Resource details"
      errorMessage="Could not load resources. Refresh or sign in again."
      saveErrorMessage="Could not save resource. Refresh and try again."
      formatSaveError={invalidInputMessage}
      deleteSummary="This hides the resource from the public resources page. The record is kept and you can restore it anytime."
      restoreSummary="This restores the resource to the public page in its saved order."
      emptyIcon={<RiLinksLine />}
      emptyCopy={{
        searchTitle: "No matching resources",
        searchDescription: "Try another search term or clear the search to see every resource.",
        activeTitle: "No learning resources yet",
        activeDescription:
          "Links shown on the public resources page are managed here. Add one to recommend a new learning resource.",
        deletedTitle: "No deleted resources",
        deletedDescription:
          "Deleted resources are kept here and can be restored to the public page.",
      }}
      columns={resourceTableColumns}
      tableHeader={
        <>
          <span className="pl-8">Resource</span>
          <span>Link</span>
          <span>Updated</span>
          <span className="text-right">Actions</span>
        </>
      }
      formModalClassName="max-w-[760px]"
      initialHasRows={initialData.hasRows}
      listQuery={adminResourcesQuery}
      publicQueryKey={["resources"]}
      create={(values: ResourceFields) => createAdminResource({ data: values })}
      update={(resourceId, values: ResourceFields) =>
        updateAdminResource({ data: { resourceId, ...values } })
      }
      changeLifecycle={(input: ResourceLifecycleInput) =>
        changeAdminResourceLifecycle({ data: input })
      }
      onResetView={() => setOrderedIds(null)}
      transformRows={(rows, needle) =>
        !needle && orderedIds
          ? orderedIds
              .map((id) => rows.find((row) => row.id === id))
              .filter((row): row is AdminResource => row !== undefined)
          : rows
      }
      banner={
        reorderMutation.isError && (
          <div className="border-b border-stroke-soft-200 px-4 py-2">
            <Typography role="alert" variant="caption" color="danger">
              Could not save the new order. Refresh and try again.
            </Typography>
          </div>
        )
      }
      wrapRows={({ rows, children }) => (
        <SortableResourceRows rows={rows} onReorder={reorderResources}>
          {children}
        </SortableResourceRows>
      )}
      renderRow={(
        resource,
        { selected, query, needle, rowsCount, onSelect, onEdit, onLifecycle },
      ) => (
        <AdminResourceRow
          key={resource.id}
          resource={resource}
          selected={selected}
          sortable={!query.trim() && !needle && !reorderMutation.isPending && rowsCount > 1}
          onSelect={onSelect}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      )}
      renderInspector={(resource, { onEdit, onLifecycle }) => (
        <ResourceInspector
          key={resource.id}
          resource={resource}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      )}
      renderForm={({ item, pending, error, onClose, onSubmit }) => (
        <ResourceForm
          resource={item}
          pending={pending}
          error={error}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    />
  );
}
