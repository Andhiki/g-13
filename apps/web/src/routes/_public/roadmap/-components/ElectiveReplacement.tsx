import type { CurriculumEdition } from "@g13/domain/curricula";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Select } from "@/ui/select";
import { creditsFor, requirementText, sourceLocation } from "@/courses/course-utils";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import { replacementOptions } from "../-shared/options";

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
    if (relation.source !== courseId || relation.target === courseId || seen.has(relation.target))
      continue;
    const target = planned.get(relation.target);
    if (!target) continue;
    seen.add(relation.target);
    dependents.push(target);
  }
  return dependents;
}

function ElectiveReplacementDialogBody({
  item,
  available,
  choice,
  course,
  onChoiceChange,
  onConfirm,
}: {
  item: PlannedCourse;
  available: PlannedCourse["course"][];
  choice?: string;
  course?: PlannedCourse["course"];
  onChoiceChange: (value: string) => void;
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
        <Select.Root value={choice} onValueChange={onChoiceChange}>
          <Select.Trigger aria-label={text("Replacement course")}>
            <Select.Value placeholder={text("Choose a course")} />
          </Select.Trigger>
          <Select.Content>
            {available.map((x) => (
              <Select.Item key={x.id} value={x.id}>
                {courseName(x)} · {creditsFor(x)} {text("Credits")}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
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
  edition,
  replace,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  edition: CurriculumEdition;
  replace: (originalId: string, id: string) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | undefined>(undefined);
  const available = replacementOptions(edition, plan, item.course.id);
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
          setChoice(undefined);
          setOpen(true);
        }}
      >
        {text("Replace elective course")}
      </Button.Root>
      <Modal.Content>
        <ElectiveReplacementDialogBody
          item={item}
          available={available}
          choice={choice}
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
