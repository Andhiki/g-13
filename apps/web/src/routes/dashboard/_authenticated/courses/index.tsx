import { createFileRoute } from "@tanstack/react-router";
import { RiBookOpenLine } from "@remixicon/react";
import {
  changeAdminCourseLifecycle,
  createAdminCourse,
  updateAdminCourse,
} from "@/server/courses/handler";
import { failureCode } from "@/server/failure-code";
import type { CourseFields, CourseLifecycleInput } from "@/server/courses/schemas";
import { loadAdminRoute } from "../-client/admin-query";
import { validateAdminListSearch } from "../-client/search-params";
import { CatalogManagementPage } from "../-components/CatalogManagementPage";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminCoursesQuery } from "./-client/queries";
import { AdminCourseRow, courseTableColumns } from "./-components/AdminCourseRow";
import { CourseForm } from "./-components/CourseFormModal";
import { CourseInspector } from "./-components/CourseInspector";

export const Route = createFileRoute("/dashboard/_authenticated/courses/")({
  validateSearch: validateAdminListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(adminCoursesQuery())),
  pendingComponent: DashboardRoutePending,
  component: AdminCoursesPage,
});

function AdminCoursesPage() {
  const initialData = Route.useLoaderData();

  return (
    <CatalogManagementPage
      title="Courses"
      record="course"
      searchPlaceholder="Filter code or course name…"
      searchAriaLabel="Filter courses"
      formatSaveError={(error, editing) =>
        !editing && failureCode(error) === "CONFLICT"
          ? "Another course already uses this code. It may be in the Deleted tab."
          : undefined
      }
      deleteSummary="This hides the course from public catalogs and new review submissions. Existing reviews stay preserved and you can restore it anytime."
      restoreSummary="This restores the course to public catalogs and makes it available for new review submissions again."
      emptyIcon={<RiBookOpenLine />}
      emptyCopy={{
        searchDescription: "Try another search term or clear the search to see catalogue courses.",
        activeTitle: "No courses yet",
        activeDescription:
          "Courses available for students to select in public reviews are managed here. Add a course if one is missing.",
        deletedDescription: "Deleted courses are kept here and can be restored to the review form.",
      }}
      columns={courseTableColumns}
      tableHeader={
        <>
          <span>Code</span>
          <span>Course</span>
          <span className="text-right">Reviews</span>
          <span className="text-right">Actions</span>
        </>
      }
      formModalClassName="max-w-[640px]"
      initialHasRows={initialData.hasRows}
      listQuery={adminCoursesQuery}
      publicQueryKey={["lecturer-reviews"]}
      create={(values: CourseFields) => createAdminCourse({ data: values })}
      update={(courseId, values: CourseFields) =>
        updateAdminCourse({ data: { courseId, ...values } })
      }
      changeLifecycle={(input: CourseLifecycleInput) => changeAdminCourseLifecycle({ data: input })}
      renderRow={(course, ctx) => <AdminCourseRow key={course.id} course={course} {...ctx} />}
      renderInspector={(course, ctx) => (
        <CourseInspector key={course.id} course={course} {...ctx} />
      )}
      renderForm={({ item, ...form }) => <CourseForm course={item} {...form} />}
    />
  );
}
