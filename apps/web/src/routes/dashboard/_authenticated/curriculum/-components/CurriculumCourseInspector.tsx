import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumId, PrerequisiteTiming } from "@g13/domain/curricula";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { RelationField } from "@/routes/dashboard/_authenticated/-components/RelationField";
import { adminCourseOptionsQuery } from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { prerequisiteRejection } from "@/server/curricula/errors";
import { linkAdminCatalogCourse, setAdminPrerequisites } from "@/server/curricula/handler";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import type { AdminCurriculumCourse } from "./CurriculumCourseRow";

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
  const catalog = useQuery(adminCourseOptionsQuery());
  const target = { curriculumId, curriculumCourseId: course.id };
  const prerequisiteOptions = courses
    .filter((entry) => entry.id !== course.id)
    .map((entry) => ({ id: entry.id, label: entry.title, detail: entry.code || undefined }));
  const withTiming = (timing: PrerequisiteTiming) =>
    course.prerequisites.filter((edge) => edge.timing === timing).map((edge) => edge.id);
  const requiredBy = courses.filter((entry) =>
    entry.prerequisites.some((edge) => edge.id === course.id),
  );
  const titleOf = (id: string) => courses.find((entry) => entry.id === id)?.title ?? id;
  const prerequisiteSaveError = (error: unknown) => {
    const rejection = prerequisiteRejection(error);
    if (!rejection) return relationSaveError(error);
    if (rejection.reason === "cycle" && rejection.cycle.length > 0)
      return `That would need a course before itself: ${rejection.cycle.map(titleOf).join(" → ")}.`;
    return prerequisiteErrors[rejection.reason];
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const savePrerequisites = (timing: PrerequisiteTiming) => async (ids: CurriculumCourseId[]) => {
    await setAdminPrerequisites({ data: { ...target, timing, prerequisiteIds: ids } });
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
        <AdminInspectorMetaRow label="ID" valueClassName="break-all font-mono text-text-sub-600">
          {course.id}
        </AdminInspectorMetaRow>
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
            <li key={index} className="space-y-0.5 px-3 py-2 text-paragraph-xs">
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
                <Typography
                  as="p"
                  variant="caption"
                  color="muted"
                  title="Prerequisites as the source prints them"
                >
                  {placement.prerequisiteRaw}
                </Typography>
              )}
            </li>
          ))}
        </ul>
      </section>

      <RelationField<CourseId>
        label="Catalog course"
        single
        options={catalog.data ?? []}
        value={course.courseId ? [course.courseId] : []}
        disabled={!catalog.data}
        placeholder={course.courseId ? "Replace…" : "Link a catalog course…"}
        emptyText="No catalog courses match this search."
        errorMessage={relationSaveError}
        onChange={async ([courseId]) => {
          await linkAdminCatalogCourse({ data: { ...target, courseId: courseId ?? null } });
          await refresh();
        }}
      />
      <RelationField
        label="Prerequisites"
        options={prerequisiteOptions}
        value={withTiming("before")}
        placeholder="Add a course taken before…"
        emptyText="No courses match this search."
        errorMessage={prerequisiteSaveError}
        onChange={savePrerequisites("before")}
      />
      <RelationField
        label="Corequisites"
        options={prerequisiteOptions}
        value={withTiming("concurrent")}
        placeholder="Add a course taken with it…"
        emptyText="No courses match this search."
        errorMessage={prerequisiteSaveError}
        onChange={savePrerequisites("concurrent")}
      />

      <div>
        <RelationField
          label="Required by"
          single
          options={prerequisiteOptions.filter(
            (option) => !requiredBy.some((entry) => entry.id === option.id),
          )}
          value={[]}
          placeholder="Add a course that needs this one…"
          emptyText="No courses match this search."
          errorMessage={prerequisiteSaveError}
          onChange={async ([dependentId]) => {
            const dependent = courses.find((entry) => entry.id === dependentId);
            if (!dependent) return;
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
            await refresh();
          }}
        />
        {requiredBy.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1">
            {requiredBy.map((entry) => (
              <li key={entry.id}>
                <Button.Root
                  size="xxsmall"
                  variant="neutral"
                  mode="stroke"
                  onClick={() => onSelect(entry.id)}
                >
                  {entry.title}
                </Button.Root>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminInspectorPanel>
  );
}
