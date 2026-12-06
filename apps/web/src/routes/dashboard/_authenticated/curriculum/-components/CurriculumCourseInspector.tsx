import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumId, PrerequisiteTiming } from "@g13/domain/curricula";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import {
  RelationField,
  type RelationOption,
} from "@/routes/dashboard/_authenticated/-components/RelationField";
import { adminCourseOptionsQuery } from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { prerequisiteRejection } from "@/server/curricula/errors";
import { linkAdminCatalogCourse, setAdminPrerequisites } from "@/server/curricula/handler";
import { Badge } from "@/ui/badge";
import { Typography } from "@/ui/typography";
import { textOnly, type AdminCurriculumCourse } from "./CurriculumCourseRow";

const prerequisiteErrors = {
  unknown: "That course is not in this curriculum. Refresh and try again.",
  self: "A course cannot be its own prerequisite.",
  cycle: "That would make a course a prerequisite of itself through other courses.",
};

export function CurriculumCourseInspector({
  curriculumId,
  course,
  courses,
  onSelect,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
  courses: readonly AdminCurriculumCourse[];
  onSelect: (id: CurriculumCourseId) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const catalog = useQuery(adminCourseOptionsQuery());
  const target = { curriculumId, curriculumCourseId: course.id };
  const prerequisiteOptions = courses
    .filter((entry) => entry.id !== course.id)
    .map((entry) => ({
      id: entry.id,
      label: entry.title,
      detail: entry.code || undefined,
    }));
  const withTiming = (timing: PrerequisiteTiming) =>
    course.prerequisites.filter((edge) => edge.timing === timing).map((edge) => edge.id);
  const unlinked = textOnly(course);
  const titleOf = (id: string) => courses.find((entry) => entry.id === id)?.title ?? id;
  const prerequisiteSaveError = (error: unknown) => {
    const rejection = prerequisiteRejection(error);
    if (!rejection) return relationSaveError(error);
    if (rejection.reason === "cycle" && rejection.cycle.length > 0)
      return `Prerequisite cycle: ${rejection.cycle.map(titleOf).join(" → ")}.`;
    return prerequisiteErrors[rejection.reason];
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const savePrerequisites = (timing: PrerequisiteTiming) => async (ids: CurriculumCourseId[]) => {
    await setAdminPrerequisites({
      data: { ...target, timing, prerequisiteIds: ids },
    });
    await refresh();
  };

  return (
    <AdminInspectorPanel title="Course details" ariaLabel="Selected curriculum course details">
      <div>
        <Typography as="h2" variant="label" className="break-words">
          {course.title}
        </Typography>
        <Typography variant="caption" color="muted" className="mt-1 block break-words">
          {course.englishTitle}
        </Typography>
      </div>
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="Code" valueClassName="break-words font-mono">
          {course.code || "—"}
        </AdminInspectorMetaRow>
        {course.id !== course.code && (
          <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
            {course.id}
          </AdminInspectorMetaRow>
        )}
      </AdminInspectorMeta>

      <section aria-labelledby="curriculum-placements-heading">
        <Typography
          id="curriculum-placements-heading"
          variant="labelSmall"
          color="strong"
          className="mb-1.5"
        >
          Placements
        </Typography>
        <ul className="divide-y divide-stroke-soft-200 rounded-10 border border-stroke-soft-200">
          {course.placements.map((placement, index) => (
            <li key={index} className="space-y-1 px-3 py-2 text-paragraph-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate">{placement.group || placement.label}</span>
                <span className="shrink-0 tabular-nums text-text-sub-600">
                  {[
                    placement.semesterLabel && `Sem ${placement.semesterLabel}`,
                    placement.credits !== null && `${placement.credits} SKS`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              {placement.prerequisiteRaw && placement.prerequisiteRaw !== "-" && (
                <Typography as="p" variant="caption" color="muted">
                  Printed prerequisites:{" "}
                  <span className="text-text-strong-950">{placement.prerequisiteRaw}</span>
                  {unlinked && (
                    <Badge.Root variant="warning" className="ms-1.5 align-middle">
                      Not linked
                    </Badge.Root>
                  )}
                </Typography>
              )}
            </li>
          ))}
        </ul>
      </section>

      <RelationField
        label="Prerequisites"
        options={prerequisiteOptions}
        value={withTiming("before")}
        placeholder="Add a course taken before…"
        emptyText="No courses match this search."
        errorMessage={prerequisiteSaveError}
        onChange={savePrerequisites("before")}
        onOpen={onSelect}
      />
      <RelationField
        label="Corequisites"
        options={prerequisiteOptions}
        value={withTiming("concurrent")}
        placeholder="Add a course taken with it…"
        emptyText="No courses match this search."
        errorMessage={prerequisiteSaveError}
        onChange={savePrerequisites("concurrent")}
        onOpen={onSelect}
      />

      <RequiredByField
        curriculumId={curriculumId}
        course={course}
        courses={courses}
        options={prerequisiteOptions}
        errorMessage={prerequisiteSaveError}
        onSaved={refresh}
        onSelect={onSelect}
      />
      <RelationField<CourseId>
        label="Catalog course"
        single
        options={catalog.data ?? []}
        value={course.courseId ? [course.courseId] : []}
        disabled={!catalog.data}
        placeholder={course.courseId ? "Replace…" : "Link a catalog course…"}
        emptyText="No catalog courses match this search."
        errorMessage={relationSaveError}
        onOpen={(courseId) => void navigate({ to: "/dashboard/courses", search: { q: courseId } })}
        onChange={async ([courseId]) => {
          await linkAdminCatalogCourse({
            data: { ...target, courseId: courseId ?? null },
          });
          await refresh();
        }}
      />
    </AdminInspectorPanel>
  );
}

/**
 * The courses that need this one. Adding a course gives it this one as its last prerequisite;
 * removing one drops the link whatever its timing. A chip opens that course.
 */
function RequiredByField({
  curriculumId,
  course,
  courses,
  options,
  errorMessage,
  onSaved,
  onSelect,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
  courses: readonly AdminCurriculumCourse[];
  options: readonly RelationOption<CurriculumCourseId>[];
  errorMessage: (error: unknown) => string;
  onSaved: () => Promise<unknown>;
  onSelect: (id: CurriculumCourseId) => void;
}) {
  const requiredBy = courses.filter((entry) =>
    entry.prerequisites.some((edge) => edge.id === course.id),
  );
  const ids = requiredBy.map((entry) => entry.id);
  async function save(next: CurriculumCourseId[]) {
    const added = courses.filter((entry) => next.includes(entry.id) && !ids.includes(entry.id));
    const removed = requiredBy.filter((entry) => !next.includes(entry.id));
    for (const dependent of added)
      await setAdminPrerequisites({
        data: {
          curriculumId,
          curriculumCourseId: dependent.id,
          timing: "before",
          prerequisiteIds: [
            ...dependent.prerequisites
              .filter((edge) => edge.timing === "before")
              .map((edge) => edge.id),
            course.id,
          ],
        },
      });
    for (const dependent of removed) {
      const edge = dependent.prerequisites.find((entry) => entry.id === course.id);
      if (!edge) continue;
      await setAdminPrerequisites({
        data: {
          curriculumId,
          curriculumCourseId: dependent.id,
          timing: edge.timing,
          prerequisiteIds: dependent.prerequisites
            .filter((entry) => entry.timing === edge.timing && entry.id !== course.id)
            .map((entry) => entry.id),
        },
      });
    }
    await onSaved();
  }
  return (
    <RelationField
      label="Required by"
      options={options}
      value={ids}
      placeholder="Add a course that needs this one…"
      emptyText="No courses match this search."
      errorMessage={errorMessage}
      onChange={save}
      onOpen={onSelect}
    />
  );
}
