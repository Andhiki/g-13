import { Fragment, useRef, useState } from "react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import { useLocale } from "@/useLocale";
import { Accordion } from "@/ui/accordion";
import { Button } from "@/ui/button";
import { CheckboxRow } from "@/ui/checkbox";
import { useEarlyClick } from "@/ui/early-click";
import { Modal } from "@/ui/modal";
import { SegmentedControl } from "@/ui/segmented-control";
import { dismissStarNudgeToast } from "@/ui/star-nudge-toast";
import { Typography } from "@/ui/typography";
import type { PlanningInput, Progress } from "../-shared/planning-input";
import { finishedIds, passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import { lastPlanningSemester } from "../-shared/schedule";
import { validateRoadmapSearch } from "../-shared/search";
import type { CourseStanding, RoadmapSearch } from "../-shared/search";

type Entry = { id: string; name: string; credits: number; isCourse?: true };
const semesters = Array.from({ length: lastPlanningSemester }, (_, index) => index + 1);

function ProgressList({
  entries,
  finished,
  changed,
  setStanding,
}: {
  entries: Entry[];
  finished: ReadonlySet<string>;
  /** Given for earlier semesters, whose open courses may have been taken without a pass. */
  changed?: Progress["changed"];
  setStanding: (id: string, standing: CourseStanding) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <div>
      {entries.map((entry) => (
        <Fragment key={entry.id}>
          <CheckboxRow
            checked={finished.has(entry.id)}
            onCheckedChange={(done) => setStanding(entry.id, done)}
            detail={
              entry.credits > 0 &&
              text(entry.credits === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: entry.credits })
            }
          >
            {entry.name}
          </CheckboxRow>
          {changed && entry.isCourse && !finished.has(entry.id) && (
            <SegmentedControl.Root
              className="mb-2 ml-7.5"
              value={changed[entry.id] === "taken" ? "taken" : "open"}
              onValueChange={(value) => {
                if (value !== null) setStanding(entry.id, value === "taken" ? "taken" : false);
              }}
              aria-label={text("Have you taken {{v0}}?", { v0: entry.name })}
            >
              <SegmentedControl.Indicator />
              <SegmentedControl.Item value="open">{text("Not taken yet")}</SegmentedControl.Item>
              <SegmentedControl.Item value="taken">
                {text("Taken, not passed")}
              </SegmentedControl.Item>
            </SegmentedControl.Root>
          )}
        </Fragment>
      ))}
    </div>
  );
}

function ProgressForm({
  input,
  draft,
  setDraft,
  onSave,
}: {
  input: PlanningInput;
  draft: Progress;
  setDraft: (draft: Progress) => void;
  onSave: (progress: Progress) => void;
}) {
  const { text, courseName, language } = useLocale("roadmap");
  // A student in semester 8 can only target 8, as the saved link will say.
  const target: PlanningInput = draft.semester === 8 ? { ...input, lulus: 8 } : input;
  const fromStart = getRoadmap({ ...target, progress: null });
  const finished = finishedIds(fromStart, draft);
  const setStanding = (id: string, standing: CourseStanding) =>
    setDraft({ ...draft, changed: { ...draft.changed, [id]: standing } });

  const courseEntry = (course: CurriculumCourse): Entry => ({
    id: course.id,
    name: courseName(course),
    credits: creditsFor(course) ?? 0,
    isCourse: true,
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
    ...input.edition.curriculum.electives.filter((course) => !plannedIds.has(course.id)),
  ]
    .map(courseEntry)
    .sort((a, b) => a.name.localeCompare(b.name, language));

  const save = () => {
    const implied = finishedIds(fromStart, { ...draft, changed: {} });
    onSave({
      semester: draft.semester,
      changed: Object.fromEntries(
        Object.entries(draft.changed).filter(
          ([id, standing]) => (standing === true) !== implied.has(id),
        ),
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
        <SegmentedControl.Root
          value={String(draft.semester)}
          onValueChange={(value) => {
            if (value !== null) setDraft({ ...draft, semester: Number(value) });
          }}
          aria-label={text("Current semester")}
        >
          <SegmentedControl.Indicator />
          {semesters.map((semester) => (
            <SegmentedControl.Item
              key={semester}
              value={String(semester)}
              aria-label={text("Semester {{v0}}", { v0: semester })}
            >
              {semester}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
        {draft.semester > 1 && (
          <div className="mt-5 space-y-4">
            <Typography as="p" variant="paragraph" color="muted">
              {text(
                "Required courses from earlier semesters count as passed. Untick the ones you have not passed yet, and say whether you took them.",
              )}
            </Typography>
            {earlier.map(({ semester, entries }) => (
              <section key={semester}>
                <Typography as="h3" variant="label" className="mb-1">
                  {text("Semester {{v0}}", { v0: semester })}
                </Typography>
                <ProgressList
                  entries={entries}
                  finished={finished}
                  changed={draft.changed}
                  setStanding={setStanding}
                />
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
                  <ProgressList entries={others} finished={finished} setStanding={setStanding} />
                </Accordion.Content>
              </Accordion.Item>
            </Accordion.Root>
          </div>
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

/** Lets a student who is partway through say where they are, so the plan covers what is left. */
export function RoadmapProgress({
  input,
  answers,
  update,
  onSaved,
}: {
  input: PlanningInput;
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
  onSaved: (semester: number) => void;
}) {
  const { text } = useLocale("roadmap");
  const [open, setOpen] = useState(false);
  // Kept outside the closing dialog, so a stray tap does not lose the ticks. It belongs to the plan
  // it was started on.
  const plan = JSON.stringify([answers.kurikulum, answers.semester, answers.selesai]);
  const [draft, setDraft] = useState<{ plan: string; progress: Progress } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEarlyClick(trigger);
  return (
    <Modal.Root
      open={open}
      onOpenChange={(value) => {
        if (value) dismissStarNudgeToast();
        setOpen(value);
      }}
    >
      <Modal.Trigger ref={trigger} asChild>
        <Button.Root variant="neutral" mode="stroke">
          {answers.semester ? (
            <>
              <span className="max-[440px]:sr-only min-[1100px]:max-[1180px]:sr-only">
                {text("Now in semester {{v0}}", { v0: answers.semester })}
              </span>
              <span
                aria-hidden="true"
                className="hidden max-[440px]:inline min-[1100px]:max-[1180px]:inline"
              >
                {text("Semester {{v0}}", { v0: answers.semester })}
              </span>
            </>
          ) : (
            text("Set my semester")
          )}
        </Button.Root>
      </Modal.Trigger>
      <Modal.Content className="max-w-[560px]">
        <ProgressForm
          input={input}
          draft={
            draft?.plan === plan ? draft.progress : (input.progress ?? { semester: 1, changed: {} })
          }
          setDraft={(progress) => setDraft({ plan, progress })}
          onSave={({ semester, changed }) => {
            update(validateRoadmapSearch({ ...answers, semester, selesai: changed }));
            setOpen(false);
            setDraft(null);
            onSaved(semester);
          }}
        />
      </Modal.Content>
    </Modal.Root>
  );
}
