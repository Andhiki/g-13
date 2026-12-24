import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ui-sdk/react/combobox";
import { RiSearchLine } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { creditsFor, requirementText, searchCourses, sourceLocation } from "@/courses/course-utils";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import { offeredReplacements } from "../-shared/replacements";

function ReplacementCourseSummary({ course }: { course: PlannedCourse["course"] }) {
  const { text } = useLocale("roadmap");
  const prerequisites = requirementText(course)
    .map((requirement) => text(requirement))
    .join("; ");
  return (
    <div className="mt-4 text-paragraph-sm">
      <Typography as="p" variant="paragraph">
        {course.code} · {creditsFor(course)} {text("Credits")}
      </Typography>
      <Typography as="p" variant="paragraph">
        {text("Prerequisites:")} {prerequisites || text("Not specified in the table.")}
      </Typography>
      <Typography as="p" variant="caption" color="muted">
        {sourceLocation(course, text).join("; ")}
      </Typography>
    </div>
  );
}

function dependentPlannedCourses(plan: Roadmap, courseId: string) {
  const planned = new Map(plan.courses.map((item) => [item.course.id, item.course]));
  const seen = new Set<string>();
  const dependents: PlannedCourse["course"][] = [];
  for (const relation of plan.relations) {
    if (relation.source !== courseId || relation.target === courseId || seen.has(relation.target)) {
      continue;
    }
    const target = planned.get(relation.target);
    if (!target) continue;
    seen.add(relation.target);
    dependents.push(target);
  }
  return dependents;
}

function ReplacementField({
  available,
  course,
  onChange,
}: {
  available: PlannedCourse["course"][];
  course?: PlannedCourse["course"];
  onChange: (id: string | null) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const [field, setField] = useState<HTMLDivElement | null>(null);
  return (
    <Combobox
      value={course ?? null}
      itemToValue={(option) => option.id}
      itemToLabel={courseName}
      onValueChange={(next) => onChange(next?.id ?? null)}
      filter={({ value }, query) => searchCourses([value], query).length > 0}
      autoHighlight
    >
      <div
        ref={setField}
        className="flex h-10 items-center gap-2 rounded-10 border border-stroke-soft-200 px-3 transition-colors focus-within:border-stroke-strong-950"
      >
        <RiSearchLine aria-hidden="true" className="size-5 shrink-0 text-text-sub-600" />
        <ComboboxInput
          aria-label={text("Replacement course")}
          placeholder={text("Choose a course")}
          className="h-full w-full min-w-0 bg-transparent text-form-control text-text-strong-950 outline-none placeholder:text-text-sub-600"
        />
      </div>
      <ComboboxContent
        anchor={field}
        side="bottom"
        align="start"
        sideOffset={4}
        className="max-h-64 w-[var(--anchor-width)] overflow-y-auto overscroll-contain rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md"
      >
        <ComboboxEmpty className="not-empty:p-3 text-paragraph-sm text-text-sub-600">
          {text("No matching courses.")}
        </ComboboxEmpty>
        <ComboboxList>
          {available.map((option) => (
            <ComboboxItem
              key={option.id}
              value={option}
              label={courseName(option)}
              className="cursor-[var(--interactive-cursor)] rounded-md px-2 py-1.5 data-highlighted:bg-bg-weak-50"
            >
              <Typography as="span" variant="paragraph" color="strong" className="block">
                {courseName(option)}
              </Typography>
              <Typography as="span" variant="caption" color="muted">
                {option.code} · {creditsFor(option)} {text("Credits")}
              </Typography>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function ElectiveReplacementDialogBody({
  item,
  available,
  course,
  onChoiceChange,
  onConfirm,
}: {
  item: PlannedCourse;
  available: PlannedCourse["course"][];
  course?: PlannedCourse["course"];
  onChoiceChange: (id: string | null) => void;
  onConfirm: () => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle1">
            {text("Replace elective course")}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Modal.Description asChild>
          <Typography as="p" variant="paragraph" color="muted" className="mb-5">
            {text("Replaces")} {courseName(item.course)}
            {text(". The plan’s credits and prerequisites will be recalculated.")}
          </Typography>
        </Modal.Description>
        <ReplacementField available={available} course={course} onChange={onChoiceChange} />
        {course && <ReplacementCourseSummary course={course} />}
      </Modal.Body>
      <Modal.Footer>
        <Button.Root variant="neutral" disabled={!course} onClick={onConfirm}>
          {text("Use this course")}
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

export function ElectiveReplacement({
  item,
  plan,
  input,
  replace,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  input: PlanningInput;
  replace: (originalId: string, id: string) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const available = offeredReplacements(input, plan, item);
  const course = available.find((x) => x.id === choice);
  if (available.length === 0) {
    const dependents = dependentPlannedCourses(plan, item.course.id);
    const reason = dependents.length
      ? text("Required by {{v0}}.", {
          v0: dependents.map((dependent) => courseName(dependent)).join(", "),
        })
      : text("No eligible replacement electives are available.");
    return (
      <div className="space-y-1.5">
        <Button.Root variant="neutral" mode="stroke" disabled>
          {text("Replace elective course")}
        </Button.Root>
        <Typography as="p" variant="caption" color="muted" className="m-0">
          {reason}
        </Typography>
      </div>
    );
  }
  return (
    <Modal.Root open={open} onOpenChange={setOpen}>
      <Button.Root
        variant="neutral"
        mode="stroke"
        onClick={() => {
          setChoice(null);
          setOpen(true);
        }}
      >
        {text("Replace elective course")}
      </Button.Root>
      <Modal.Content>
        <ElectiveReplacementDialogBody
          item={item}
          available={available}
          course={course}
          onChoiceChange={setChoice}
          onConfirm={() => {
            if (!course) return;
            replace(item.originalId, course.id);
            setOpen(false);
          }}
        />
      </Modal.Content>
    </Modal.Root>
  );
}
