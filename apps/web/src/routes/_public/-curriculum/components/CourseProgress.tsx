import { useId, useState } from "react";
import type { Course, Curriculum, UnlockStatus } from "@g13/curriculum";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { Button } from "@/ui/button";
import { Select } from "@/ui/select";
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

/** Overlay section: progress summary, bulk marking, highlighting and reset. */
export function CourseProgressControls({
  progress,
  lastSemester,
  highlight,
  onHighlightChange,
}: {
  progress: Progress;
  lastSemester: number;
  highlight: boolean;
  onHighlightChange: (value: boolean) => void;
}) {
  const { text } = useLocale();
  // Remounts the select so it returns to its placeholder after each bulk action.
  const [resetKey, setResetKey] = useState(0);
  const available = [...progress.status.values()].filter(
    (status) => status.state === "available",
  ).length;
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-labelledby="course-progress-label">
      <Typography
        as="p"
        variant="labelSmall"
        color="muted"
        className="m-0"
        id="course-progress-label"
      >
        {text("Your progress")}
      </Typography>
      <Typography as="p" variant="paragraph" className="m-0">
        {text("{{v0}} passed · {{v1}} credits · {{v2}} available", {
          v0: progress.passed.size,
          v1: progress.credits,
          v2: available,
        })}
      </Typography>
      <SwitchRow
        label={text("Highlight what I can take")}
        checked={highlight}
        onCheckedChange={onHighlightChange}
      />
      <Select.Root
        key={resetKey}
        onValueChange={(value) => {
          const semester = Number(value);
          if (semester > 0) progress.passThrough(semester);
          setResetKey((key) => key + 1);
        }}
      >
        <Select.Trigger aria-label={text("Mark required courses passed through semester")}>
          <Select.Value placeholder={text("Mark passed through…")} />
        </Select.Trigger>
        <Select.Content>
          {Array.from({ length: lastSemester }, (_, index) => index + 1).map((semester) => (
            <Select.Item key={semester} value={String(semester)}>
              {text("Semester {{v0}}", { v0: semester })}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <Button.Root
        variant="neutral"
        mode="stroke"
        size="small"
        className="self-start"
        disabled={progress.passed.size === 0}
        onClick={progress.clear}
      >
        {text("Clear")}
      </Button.Root>
    </section>
  );
}
