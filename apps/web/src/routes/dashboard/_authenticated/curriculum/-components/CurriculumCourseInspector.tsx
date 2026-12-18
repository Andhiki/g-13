import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumId, PrerequisiteTiming } from "@g13/domain/curricula";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { RelationField } from "@/routes/dashboard/_authenticated/-components/RelationField";
import type { RelationOption } from "@/routes/dashboard/_authenticated/-components/RelationField";
import { adminCourseOptionsQuery } from "@/routes/dashboard/_authenticated/-client/relation-options";
import { relationSaveError } from "@/routes/dashboard/_authenticated/-client/relation-save-error";
import { prerequisiteRejection } from "@/server/curricula/errors";
import { linkAdminCatalogCourse, setAdminPrerequisites } from "@/server/curricula/handler";
import { Typography } from "@/ui/typography";
import { CurriculumCourseActions, PlacementsSection } from "./CurriculumCourseEditing";
import { notLinkedAppearance, timingChipTint } from "../-client/curriculum-enums";
import { textOnly } from "../-client/curriculum-course";
import type { AdminCurriculumCourse } from "../-client/curriculum-course";
import { curriculumEditInvalidation } from "../-client/queries";
import { EnumBadge } from "./EnumBadge";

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
  onDeleted,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
  courses: readonly AdminCurriculumCourse[];
  onSelect: (id: CurriculumCourseId) => void;
  onDeleted: () => void;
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
    if (rejection.reason === "cycle" && rejection.cycle.length > 0) {
      return `Prerequisite cycle: ${rejection.cycle.map(titleOf).join(" → ")}.`;
    }
    return prerequisiteErrors[rejection.reason];
  };
  const refresh = () => queryClient.invalidateQueries(curriculumEditInvalidation);
  const savePrerequisites = (timing: PrerequisiteTiming) => async (ids: CurriculumCourseId[]) => {
    await setAdminPrerequisites({
      data: { ...target, timing, prerequisiteIds: ids },
    });
    await refresh();
  };

  return (
    <AdminInspectorPanel
      title="Course details"
      ariaLabel="Selected curriculum course details"
      footer={
        <CurriculumCourseActions
          curriculumId={curriculumId}
          course={course}
          onDeleted={onDeleted}
        />
      }
    >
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

      <PlacementsSection
        curriculumId={curriculumId}
        course={course}
        renderNote={(placement) =>
          placement.prerequisiteRaw &&
          placement.prerequisiteRaw !== "-" && (
            <Typography as="p" variant="caption" color="muted">
              Printed prerequisites:{" "}
              <span className="text-text-strong-950">{placement.prerequisiteRaw}</span>
              {unlinked && (
                <span className="ms-1.5 inline-flex align-middle">
                  <EnumBadge appearance={notLinkedAppearance} />
                </span>
              )}
            </Typography>
          )
        }
      />

      <RelationField
        label="Prerequisites"
        options={prerequisiteOptions}
        value={withTiming("before")}
        placeholder="Add a course taken before…"
        emptyText="No courses match this search."
        errorMessage={prerequisiteSaveError}
        onChange={savePrerequisites("before")}
        chipStyle={() => timingChip("before")}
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
        chipStyle={() => timingChip("concurrent")}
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
        label="Same course as"
        single
        chipShowsDetail
        options={catalog.data ?? []}
        value={course.courseId ? [course.courseId] : []}
        disabled={!catalog.data}
        placeholder={course.courseId ? "Change…" : "Pick the matching course…"}
        emptyText="No courses match this search."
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
  onSaved: () => Promise<void>;
  onSelect: (id: CurriculumCourseId) => void;
}) {
  // Each course that needs this one, with the timing of its edge.
  const links = courses.flatMap((dependent) =>
    dependent.prerequisites
      .filter((edge) => edge.id === course.id)
      .map((edge) => ({ dependent, timing: edge.timing })),
  );
  const timingOf = new Map(links.map(({ dependent, timing }) => [dependent.id, timing]));
  async function save(next: CurriculumCourseId[]) {
    const chosen = new Set(next);
    const added = courses.filter((entry) => chosen.has(entry.id) && !timingOf.has(entry.id));
    const removed = links.filter(({ dependent }) => !chosen.has(dependent.id));
    await Promise.all([
      ...added.map((dependent) =>
        setAdminPrerequisites({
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
        }),
      ),
      ...removed.map(({ dependent, timing }) =>
        setAdminPrerequisites({
          data: {
            curriculumId,
            curriculumCourseId: dependent.id,
            timing,
            prerequisiteIds: dependent.prerequisites
              .filter((entry) => entry.timing === timing && entry.id !== course.id)
              .map((entry) => entry.id),
          },
        }),
      ),
    ]);
    await onSaved();
  }
  return (
    <RelationField
      label="Required by"
      options={options}
      value={links.map(({ dependent }) => dependent.id)}
      placeholder="Add a course that needs this one…"
      emptyText="No courses match this search."
      errorMessage={errorMessage}
      onChange={save}
      onOpen={onSelect}
      chipStyle={(id) => {
        const timing = timingOf.get(id);
        return timing && timingChip(timing);
      }}
    />
  );
}

function timingChip(timing: PrerequisiteTiming) {
  return { className: timingChipTint[timing] };
}
