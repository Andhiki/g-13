import { createFileRoute } from "@tanstack/react-router";
import { RiUserVoiceLine } from "@remixicon/react";
import {
  changeAdminLecturerLifecycle,
  createAdminLecturer,
  updateAdminLecturer,
} from "@/server/lecturers/handler";
import type { LecturerFields, LecturerLifecycleInput } from "@/server/lecturers/schemas";
import { loadAdminRoute } from "../-client/admin-query";
import { validateAdminListSearch } from "../-client/search-params";
import { CatalogManagementPage } from "../-components/CatalogManagementPage";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminLecturersQuery } from "./-client/queries";
import { AdminLecturerRow, lecturerTableColumns } from "./-components/AdminLecturerRow";
import { LecturerForm } from "./-components/LecturerFormModal";
import { LecturerInspector } from "./-components/LecturerInspector";

export const Route = createFileRoute("/dashboard/_authenticated/lecturers/")({
  validateSearch: validateAdminListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(adminLecturersQuery())),
  pendingComponent: DashboardRoutePending,
  component: AdminLecturersPage,
});

function AdminLecturersPage() {
  const initialData = Route.useLoaderData();

  return (
    <CatalogManagementPage
      title="Lecturers"
      record="lecturer"
      pluralLabel="lecturers"
      addLabel="Add lecturer"
      filterAriaLabel="Lecturer status filters"
      searchPlaceholder="Filter lecturer name or slug…"
      searchAriaLabel="Filter lecturers"
      inspectorTitle="Lecturer details"
      errorMessage="Could not load lecturers. Refresh or sign in again."
      saveErrorMessage="Could not save lecturer. Refresh and try again."
      deleteSummary="This hides the lecturer from public listings and new review submissions. Existing reviews stay preserved and you can restore them anytime."
      restoreSummary="This restores the lecturer to the public directory and makes them available for new review submissions again."
      emptyIcon={<RiUserVoiceLine />}
      emptyCopy={{
        searchTitle: "No matching lecturers",
        searchDescription:
          "Try another search term or clear the search to see catalogue lecturers.",
        activeTitle: "No lecturers yet",
        activeDescription:
          "Lecturers in the catalogue can be selected on public review pages. Add a lecturer if someone is missing.",
        deletedTitle: "No deleted lecturers",
        deletedDescription:
          "Deleted lecturers are kept here so they can be restored without removing their review history.",
      }}
      columns={lecturerTableColumns}
      tableHeader={
        <>
          <span>Lecturer</span>
          <span className="text-right">Reviews</span>
          <span className="text-right">Actions</span>
        </>
      }
      formModalClassName="max-w-[440px]"
      initialHasRows={initialData.hasRows}
      listQuery={adminLecturersQuery}
      publicQueryKey={["lecturer-reviews"]}
      create={(values: LecturerFields) => createAdminLecturer({ data: values })}
      update={(lecturerId, values: LecturerFields) =>
        updateAdminLecturer({ data: { lecturerId, ...values } })
      }
      changeLifecycle={(input: LecturerLifecycleInput) =>
        changeAdminLecturerLifecycle({ data: input })
      }
      renderRow={(lecturer, { selected, onSelect, onEdit, onLifecycle }) => (
        <AdminLecturerRow
          key={lecturer.id}
          lecturer={lecturer}
          selected={selected}
          onSelect={onSelect}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      )}
      renderInspector={(lecturer, { onEdit, onLifecycle }) => (
        <LecturerInspector
          key={lecturer.id}
          lecturer={lecturer}
          onEdit={onEdit}
          onLifecycle={onLifecycle}
        />
      )}
      renderForm={({ item, pending, error, onClose, onSubmit }) => (
        <LecturerForm
          lecturer={item}
          pending={pending}
          error={error}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    />
  );
}
