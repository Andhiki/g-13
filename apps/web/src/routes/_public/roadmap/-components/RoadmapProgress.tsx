import { useState } from "react";
import type { ReactNode } from "react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import { useLocale } from "@/useLocale";
import { Accordion } from "@/ui/accordion";
import { Button } from "@/ui/button";
import { CheckboxRow } from "@/ui/checkbox";
import { Modal } from "@/ui/modal";
import { Select } from "@/ui/select";
import { Typography } from "@/ui/typography";
import type { Roadmap } from "../-shared/planner";
import type { PlanningInput, Progress } from "../-shared/planning-input";
import { finishedIds, passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import { lastPlanningSemester } from "../-shared/schedule";
import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch } from "../-shared/search";

type Entry = { id: string; name: string; credits: number };
const semesters = Array.from({ length: lastPlanningSemester }, (_, index) => index + 1);

function ProgressList({
  entries,
  finished,
  toggle,
}: {
  entries: Entry[];
  finished: ReadonlySet<string>;
  toggle: (id: string, done: boolean) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <div>
      {entries.map((entry) => (
        <CheckboxRow
          key={entry.id}
          checked={finished.has(entry.id)}
          onCheckedChange={(done) => toggle(entry.id, done)}
          detail={
            entry.credits > 0 &&
            text(entry.credits === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: entry.credits })
          }
        >
          {entry.name}
        </CheckboxRow>
      ))}
    </div>
  );
}

function PassedCourses({
  fromStart,
  electives,
  draft,
  finished,
  toggle,
}: {
  fromStart: Roadmap;
  electives: readonly CurriculumCourse[];
  draft: Progress;
  finished: ReadonlySet<string>;
  toggle: (id: string, done: boolean) => void;
}) {
  const { text, courseName, language } = useLocale("roadmap");
  const courseEntry = (course: CurriculumCourse): Entry => ({
    id: course.id,
    name: courseName(course),
    credits: creditsFor(course) ?? 0,
  });
  const planned = fromStart.courses.filter((item) => item.kind !== "elective");
  const plannedIds = new Set<string>(planned.map((item) => item.course.id));
  const internshipIsCourse = planned.some((item) => item.kind === "internship");
  const earlier = semesters
    .filter((semester) => semester < draft.semester)
    .map((semester) => ({
      semester,
      entries: [
        ...planned
          .filter((item) => item.semester === semester)
          .map((item) => courseEntry(item.course)),
        ...fromStart.activities
          .filter(
            (activity) =>
              activity.endSemester === semester &&
              !(internshipIsCourse && activity.id === "internship"),
          )
          .map((activity) => ({
            id: activity.id,
            name: text(activity.title),
            credits: activity.recommendedCredits,
          })),
      ],
    }));
  const others = [
    ...planned.filter((item) => item.semester >= draft.semester).map((item) => item.course),
    ...electives.filter((course) => !plannedIds.has(course.id)),
  ]
    .map(courseEntry)
    .sort((a, b) => a.name.localeCompare(b.name, language));
  return (
    <div className="mt-5 space-y-4">
      <Typography as="p" variant="paragraph" color="muted">
        {text(
          "Required courses from earlier semesters count as passed. Untick the ones you have not passed yet.",
        )}
      </Typography>
      {earlier.map(({ semester, entries }) => (
        <section key={semester}>
          <Typography as="h3" variant="label" className="mb-1">
            {text("Semester {{v0}}", { v0: semester })}
          </Typography>
          <ProgressList entries={entries} finished={finished} toggle={toggle} />
        </section>
      ))}
      <Accordion.Root collapsible>
        <Accordion.Item value="others">
          <Accordion.Header>
            <Accordion.Trigger>
              {text("Electives and courses passed early")}
              <Accordion.Arrow />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>
            <ProgressList entries={others} finished={finished} toggle={toggle} />
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  );
}

function ProgressForm({
  input,
  onSave,
}: {
  input: PlanningInput;
  onSave: (progress: Progress) => void;
}) {
  const { text } = useLocale("roadmap");
  const [draft, setDraft] = useState<Progress>(input.progress ?? { semester: 1, changed: {} });
  // A student in semester 8 can only target 8, as the saved link will say.
  const target: PlanningInput = draft.semester === 8 ? { ...input, lulus: 8 } : input;
  const fromStart = getRoadmap({ ...target, progress: null });
  const finished = finishedIds(fromStart, draft);
  const save = () => {
    const implied = finishedIds(fromStart, { ...draft, changed: {} });
    onSave({
      semester: draft.semester,
      changed: Object.fromEntries(
        Object.entries(draft.changed).filter(([id, done]) => done !== implied.has(id)),
      ),
    });
  };
  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle1">
            {text("Which semester are you in?")}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Modal.Description asChild>
          <Typography as="p" variant="paragraph" color="muted" className="mb-4">
            {text(
              "The roadmap keeps what you have passed and plans the rest from this semester. Your choices are part of the link you share.",
            )}
          </Typography>
        </Modal.Description>
        <Select.Root
          value={String(draft.semester)}
          onValueChange={(value) => setDraft({ ...draft, semester: Number(value) })}
        >
          <Select.Trigger aria-label={text("Current semester")}>
            <Select.Value>{text("Semester {{v0}}", { v0: draft.semester })}</Select.Value>
          </Select.Trigger>
          <Select.Content>
            {semesters.map((semester) => (
              <Select.Item key={semester} value={String(semester)}>
                {text("Semester {{v0}}", { v0: semester })}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
        {draft.semester > 1 && (
          <PassedCourses
            fromStart={fromStart}
            electives={input.edition.curriculum.electives}
            draft={draft}
            finished={finished}
            toggle={(id, done) => setDraft({ ...draft, changed: { ...draft.changed, [id]: done } })}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        {draft.semester > 1 && (
          <Typography as="p" variant="paragraph" color="muted" className="mr-auto" role="status">
            {text("{{v0}} credits passed", {
              v0: passedCredits(getRoadmap({ ...target, progress: draft }), draft.semester),
            })}
          </Typography>
        )}
        <Button.Root variant="neutral" onClick={save}>
          {text("Update roadmap")}
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

/** Opens the dialog of the `RoadmapProgress` around it. */
export function RoadmapProgressTrigger({ semester }: { semester: number | undefined }) {
  const { text } = useLocale("roadmap");
  return (
    <Modal.Trigger asChild>
      <Button.Root variant="neutral" mode="stroke" className="pointer-events-auto">
        {semester ? text("Now in semester {{v0}}", { v0: semester }) : text("Set my semester")}
      </Button.Root>
    </Modal.Trigger>
  );
}

/**
 * Lets a student who is partway through say where they are, so the plan covers what is left.
 * The dialog sits after `children` instead of beside its trigger, because the trigger is on the
 * graph canvas and the canvas takes every wheel and touch gesture inside it.
 */
export function RoadmapProgress({
  input,
  answers,
  update,
  onSaved,
  children,
}: {
  input: PlanningInput;
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
  onSaved: (semester: number) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Modal.Root open={open} onOpenChange={setOpen}>
      {children}
      <Modal.Content className="max-w-[560px]">
        <ProgressForm
          input={input}
          onSave={({ semester, changed }) => {
            update(validateRoadmapSearch({ ...answers, semester, selesai: changed }));
            setOpen(false);
            onSaved(semester);
          }}
        />
      </Modal.Content>
    </Modal.Root>
  );
}
