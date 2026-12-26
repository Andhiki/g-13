import { useLocale } from "@/useLocale";
import { Combobox } from "@/ui/combobox";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { creditsFor, requirementText, searchCourses, sourceLocation } from "@/courses/course-utils";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import { offeredReplacements } from "../-shared/replacements";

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

export function ElectiveReplacement({
  item,
  plan,
  input,
  replace,
  compact = false,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  input: PlanningInput;
  replace: (id: string) => void;
  /** A small button for a list row, which looks for replacements only once it is pressed. */
  compact?: boolean;
}) {
  const { text, courseName } = useLocale("roadmap");
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const available = compact && !open ? [] : offeredReplacements(input, plan, item);
  const course = available.find((x) => x.id === choice);

  const dependents = dependentPlannedCourses(plan, item.course.id);
  const reason = dependents.length
    ? text("Required by {{v0}}.", {
        v0: dependents.map((dependent) => courseName(dependent)).join(", "),
      })
    : text("No eligible replacement electives are available.");
  if (!compact && available.length === 0) {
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

  const prerequisites = course
    ? requirementText(course)
        .map((requirement) => text(requirement))
        .join("; ")
    : "";

  return (
    <Modal.Root open={open} onOpenChange={setOpen}>
      <Button.Root
        variant="neutral"
        mode="stroke"
        size={compact ? "xsmall" : "medium"}
        aria-label={compact ? text("Swap {{v0}}", { v0: courseName(item.course) }) : undefined}
        onClick={() => {
          setChoice(null);
          setOpen(true);
        }}
      >
        {text(compact ? "Swap" : "Replace elective course")}
      </Button.Root>
      <Modal.Content>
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
          {available.length === 0 ? (
            <Typography as="p" variant="paragraph" className="m-0">
              {reason}
            </Typography>
          ) : (
            <Combobox.Root
              value={course ?? null}
              itemToValue={(option) => option.id}
              itemToLabel={courseName}
              onValueChange={(next) => setChoice(next?.id ?? null)}
              filter={({ value }, query) => searchCourses([value], query).length > 0}
              autoHighlight
            >
              <Combobox.Input
                aria-label={text("Replacement course")}
                placeholder={text("Choose a course")}
              />
              <Combobox.Content>
                <Combobox.Empty>{text("No matching courses.")}</Combobox.Empty>
                <Combobox.List>
                  {available.map((option) => (
                    <Combobox.Item key={option.id} value={option} label={courseName(option)}>
                      <span className="min-w-0 flex-1">
                        <Typography as="span" variant="paragraph" color="strong" className="block">
                          {courseName(option)}
                        </Typography>
                        <Typography as="span" variant="caption" color="muted">
                          {option.code} · {creditsFor(option)} {text("Credits")}
                        </Typography>
                      </span>
                    </Combobox.Item>
                  ))}
                </Combobox.List>
              </Combobox.Content>
            </Combobox.Root>
          )}
          {course && (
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
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button.Root
            variant="neutral"
            disabled={!course}
            onClick={() => {
              if (!course) return;
              replace(course.id);
              setOpen(false);
            }}
          >
            {text("Use this course")}
          </Button.Root>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
