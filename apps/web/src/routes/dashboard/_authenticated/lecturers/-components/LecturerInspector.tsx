import {
  AdminInspectorHeader,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
  AdminInspectorTimeRow,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { CatalogInspectorActions } from "@/routes/dashboard/_authenticated/-components/CatalogLifecycleActions";
import { RecordStatusBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import type { LecturerLifecycleInput } from "@/server/lecturers/schemas";
import { setAdminLecturerCourses } from "@/server/teaching/handler";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadFailure } from "@/routes/dashboard/_authenticated/-components/LoadFailure";
import { RelationField } from "@/routes/dashboard/_authenticated/-components/RelationField";
import {
  adminCourseOptionsQuery,
  retryFailedLoads,
} from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { adminLecturerCoursesQuery } from "../-client/queries";
import type { AdminLecturer } from "./AdminLecturerRow";

function LecturerCourses({ lecturer }: { lecturer: AdminLecturer }) {
  const queryClient = useQueryClient();
  const courses = useQuery(adminLecturerCoursesQuery(lecturer.id));
  const options = useQuery(adminCourseOptionsQuery());
  const retry = retryFailedLoads(courses, options);
  return retry ? (
    <LoadFailure message="Could not load courses." onRetry={retry} />
  ) : (
    <RelationField
      label="Courses"
      options={options.data ?? []}
      value={courses.data?.map((course) => course.id) ?? []}
      disabled={!courses.data || !options.data}
      placeholder="Add a course…"
      emptyText="No courses match this search."
      errorMessage={relationSaveError}
      onChange={async ({ add, remove }) => {
        await setAdminLecturerCourses({ data: { lecturerId: lecturer.id, add, remove } });
        await queryClient.invalidateQueries({ queryKey: ["admin"] });
      }}
    />
  );
}

export function LecturerInspector({
  lecturer,
  onEdit,
  onLifecycle,
}: {
  lecturer: AdminLecturer;
  onEdit: (lecturer: AdminLecturer) => void;
  onLifecycle: (input: LecturerLifecycleInput, label: string) => void;
}) {
  const deleted = lecturer.deletedAt !== null;

  return (
    <AdminInspectorPanel
      title="Lecturer details"
      ariaLabel="Selected lecturer details"
      footer={
        <CatalogInspectorActions
          deleted={deleted}
          restoreLabel="Restore lecturer"
          onEdit={() => onEdit(lecturer)}
          onDelete={() => onLifecycle({ lecturerId: lecturer.id, action: "delete" }, lecturer.name)}
          onRestore={() =>
            onLifecycle({ lecturerId: lecturer.id, action: "restore" }, lecturer.name)
          }
        />
      }
    >
      <AdminInspectorHeader title={lecturer.name} badge={<RecordStatusBadge deleted={deleted} />} />
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="Slug" valueClassName="break-all font-mono text-text-sub-600">
          {lecturer.id}
        </AdminInspectorMetaRow>
        <AdminInspectorMetaRow label="Reviews" valueClassName="tabular-nums">
          {lecturer.reviewCount}
        </AdminInspectorMetaRow>
        {lecturer.deletedAt && <AdminInspectorTimeRow label="Deleted" date={lecturer.deletedAt} />}
      </AdminInspectorMeta>
      {!deleted && <LecturerCourses lecturer={lecturer} />}
    </AdminInspectorPanel>
  );
}
