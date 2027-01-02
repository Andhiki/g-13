import {
  AdminInspectorHeader,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
  AdminInspectorTimeRow,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { CatalogInspectorActions } from "@/routes/dashboard/_authenticated/-components/CatalogLifecycleActions";
import { RecordStatusBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import { Typography } from "@/ui/typography";
import type { CourseLifecycleInput } from "@/server/courses/schemas";
import { setAdminCourseLecturers } from "@/server/teaching/handler";
import { Link } from "@tanstack/react-router";
import { RiArrowRightSLine } from "@remixicon/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadFailure } from "@/routes/dashboard/_authenticated/-components/LoadFailure";
import { RelationField } from "@/routes/dashboard/_authenticated/-components/RelationField";
import {
  adminLecturerOptionsQuery,
  retryFailedLoads,
} from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { adminCourseCurriculaQuery, adminCourseLecturersQuery } from "../-client/queries";
import type { AdminCourse } from "./AdminCourseRow";

function CourseRelations({ course }: { course: AdminCourse }) {
  const queryClient = useQueryClient();
  const lecturers = useQuery(adminCourseLecturersQuery(course.id));
  const options = useQuery(adminLecturerOptionsQuery());
  const curricula = useQuery(adminCourseCurriculaQuery(course.id));
  const retryLecturers = retryFailedLoads(lecturers, options);

  return (
    <>
      {retryLecturers ? (
        <LoadFailure message="Could not load lecturers." onRetry={retryLecturers} />
      ) : (
        <RelationField
          label="Lecturers"
          options={options.data ?? []}
          value={lecturers.data?.map((lecturer) => lecturer.id) ?? []}
          disabled={!lecturers.data || !options.data}
          placeholder="Add a lecturer…"
          emptyText="No lecturers match this search."
          errorMessage={relationSaveError}
          onChange={async ({ add, remove }) => {
            await setAdminCourseLecturers({
              data: { courseId: course.id, add, remove },
            });
            await queryClient.invalidateQueries({ queryKey: ["admin"] });
          }}
        />
      )}
      <section aria-labelledby="course-curricula-heading">
        <Typography
          id="course-curricula-heading"
          variant="labelSmall"
          color="strong"
          className="mb-1.5"
        >
          Curricula
        </Typography>
        {curricula.isLoadingError && (
          <LoadFailure
            message="Could not load curricula."
            onRetry={() => void curricula.refetch()}
          />
        )}
        {curricula.data?.length === 0 && (
          <Typography variant="caption" color="muted">
            No curriculum lists this course.
          </Typography>
        )}
        <ul className="divide-y divide-stroke-soft-200 overflow-hidden rounded-10 border border-stroke-soft-200 empty:hidden">
          {curricula.data?.map((entry) => (
            <li key={`${entry.curriculumId}/${entry.id}`}>
              <Link
                to="/dashboard/curriculum"
                search={{ edition: entry.curriculumId, course: entry.id }}
                className="flex items-center gap-2 px-3 py-2 text-paragraph-xs hover:bg-bg-weak-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{entry.edition}</span>
                  <span className="block truncate font-mono text-text-sub-600">
                    {entry.code || entry.title}
                  </span>
                </span>
                {entry.semesters.length > 0 && (
                  <span className="shrink-0 tabular-nums text-text-sub-600">
                    Sem {entry.semesters.join(", ")}
                  </span>
                )}
                <RiArrowRightSLine
                  aria-hidden="true"
                  className="size-4 shrink-0 text-text-soft-400"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function CourseInspector({
  course,
  onEdit,
  onLifecycle,
}: {
  course: AdminCourse;
  onEdit: (course: AdminCourse) => void;
  onLifecycle: (input: CourseLifecycleInput, label: string) => void;
}) {
  const deleted = course.deletedAt !== null;
  const label = `${course.code} · ${course.nameId}`;

  return (
    <AdminInspectorPanel
      title="Course details"
      ariaLabel="Selected course details"
      footer={
        <CatalogInspectorActions
          deleted={deleted}
          restoreLabel="Restore course"
          onEdit={() => onEdit(course)}
          onDelete={() => onLifecycle({ courseId: course.id, action: "delete" }, label)}
          onRestore={() => onLifecycle({ courseId: course.id, action: "restore" }, label)}
        />
      }
    >
      <AdminInspectorHeader
        title={course.nameId}
        subtitle={course.nameEn}
        badge={<RecordStatusBadge deleted={deleted} />}
      />
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="Code" valueClassName="break-words font-mono">
          {course.code}
        </AdminInspectorMetaRow>
        {course.id !== course.code && (
          <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
            {course.id}
          </AdminInspectorMetaRow>
        )}
        <AdminInspectorMetaRow label="Reviews" valueClassName="tabular-nums">
          {course.reviewCount}
        </AdminInspectorMetaRow>
        {course.deletedAt && <AdminInspectorTimeRow label="Deleted" date={course.deletedAt} />}
      </AdminInspectorMeta>
      {!deleted && <CourseRelations course={course} />}
    </AdminInspectorPanel>
  );
}
