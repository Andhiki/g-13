import { lazy, useRef, useState } from "react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { RiArrowGoBackLine, RiCalendarTodoLine, RiFileCopyLine } from "@remixicon/react";
import { creditsFor } from "@/courses/course-utils";
import { uncoveredPrerequisiteText } from "@/courses/prerequisite-text";
import { activity, choice, interest, required } from "@/curriculum/category-appearance";
import type { EnumAppearance } from "@/curriculum/category-appearance";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { DeferredContent } from "@/ui/deferred-content";
import { useEarlyClick } from "@/ui/early-click";
import { FormTextarea } from "@/ui/form-control";
import { Loading } from "@/ui/loading";
import { Modal } from "@/ui/modal";
import { SegmentedControl } from "@/ui/segmented-control";
import { toast } from "@/ui/toast";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { formatConflict } from "../-shared/conflict-format";
import { registrationList, semesterPlan, takenTogether } from "../-shared/next-semester";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import { drillTargets, minimumTargets } from "../-shared/registration-drill";
import { replaceElective } from "../-shared/replacements";
import { isMovable, lastPlanningSemester, planningLimit } from "../-shared/schedule";
import { lowerCreditLimits } from "../-shared/search";
import type { RoadmapSearch } from "../-shared/search";
import { ElectiveReplacement } from "./ElectiveReplacement";

const RegistrationDrill = lazy(() =>
  import("./RegistrationDrill").then((module) => ({ default: module.RegistrationDrill })),
);

const kindAppearance: Record<PlannedCourse["kind"], EnumAppearance> = {
  required: { label: "Wajib", ...required },
  interest: { label: "Required specialization", ...interest },
  elective: { label: "Recommended elective", ...choice },
  internship: { label: "Optional internship", ...activity },
};

/** One planned course, with what the student can do about it. */
function CourseRow({
  item,
  plan,
  input,
  answers,
  update,
  onMove,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  input: PlanningInput;
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
  onMove: () => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const { course } = item;
  const name = courseName(course);
  const credits = creditsFor(course) ?? 0;
  const { label, tone } = kindAppearance[item.kind];
  const { curriculum, relations } = input.edition;
  const linked = relations.flatMap((link) => (link.target === course.id ? [link.source] : []));
  const requirements = uncoveredPrerequisiteText(course, curriculum.all, new Set(linked));
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-48 flex-1">
        <Typography as="p" variant="paragraph" color="strong" className="m-0">
          {name}
        </Typography>
        <Typography as="p" variant="caption" color="muted" className="m-0">
          {course.code && `${course.code} · `}
          {text(credits === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: credits })}
        </Typography>
        {requirements.length > 0 && (
          <Typography as="p" variant="caption" color="muted" className="m-0">
            {text("Requires {{v0}}", {
              v0: requirements.map((requirement) => text(requirement)).join(", "),
            })}
          </Typography>
        )}
        <Badge.Root variant={tone} size="medium" className="mt-1.5">
          {text(label)}
        </Badge.Root>
      </div>
      <div className="flex shrink-0 gap-2">
        {item.kind === "elective" && (
          <ElectiveReplacement
            compact
            item={item}
            plan={plan}
            input={input}
            replace={(id) =>
              update({ ...answers, ganti: replaceElective(answers.ganti, item, id) })
            }
          />
        )}
        {item.semester < lastPlanningSemester && isMovable(item, input) && (
          <Button.Root
            variant="neutral"
            mode="stroke"
            size="xsmall"
            aria-label={text("Move {{v0}} later", { v0: name })}
            onClick={onMove}
          >
            {text("Move later")}
          </Button.Root>
        )}
      </div>
    </li>
  );
}

/** Courses that left the semester: the ones the student moved, and those that followed. */
function MovedCourses({
  courses,
  moves,
  bringBack,
}: {
  courses: readonly PlannedCourse[];
  moves: PlanningInput["moves"];
  bringBack: (id: string) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  return (
    <section className="mt-4">
      <Typography as="h3" variant="label" className="mb-1">
        {text("Moved later")}
      </Typography>
      <ul className="divide-y divide-stroke-soft-200">
        {courses.map(({ course, semester }) => {
          const name = courseName(course);
          const chosen = course.id in moves;
          return (
            <li key={course.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <Typography as="p" variant="paragraph" color="strong" className="m-0">
                  {name}
                </Typography>
                <Typography as="p" variant="caption" color="muted" className="m-0">
                  {text(
                    chosen
                      ? "Now in semester {{v0}} of the plan"
                      : "Now in semester {{v0}} of the plan, because it needs a course you moved",
                    { v0: semester },
                  )}
                </Typography>
              </div>
              {chosen && (
                <Button.Root
                  variant="neutral"
                  mode="ghost"
                  size="xsmall"
                  className="shrink-0"
                  aria-label={text("Bring {{v0}} back", { v0: name })}
                  onClick={() => bringBack(course.id)}
                >
                  <RiArrowGoBackLine className="size-4" aria-hidden="true" />
                  {text("Bring back")}
                </Button.Root>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RegistrationDrillDialog({
  targets,
  edition,
}: {
  targets: readonly CurriculumCourse[];
  edition: readonly CurriculumCourse[];
}) {
  const { text } = useLocale("roadmap");
  // Kept outside the dialog, so closing it does not lose the time to beat.
  const [best, setBest] = useState<number | null>(null);
  return (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button.Root variant="neutral" mode="ghost">
          {text("Registration drill")}
        </Button.Root>
      </Modal.Trigger>
      <Modal.Content className="h-[min(680px,calc(100dvh-2rem))] max-w-[600px] data-[presentation=sheet]:h-[85dvh]">
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="subtitle1">
              {text("Registration drill")}
            </Typography>
          </Modal.Title>
          <Modal.Description asChild>
            <Typography as="p" variant="paragraph" color="muted" className="mt-1">
              {text("Practice only. This does not register you for anything.")}
            </Typography>
          </Modal.Description>
        </Modal.Header>
        <DeferredContent fallback={<Loading />}>
          <RegistrationDrill targets={targets} edition={edition} best={best} setBest={setBest} />
        </DeferredContent>
      </Modal.Content>
    </Modal.Root>
  );
}

function NextSemesterPlan({
  input,
  answers,
  semester,
  update,
}: {
  input: PlanningInput;
  answers: RoadmapSearch;
  semester: number;
  update: (next: RoadmapSearch) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const [manualList, setManualList] = useState<string | null>(null);
  const { plan, courses, activities, credits, later, conflicts } = semesterPlan(input, semester);
  const limit = answers.batas ?? planningLimit;
  const targets = drillTargets(courses);
  const list = registrationList(courses, courseName);

  const status = useRef<HTMLDivElement>(null);
  const move = (id: string, to: number | null) => {
    const together = takenTogether(input.edition, id);
    const kept = Object.entries(answers.pindah ?? {}).filter(([other]) => !together.has(other));
    const moved = to === null ? [] : [...together].map((other): [string, number] => [other, to]);
    update({ ...answers, pindah: Object.fromEntries([...kept, ...moved]) });
    // The pressed button leaves with its course.
    status.current?.focus();
  };
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(list);
      toast.success(text("Course list copied."));
    } catch {
      setManualList(list);
    }
  };
  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle1">
            {text("Plan for semester {{v0}}", { v0: semester })}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Modal.Description asChild>
          <Typography as="p" variant="paragraph" color="muted" className="mb-4">
            {text(
              "Get your course registration ready. The roadmap changes along with it. Which courses open next semester is on SIMASTER, not here.",
            )}
          </Typography>
        </Modal.Description>
        <Typography as="h3" variant="label" className="mb-2">
          {text("Credit limit, from your last semester's IP")}
        </Typography>
        <SegmentedControl.Root
          value={String(limit)}
          onValueChange={(value) => {
            if (value === null) return;
            const next = Number(value);
            update({ ...answers, batas: next === planningLimit ? undefined : next });
          }}
          aria-label={text("Credit limit, from your last semester's IP")}
        >
          <SegmentedControl.Indicator />
          {[planningLimit, ...lowerCreditLimits].map((value) => (
            <SegmentedControl.Item key={value} value={String(value)}>
              {value}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
        <div ref={status} tabIndex={-1} role="status" className="mb-2 mt-4 outline-none">
          <Typography
            as="p"
            variant="paragraph"
            color={credits > limit ? "danger" : "strong"}
            className="m-0"
          >
            {credits > limit
              ? text("{{v0}} of {{v1}} credits. Move at least {{v2}} later.", {
                  v0: credits,
                  v1: limit,
                  v2: credits - limit,
                })
              : text("{{v0}} of {{v1}} credits", { v0: credits, v1: limit })}
          </Typography>
        </div>
        <ul className="divide-y divide-stroke-soft-200">
          {activities.map((item) => (
            <li key={item.id} className="py-3">
              <Typography as="p" variant="paragraph" color="strong" className="m-0">
                {text(item.title)}
              </Typography>
              {item.recommendedCredits > 0 && (
                <Typography as="p" variant="caption" color="muted" className="m-0">
                  {text("{{v0}} credits", { v0: item.recommendedCredits })}
                </Typography>
              )}
            </li>
          ))}
          {courses.map((item) => (
            <CourseRow
              key={item.course.id}
              item={item}
              plan={plan}
              input={input}
              answers={answers}
              update={update}
              onMove={() => move(item.course.id, semester + 1)}
            />
          ))}
        </ul>
        {later.length > 0 && (
          <MovedCourses courses={later} moves={input.moves} bringBack={(id) => move(id, null)} />
        )}
        {conflicts.length > 0 && (
          <section className="mt-4">
            <Typography as="h3" variant="label" className="mb-1">
              {text("What these moves cause")}
            </Typography>
            <ul className="list-disc space-y-1 pl-4 text-text-sub-600">
              {conflicts.map((conflict) => (
                <li key={JSON.stringify(conflict)}>
                  <Typography as="span" variant="paragraph">
                    {formatConflict(conflict, { text, courseName })}
                  </Typography>
                </li>
              ))}
            </ul>
          </section>
        )}
        {manualList !== null && (
          <section className="mt-4">
            <Typography as="p" variant="paragraph" color="muted" className="mb-2">
              {text("Copy the list from here.")}
            </Typography>
            <FormTextarea
              aria-label={text("Course list")}
              readOnly
              rows={Math.min(8, courses.length)}
              value={list}
              onFocus={(event) => event.currentTarget.select()}
            />
          </section>
        )}
      </Modal.Body>
      <Modal.Footer>
        {targets.length >= minimumTargets && (
          <RegistrationDrillDialog
            // A best time only counts for the same courses.
            key={targets.map((course) => course.id).join()}
            targets={targets}
            edition={input.edition.curriculum.all}
          />
        )}
        <Button.Root
          variant="neutral"
          disabled={courses.length === 0}
          onClick={() => void copyList()}
        >
          <RiFileCopyLine className="size-5" aria-hidden="true" />
          {text("Copy list")}
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

/** Next semester's courses in one list, to adjust and copy before course registration. */
export function NextSemester({
  input,
  answers,
  update,
}: {
  input: PlanningInput;
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
}) {
  const { text } = useLocale("roadmap");
  const trigger = useRef<HTMLButtonElement>(null);
  useEarlyClick(trigger);
  const semester = (input.progress?.semester ?? 1) + 1;
  return (
    <Modal.Root>
      <Modal.Trigger ref={trigger} asChild>
        <Button.Root
          variant="neutral"
          className="max-[720px]:size-10 min-[1100px]:max-[1420px]:size-10"
        >
          <RiCalendarTodoLine className="size-5 shrink-0" aria-hidden="true" />
          <span className="max-[720px]:sr-only min-[1100px]:max-[1420px]:sr-only">
            {text("Next semester")}
          </span>
        </Button.Root>
      </Modal.Trigger>
      <Modal.Content className="max-w-[600px]">
        <NextSemesterPlan input={input} answers={answers} semester={semester} update={update} />
      </Modal.Content>
    </Modal.Root>
  );
}
