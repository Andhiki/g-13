import {
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { CatalogInspectorActions } from "@/routes/dashboard/_authenticated/-components/CatalogLifecycleActions";
import { RecordStatusBadge } from "@/routes/dashboard/_authenticated/-components/RecordStatusBadge";
import { formatAbsoluteTime, formatRelativeTime } from "@/date-format";
import { Typography } from "@/ui/typography";
import type { CourseLifecycleInput } from "@/server/courses/schemas";
import { setAdminCourseLecturers } from "@/server/teaching/handler";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RelationField } from "@/routes/dashboard/_authenticated/-components/RelationField";
import { adminLecturerOptionsQuery } from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { adminCourseCurriculaQuery, adminCourseLecturersQuery } from "../-client/queries";
import type { AdminCourse } from "./AdminCourseRow";

function CourseRelations({ course }: { course: AdminCourse }) {
  const queryClient = useQueryClient();
  const lecturers = useQuery(adminCourseLecturersQuery(course.id));
  const options = useQuery(adminLecturerOptionsQuery());
  const curricula = useQuery(adminCourseCurriculaQuery(course.id));

  return (
    <>
      <RelationField
        label="Lecturers"
        options={options.data ?? []}
        value={lecturers.data?.map((lecturer) => lecturer.id) ?? []}
        disabled={!lecturers.data || !options.data}
        placeholder="Add a lecturer…"
        emptyText="No lecturers match this search."
        errorMessage={relationSaveError}
        onChange={async (lecturerIds) => {
          await setAdminCourseLecturers({ data: { courseId: course.id, lecturerIds } });
          await queryClient.invalidateQueries({ queryKey: ["admin"] });
        }}
      />
      <section aria-labelledby="course-curricula-heading">
        <Typography
          id="course-curricula-heading"
          variant="labelSmall"
          color="strong"
          className="mb-1.5"
        >
          Curricula
        </Typography>
        {curricula.data?.length === 0 && (
          <Typography variant="caption" color="muted">
            No curriculum lists this course.
          </Typography>
        )}
        <ul className="space-y-1">
          {curricula.data?.map((entry) => (
            <li key={`${entry.curriculumId}/${entry.id}`}>
              <Link
                to="/dashboard/curriculum"
                search={{ edition: entry.curriculumId, course: entry.id }}
                className="flex items-baseline gap-2 rounded-md px-1.5 py-1 text-paragraph-xs hover:bg-bg-weak-50"
              >
                <span className="shrink-0 text-text-sub-600">{entry.edition}</span>
                <span className="min-w-0 flex-1 truncate font-mono">
                  {entry.code || entry.title}
                </span>
                {entry.semesters.length > 0 && (
                  <span className="shrink-0 tabular-nums text-text-sub-600">
                    Sem {entry.semesters.join(", ")}
                  </span>
                )}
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
      <div>
        <div className="flex items-start justify-between gap-2">
          <Typography as="h2" variant="label" className="min-w-0 break-words">
            {course.nameId}
          </Typography>
          <RecordStatusBadge deleted={deleted} />
        </div>
        <Typography variant="caption" color="muted" className="mt-1 block break-words">
          {course.nameEn}
        </Typography>
      </div>
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="Code" valueClassName="break-words font-mono">
          {course.code}
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
          {course.id}
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="Reviews" valueClassName="tabular-nums">
          {course.reviewCount}
        </AdminInspectorMetaRow>
        {course.deletedAt && (
          <AdminInspectorMetaRow
            label="Deleted"
            title={formatAbsoluteTime(course.deletedAt.getTime(), "en")}
          >
            {formatRelativeTime(course.deletedAt.getTime(), "en")}
          </AdminInspectorMetaRow>
        )}
      </AdminInspectorMeta>
      {!deleted && <CourseRelations course={course} />}
    </AdminInspectorPanel>
  );
}
