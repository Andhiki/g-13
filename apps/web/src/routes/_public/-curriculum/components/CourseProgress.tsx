import { useId } from "react";
import { RiCheckboxMultipleLine } from "@remixicon/react";
import { Popover } from "@/ui/popover";
import { isCore } from "@/courses/course-utils";
import type { Course, Curriculum, UnlockStatus } from "@g13/curriculum";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { Button } from "@/ui/button";
import * as Switch from "@/ui/switch";
import type { useCourseProgress } from "../client/useCourseProgress";

type Progress = ReturnType<typeof useCourseProgress>;

function SwitchRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <Typography as="label" htmlFor={id} variant="label">
        {label}
      </Typography>
      <Switch.Root id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

function CourseNames({ ids, data }: { ids: string[]; data: Curriculum }) {
  const { courseName } = useLocale();
  const names = ids
    .map((id) => data.all.find((course) => course.id === id))
    .filter((course): course is Course => Boolean(course))
    .map((course) => courseName(course));
  return <>{names.join(", ")}</>;
}

function StatusLines({ status, data }: { status: UnlockStatus; data: Curriculum }) {
  const { text } = useLocale();
  const creditsShort = status.credits && status.credits.passed < status.credits.required;
  return (
    <div className="flex flex-col gap-1">
      <Typography as="p" variant="label" color="strong" className="m-0">
        {status.state === "available" ? text("You can take this") : text("Not yet available")}
      </Typography>
      {status.missing.length > 0 && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("Pass first:")} <CourseNames ids={status.missing} data={data} />
        </Typography>
      )}
      {creditsShort && status.credits && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("Needs {{v0}} credits; you have {{v1}}", {
            v0: status.credits.required,
            v1: status.credits.passed,
          })}
        </Typography>
      )}
      {status.takeWith.length > 0 && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("Can be taken together with:")} <CourseNames ids={status.takeWith} data={data} />
        </Typography>
      )}
      {status.notes.length > 0 && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("Also check yourself:")} {status.notes.join("; ")}
        </Typography>
      )}
    </div>
  );
}

/** Drawer footer: mark the course as passed and see whether it can be taken. */
export function CourseProgressFooter({
  course,
  data,
  progress,
}: {
  course: Course;
  data: Curriculum;
  progress: Progress;
}) {
  const { text } = useLocale();
  const status = progress.status.get(course.id);
  return (
    <div className="flex flex-col gap-2">
      <SwitchRow
        label={text("I passed this course")}
        checked={progress.passed.has(course.id)}
        onCheckedChange={(checked) => progress.setPassed(course.id, checked)}
      />
      {status && status.state !== "passed" && <StatusLines status={status} data={data} />}
    </div>
  );
}

function useAvailableCounts(progress: Progress, data: Curriculum) {
  let required = 0;
  let electives = 0;
  for (const course of data.all) {
    if (progress.status.get(course.id)?.state !== "available") continue;
    if (isCore(course)) required += 1;
    else electives += 1;
  }
  return { required, electives };
}

function SemesterSetup({
  lastSemester,
  onPick,
  onSkip,
}: {
  lastSemester: number;
  onPick: (semester: number) => void;
  onSkip: () => void;
}) {
  const { text } = useLocale();
  const semesters = Array.from({ length: Math.min(8, lastSemester + 1) }, (_, index) => index + 1);
  return (
    <div className="flex flex-col gap-3">
      <Typography as="p" variant="label" color="strong" className="m-0" id="semester-setup-label">
        {text("Which semester are you in now?")}
      </Typography>
      <div role="group" aria-labelledby="semester-setup-label" className="flex flex-wrap gap-2">
        {semesters.map((semester) => (
          <Button.Root
            key={semester}
            variant="neutral"
            mode="stroke"
            size="small"
            className="min-w-10 justify-center"
            aria-label={text("Semester {{v0}}", { v0: semester })}
            onClick={() => onPick(semester)}
          >
            {semester}
          </Button.Root>
        ))}
      </div>
      <Typography as="p" variant="paragraph" color="muted" className="m-0">
        {text("We tick the required courses before it. You can fix the rest on the map.")}
      </Typography>
      <Button.Root
        variant="neutral"
        mode="ghost"
        size="small"
        className="self-start"
        onClick={onSkip}
      >
        {text("I'll tick them myself")}
      </Button.Root>
    </div>
  );
}

function ProgressSummary({
  progress,
  data,
  highlight,
  onHighlightChange,
  onEdit,
}: {
  progress: Progress;
  data: Curriculum;
  highlight: boolean;
  onHighlightChange: (value: boolean) => void;
  onEdit: () => void;
}) {
  const { text } = useLocale();
  const available = useAvailableCounts(progress, data);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Typography as="p" variant="label" color="strong" className="m-0">
          {text("{{v0}} required courses you can take now", { v0: available.required })}
        </Typography>
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("{{v0}} passed · {{v1}} credits · {{v2}} electives open", {
            v0: progress.passed.size,
            v1: progress.credits,
            v2: available.electives,
          })}
        </Typography>
      </div>
      <SwitchRow
        label={text("Highlight what I can take")}
        checked={highlight}
        onCheckedChange={onHighlightChange}
      />
      <div className="flex flex-wrap gap-2">
        <Button.Root variant="primary" mode="filled" size="small" onClick={onEdit}>
          {text("Edit passed courses")}
        </Button.Root>
        <Button.Root variant="neutral" mode="stroke" size="small" onClick={progress.clear}>
          {text("Start over")}
        </Button.Root>
      </div>
      <Typography as="p" variant="caption" color="muted" className="m-0">
        {text("Guidance only. Confirm in SIMASTER before you register.")}
      </Typography>
    </div>
  );
}

/** Top-bar entry to the student's progress: first-time setup, then a summary. */
export function ProgressButton({
  progress,
  data,
  lastSemester,
  open,
  onOpenChange,
  highlight,
  onHighlightChange,
  onStartMarking,
}: {
  progress: Progress;
  data: Curriculum;
  lastSemester: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlight: boolean;
  onHighlightChange: (value: boolean) => void;
  onStartMarking: () => void;
}) {
  const { text } = useLocale();
  const count = progress.passed.size;
  const startMarking = () => {
    onOpenChange(false);
    onStartMarking();
  };
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="medium"
          aria-label={text("Courses I've passed")}
          title={text("Courses I've passed")}
        >
          <RiCheckboxMultipleLine className="size-5" aria-hidden="true" />
          {count > 0 && <span aria-hidden="true">{count}</span>}
        </Button.Root>
      </Popover.Trigger>
      <Popover.Content
        side="bottom"
        align="end"
        sideOffset={8}
        showArrow={false}
        className="flex w-[320px] max-w-[calc(100vw-24px)] flex-col gap-3 p-4"
      >
        <Typography as="h2" variant="label" color="strong" className="m-0">
          {count === 0 ? text("What have you passed?") : text("Your progress")}
        </Typography>
        {count === 0 ? (
          <SemesterSetup
            lastSemester={lastSemester}
            onPick={(semester) => {
              if (semester > 1) progress.passThrough(semester - 1);
              startMarking();
            }}
            onSkip={startMarking}
          />
        ) : (
          <ProgressSummary
            progress={progress}
            data={data}
            highlight={highlight}
            onHighlightChange={onHighlightChange}
            onEdit={startMarking}
          />
        )}
      </Popover.Content>
    </Popover.Root>
  );
}

/** Pinned while marking: what to do, the running total, and the way out. */
export function MarkBar({ progress, onDone }: { progress: Progress; onDone: () => void }) {
  const { text } = useLocale();
  return (
    <div
      role="region"
      aria-label={text("Ticking passed courses")}
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl items-center gap-3 rounded-xl bg-bg-white-0 p-3 pl-4 shadow-regular-md ring-1 ring-stroke-soft-200"
    >
      <div className="min-w-0 flex-1">
        <Typography as="p" variant="label" color="strong" className="m-0">
          {text("Tap the courses you've passed")}
        </Typography>
        <Typography as="p" variant="caption" color="muted" className="m-0" aria-live="polite">
          {text("{{v0}} passed · {{v1}} credits", {
            v0: progress.passed.size,
            v1: progress.credits,
          })}
        </Typography>
      </div>
      <Button.Root variant="primary" mode="filled" size="medium" onClick={onDone}>
        {text("Done")}
      </Button.Root>
    </div>
  );
}
