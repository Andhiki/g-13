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
      searchPlaceholder="Filter lecturer name or slug…"
      searchAriaLabel="Filter lecturers"
      deleteSummary="This hides the lecturer from public listings and new review submissions. Existing reviews stay preserved and you can restore them anytime."
      restoreSummary="This restores the lecturer to the public directory and makes them available for new review submissions again."
      emptyIcon={<RiUserVoiceLine />}
      emptyCopy={{
        searchDescription:
          "Try another search term or clear the search to see catalogue lecturers.",
        activeTitle: "No lecturers yet",
        activeDescription:
          "Lecturers in the catalogue can be selected on public review pages. Add a lecturer if someone is missing.",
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
      renderRow={(lecturer, ctx) => (
        <AdminLecturerRow key={lecturer.id} lecturer={lecturer} {...ctx} />
      )}
      renderInspector={(lecturer, ctx) => (
        <LecturerInspector key={lecturer.id} lecturer={lecturer} {...ctx} />
      )}
      renderForm={({ item, ...form }) => <LecturerForm lecturer={item} {...form} />}
    />
  );
}
