import { useState } from "react";
import { RiAddLine, RiDeleteBinLine, RiEditLine } from "@remixicon/react";
import type { CurriculumId, Placement } from "@g13/domain/curricula";
import { AdminFormModal } from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { AdminInspectorActions } from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { ConfirmActionModal } from "@/routes/dashboard/_authenticated/-components/ConfirmActionModal";
import { EnumBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import {
  deleteAdminCoursePlacement,
  deleteAdminCurriculumCourse,
  saveAdminCoursePlacement,
  updateAdminCurriculumCourse,
} from "@/server/curricula/handler";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { Button } from "@/ui/button";
import { CompactButton } from "@/ui/compact-button";
import { Typography } from "@/ui/typography";
import { textOnly } from "../-client/curriculum-course";
import type { AdminCurriculumCourse } from "../-client/curriculum-course";
import { notLinkedAppearance } from "../-client/curriculum-enums";
import { useCurriculumMutation } from "../-client/queries";
import { CurriculumCourseFormModal } from "./CurriculumCourseFormModal";
import { PlacementForm } from "./PlacementFormModal";

/** Where the edition lists the course, each placement editable and removable. */
export function PlacementsSection({
  curriculumId,
  course,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
}) {
  const target = { curriculumId, curriculumCourseId: course.id };
  const [editing, setEditing] = useState<{
    position: number | null;
    placement: Placement | null;
  }>();
  const [removing, setRemoving] = useState<number>();
  const save = useCurriculumMutation(
    (placement: Placement) =>
      saveAdminCoursePlacement({
        data: { ...target, position: editing?.position ?? null, placement },
      }),
    "Could not save the placement. Try again.",
    () => setEditing(undefined),
  );
  const remove = useCurriculumMutation(
    (position: number) => deleteAdminCoursePlacement({ data: { ...target, position } }),
    "Could not remove the placement. Try again.",
    () => setRemoving(undefined),
  );

  return (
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
        {course.placements.map(({ position, ...placement }) => (
          <li key={position} className="space-y-1 py-2 ps-3 pe-2 text-paragraph-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <EnumBadge appearance={categoryAppearance[placement.label]} />
                {placement.group !== placement.label && (
                  <span className="truncate">{placement.group}</span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <span className="tabular-nums text-text-sub-600">
                  {[
                    placement.semesterLabel && `Sem ${placement.semesterLabel}`,
                    placement.credits !== null && `${placement.credits} SKS`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <CompactButton
                  aria-label="Edit placement"
                  title="Edit placement"
                  onClick={() => {
                    save.reset();
                    setEditing({ position, placement });
                  }}
                >
                  <RiEditLine aria-hidden="true" className="size-3.5" />
                </CompactButton>
                <CompactButton
                  aria-label="Remove placement"
                  title={
                    course.placements.length > 1
                      ? "Remove placement"
                      : "A course keeps one placement; delete the course instead"
                  }
                  disabled={course.placements.length === 1}
                  onClick={() => {
                    remove.reset();
                    setRemoving(position);
                  }}
                >
                  <RiDeleteBinLine aria-hidden="true" className="size-3.5" />
                </CompactButton>
              </span>
            </div>
            {placement.prerequisiteRaw && placement.prerequisiteRaw !== "-" && (
              <Typography as="p" variant="caption" color="muted">
                Printed prerequisites:{" "}
                <span className="text-text-strong-950">{placement.prerequisiteRaw}</span>
                {textOnly(course) && (
                  <span className="ms-1.5 inline-flex align-middle">
                    <EnumBadge appearance={notLinkedAppearance} />
                  </span>
                )}
              </Typography>
            )}
          </li>
        ))}
      </ul>
      <Button.Root
        size="xxsmall"
        variant="neutral"
        mode="ghost"
        className="mt-1.5"
        onClick={() => {
          save.reset();
          setEditing({ position: null, placement: null });
        }}
      >
        <RiAddLine aria-hidden="true" className="size-3.5" />
        Add placement
      </Button.Root>
      <AdminFormModal
        open={editing !== undefined}
        pending={save.isPending}
        formKey={String(editing?.position ?? "new")}
        contentClassName="max-w-[640px]"
        onClose={() => setEditing(undefined)}
      >
        <PlacementForm
          placement={editing?.placement ?? null}
          pending={save.isPending}
          error={save.errorMessage}
          onClose={() => setEditing(undefined)}
          onSubmit={(placement) => save.mutate(placement)}
        />
      </AdminFormModal>
      <ConfirmActionModal
        open={removing !== undefined}
        title="Remove placement?"
        description={`${course.title} will no longer be listed there.`}
        confirmLabel="Remove placement"
        destructive
        pending={remove.isPending}
        error={remove.errorMessage}
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          if (removing !== undefined) remove.mutate(removing);
        }}
      />
    </section>
  );
}

/** Edit the course's code and titles, or remove it from the edition. */
export function CurriculumCourseActions({
  curriculumId,
  course,
  onDeleted,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
  onDeleted: () => void;
}) {
  const target = { curriculumId, curriculumCourseId: course.id };
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const update = useCurriculumMutation(
    (details: { code: string; title: string; englishTitle: string }) =>
      updateAdminCurriculumCourse({ data: { ...target, ...details } }),
    "Could not save the course. Try again.",
    () => setEditing(false),
  );
  const remove = useCurriculumMutation(
    () => deleteAdminCurriculumCourse({ data: target }),
    "Could not delete the course. Try again.",
    () => {
      setDeleting(false);
      onDeleted();
    },
  );

  return (
    <>
      <AdminInspectorActions
        actions={[
          {
            label: "Edit",
            Icon: RiEditLine,
            tone: "neutral",
            onClick: () => {
              update.reset();
              setEditing(true);
            },
          },
          {
            label: "Delete",
            Icon: RiDeleteBinLine,
            tone: "error",
            onClick: () => {
              remove.reset();
              setDeleting(true);
            },
          },
        ]}
      />
      <CurriculumCourseFormModal
        open={editing}
        course={course}
        pending={update.isPending}
        error={update.errorMessage}
        onClose={() => setEditing(false)}
        onSubmit={({ code, title, englishTitle }) => update.mutate({ code, title, englishTitle })}
      />
      <ConfirmActionModal
        open={deleting}
        title="Delete course?"
        description={`${course.title} and its placements and prerequisite links will be removed from this edition.`}
        confirmLabel="Delete course"
        destructive
        pending={remove.isPending}
        error={remove.errorMessage}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
