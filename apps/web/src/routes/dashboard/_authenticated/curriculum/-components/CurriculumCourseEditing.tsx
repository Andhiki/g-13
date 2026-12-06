import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RiAddLine, RiDeleteBinLine, RiEditLine } from "@remixicon/react";
import type { CurriculumId, Placement } from "@g13/domain/curricula";
import { AdminInspectorActions } from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { ConfirmActionModal } from "@/routes/dashboard/_authenticated/-components/ConfirmActionModal";
import { curriculumEditRejection } from "@/server/curricula/errors";
import {
  deleteAdminCoursePlacement,
  deleteAdminCurriculumCourse,
  saveAdminCoursePlacement,
  updateAdminCurriculumCourse,
} from "@/server/curricula/handler";
import { Button } from "@/ui/button";
import { CompactButton } from "@/ui/compact-button";
import { Typography } from "@/ui/typography";
import { CurriculumCourseFormModal } from "./CurriculumCourseFormModal";
import type { AdminCurriculumCourse } from "./CurriculumCourseRow";
import { categoryAppearance, EnumBadge } from "./CurriculumEnums";
import { PlacementFormModal } from "./PlacementFormModal";

const rejections = {
  "id-taken": "Another course in this edition has that ID.",
  "in-rules": "The roadmap's planning rules use this course, so it can't be removed.",
  "last-placement": "A course needs at least one placement. Remove the course instead.",
};

/** The message for a failed curriculum edit. */
export function curriculumEditError(error: unknown, fallback: string): string {
  const reason = curriculumEditRejection(error);
  return reason ? rejections[reason] : fallback;
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["admin"] });
}

/** Where the edition lists the course, each placement editable and removable. */
export function PlacementsSection({
  curriculumId,
  course,
  renderNote,
}: {
  curriculumId: CurriculumId;
  course: AdminCurriculumCourse;
  renderNote: (placement: AdminCurriculumCourse["placements"][number]) => ReactNode;
}) {
  const refresh = useRefresh();
  const target = { curriculumId, curriculumCourseId: course.id };
  const [editing, setEditing] = useState<{
    position: number | null;
    placement: Placement | null;
  }>();
  const [removing, setRemoving] = useState<number>();
  const save = useMutation({
    mutationFn: (placement: Placement) =>
      saveAdminCoursePlacement({
        data: { ...target, position: editing?.position ?? null, placement },
      }),
    onSuccess: async () => {
      await refresh();
      setEditing(undefined);
    },
  });
  const remove = useMutation({
    mutationFn: (position: number) => deleteAdminCoursePlacement({ data: { ...target, position } }),
    onSuccess: async () => {
      await refresh();
      setRemoving(undefined);
    },
  });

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
                  title="Remove placement"
                  onClick={() => {
                    remove.reset();
                    setRemoving(position);
                  }}
                >
                  <RiDeleteBinLine aria-hidden="true" className="size-3.5" />
                </CompactButton>
              </span>
            </div>
            {renderNote({ position, ...placement })}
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
      <PlacementFormModal
        key={editing?.position ?? "new"}
        open={editing !== undefined}
        placement={editing?.placement ?? null}
        pending={save.isPending}
        error={
          save.isError
            ? curriculumEditError(save.error, "Could not save the placement. Try again.")
            : undefined
        }
        onClose={() => setEditing(undefined)}
        onSubmit={(placement) => save.mutate(placement)}
      />
      <ConfirmActionModal
        open={removing !== undefined}
        title="Remove placement?"
        description={`${course.title} will no longer be listed there.`}
        confirmLabel="Remove placement"
        destructive
        pending={remove.isPending}
        error={
          remove.isError
            ? curriculumEditError(remove.error, "Could not remove the placement. Try again.")
            : undefined
        }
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
  const refresh = useRefresh();
  const target = { curriculumId, curriculumCourseId: course.id };
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const update = useMutation({
    mutationFn: (details: { code: string; title: string; englishTitle: string }) =>
      updateAdminCurriculumCourse({ data: { ...target, ...details } }),
    onSuccess: async () => {
      await refresh();
      setEditing(false);
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteAdminCurriculumCourse({ data: target }),
    onSuccess: async () => {
      setDeleting(false);
      onDeleted();
      await refresh();
    },
  });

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
        error={update.isError ? "Could not save the course. Try again." : undefined}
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
        error={
          remove.isError
            ? curriculumEditError(remove.error, "Could not delete the course. Try again.")
            : undefined
        }
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
