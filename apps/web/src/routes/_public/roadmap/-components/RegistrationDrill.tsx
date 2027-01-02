import { useCallback, useEffect, useRef, useState } from "react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { RiFileCopyLine } from "@remixicon/react";
import { creditsFor, searchCourses } from "@/courses/course-utils";
import { Button } from "@/ui/button";
import { CheckboxRow } from "@/ui/checkbox";
import { FormTextarea } from "@/ui/form-control";
import { Modal } from "@/ui/modal";
import { SearchField } from "@/ui/search-field";
import { toast } from "@/ui/toast";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { drillRows, drillTime, penaltySeconds } from "../-shared/registration-drill";

type Outcome = { time: number; wrong: number; previousBest: number | null };
type Step =
  | { name: "ready" }
  | { name: "countdown"; left: number; rows: CurriculumCourse[] }
  | { name: "table"; startedAt: number; rows: CurriculumCourse[] }
  | { name: "result"; outcome: Outcome };

function useCredits() {
  const { text } = useLocale("roadmap");
  return (course: CurriculumCourse) => {
    const credits = creditsFor(course) ?? 0;
    return text(credits === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: credits });
  };
}

function Ready({ targets, start }: { targets: readonly CurriculumCourse[]; start: () => void }) {
  const { text, courseName } = useLocale("roadmap");
  const credits = useCredits();
  return (
    <>
      <Modal.Body>
        <Typography as="p" variant="paragraph" color="strong" className="mb-2">
          {text("Find and tick these {{v0}} courses. Each wrong tick adds {{v1}} seconds.", {
            v0: targets.length,
            v1: penaltySeconds,
          })}
        </Typography>
        <ul className="divide-y divide-stroke-soft-200">
          {targets.map((course) => (
            <li key={course.id} className="py-2.5">
              <Typography as="p" variant="paragraph" color="strong" className="m-0">
                {courseName(course)}
              </Typography>
              <Typography as="p" variant="caption" color="muted" className="m-0">
                {course.code} · {credits(course)}
              </Typography>
            </li>
          ))}
        </ul>
      </Modal.Body>
      <Modal.Footer>
        <Button.Root variant="neutral" onClick={start}>
          {text("Start")}
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

function Clock({ startedAt, wrong }: { startedAt: number | null; wrong: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(
      () => setElapsed(Math.floor((performance.now() - startedAt) / 1000)),
      100,
    );
    return () => window.clearInterval(timer);
  }, [startedAt]);
  const seconds = elapsed + wrong * penaltySeconds;
  return (
    <Typography as="span" variant="subtitle2" role="timer" className="w-12 shrink-0 tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </Typography>
  );
}

/** The table, and the countdown in its place, so nothing moves when the clock starts. */
function Play({
  targets,
  step,
  announce,
  onFinish,
}: {
  targets: readonly CurriculumCourse[];
  step: Extract<Step, { name: "countdown" | "table" }>;
  announce: (message: string) => void;
  onFinish: (startedAt: number, wrong: number) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const credits = useCredits();
  const [query, setQuery] = useState("");
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const startedAt = step.name === "table" ? step.startedAt : null;
  const playing = startedAt !== null;

  useEffect(() => {
    // On a touch screen the keyboard would cover the table.
    const typing = playing && !window.matchMedia("(pointer: coarse)").matches;
    (typing ? search : list).current?.focus();
  }, [playing]);

  const say = (next: string) => {
    setMessage(next);
    announce(next);
  };
  const tick = (id: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(id);
    else next.delete(id);
    setTicked(next);
    if (on && !wrong.has(id) && !targets.some((course) => course.id === id)) {
      setWrong(new Set([...wrong, id]));
      say(text("Not on your list. +{{v0}} seconds.", { v0: penaltySeconds }));
    } else say("");
  };
  const submit = () => {
    if (startedAt === null) return;
    const left = targets.filter((course) => !ticked.has(course.id)).length;
    if (left === 0) onFinish(startedAt, wrong.size);
    else say(text(left === 1 ? "{{v0}} course left." : "{{v0}} courses left.", { v0: left }));
  };
  const shown = query.trim() ? searchCourses(step.rows, query) : step.rows;

  return (
    <>
      <Modal.Body
        ref={body}
        // A swipe on the table must scroll it, not drag the sheet shut mid-game.
        data-drawer-no-drag=""
        className="@container flex flex-col pb-0"
      >
        <Typography as="h3" variant="label" className="mb-1.5">
          {text("Find these {{v0}} courses", { v0: targets.length })}
        </Typography>
        <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1">
          {targets.map((course) => (
            <li key={course.id}>
              <Typography as="span" variant="code" color="strong">
                {course.code}
              </Typography>
            </li>
          ))}
        </ul>
        <div inert={!playing} className="shrink-0">
          <SearchField
            inputRef={search}
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              list.current?.scrollTo(0, 0);
              // With a phone keyboard open, the course codes would push the results out of view.
              body.current?.scrollTo(0, body.current.scrollHeight);
            }}
            label={text("Search courses")}
            placeholder={text("Course name or code")}
            clearLabel={text("Clear search")}
          />
        </div>
        <div
          ref={list}
          tabIndex={-1}
          className="-mx-5 mt-3 min-h-32 flex-1 overflow-y-auto overscroll-contain pl-5 outline-none"
        >
          {/* As wide as the search box, so a scrollbar coming and going moves nothing. */}
          <div className="h-full w-[100cqw]">
            {step.name === "countdown" ? (
              <div className="flex h-full items-center justify-center" aria-hidden="true">
                <div
                  key={step.left}
                  className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-200"
                >
                  <Typography
                    as="span"
                    variant="graphTitle"
                    color="strong"
                    className="tabular-nums"
                  >
                    {step.left}
                  </Typography>
                </div>
              </div>
            ) : shown.length === 0 ? (
              <Typography as="p" variant="paragraph" color="muted" className="my-3">
                {text("No matching courses.")}
              </Typography>
            ) : (
              <ul className="divide-y divide-stroke-soft-200">
                {shown.map((course) => (
                  <li key={course.id} className="py-1">
                    <CheckboxRow
                      checked={ticked.has(course.id)}
                      onCheckedChange={(on) => tick(course.id, on)}
                      detail={
                        <span className="inline-block min-w-14 text-right tabular-nums">
                          {wrong.has(course.id) ? (
                            <Typography as="span" variant="caption" color="danger">
                              {text("+{{v0}} sec", { v0: penaltySeconds })}
                            </Typography>
                          ) : (
                            credits(course)
                          )}
                        </span>
                      }
                    >
                      <span className="flex flex-col sm:flex-row sm:items-baseline sm:gap-x-3">
                        <Typography
                          as="span"
                          variant="code"
                          color="muted"
                          className="shrink-0 sm:w-24"
                        >
                          {course.code}
                        </Typography>
                        <span className="min-w-0 sm:flex-1">{courseName(course)}</span>
                      </span>
                    </CheckboxRow>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Clock startedAt={startedAt} wrong={wrong.size} />
        <Typography as="p" variant="paragraph" color="muted" className="min-w-0 flex-1">
          {message}
        </Typography>
        <Button.Root variant="neutral" disabled={!playing} onClick={submit}>
          {text("Submit")}
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

function Result({
  outcome,
  courseCount,
  announce,
  again,
}: {
  outcome: Outcome;
  courseCount: number;
  announce: (message: string) => void;
  again: () => void;
}) {
  const { text, language } = useLocale("roadmap");
  const [manual, setManual] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const { time, wrong, previousBest } = outcome;
  const seconds = (ms: number) =>
    new Intl.NumberFormat(language, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(ms / 1000);
  const shared = `${text(
    "Registration drill: {{v0}} courses in {{v1}} seconds. Wrong ticks: {{v2}}.",
    { v0: courseCount, v1: seconds(time), v2: wrong },
  )}\n${window.location.origin}/roadmap`;
  const title = text("{{v0}} seconds", { v0: seconds(time) });
  const ticks =
    wrong === 0
      ? text("No wrong ticks.")
      : text("Wrong ticks: {{v0}}, adding {{v1}} seconds.", {
          v0: wrong,
          v1: wrong * penaltySeconds,
        });
  useEffect(() => {
    summary.current?.focus();
    announce(`${title}. ${ticks}`);
  }, [announce, title, ticks]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shared);
      toast.success(text("Result copied."));
    } catch {
      setManual(true);
    }
  };
  return (
    <Modal.Body className="flex flex-col">
      {/* No footer: Try again under the Submit button would catch a double click. */}
      <div className="m-auto w-full text-center">
        <div ref={summary} tabIndex={-1} className="outline-none">
          <Typography as="h3" variant="pageTitle" color="strong" className="tabular-nums">
            {title}
          </Typography>
          <Typography as="p" variant="paragraph" color="muted" className="mt-2">
            {ticks}
          </Typography>
          {previousBest !== null && (
            <Typography as="p" variant="paragraph" color="muted" className="mt-1">
              {time < previousBest
                ? text("Your best time so far.")
                : text("Best time: {{v0}} seconds.", { v0: seconds(previousBest) })}
            </Typography>
          )}
        </div>
        <div className="mt-6 flex justify-center gap-2">
          <Button.Root variant="neutral" mode="stroke" onClick={() => void copy()}>
            <RiFileCopyLine className="size-5" aria-hidden="true" />
            {text("Copy result")}
          </Button.Root>
          <Button.Root variant="neutral" onClick={again}>
            {text("Try again")}
          </Button.Root>
        </div>
        {manual && (
          <div className="mt-6 w-full text-left">
            <Typography as="p" variant="paragraph" color="muted" className="mb-2">
              {text("Copy the result from here.")}
            </Typography>
            <FormTextarea
              aria-label={text("Drill result")}
              autoFocus
              readOnly
              rows={3}
              value={shared}
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
        )}
      </div>
    </Modal.Body>
  );
}

/** A timed game: find next semester's courses in a shuffled table. It registers nothing. */
export function RegistrationDrill({
  targets,
  edition,
  best,
  setBest,
}: {
  targets: readonly CurriculumCourse[];
  edition: readonly CurriculumCourse[];
  best: number | null;
  setBest: (time: number) => void;
}) {
  const { text } = useLocale("roadmap");
  const [step, setStep] = useState<Step>({ name: "ready" });
  const [announcement, setAnnouncement] = useState({ message: "", count: 0 });
  const announce = useCallback(
    (message: string) => setAnnouncement(({ count }) => ({ message, count: count + 1 })),
    [],
  );

  useEffect(() => {
    if (step.name !== "countdown") return;
    const { left, rows } = step;
    const timer = window.setTimeout(() => {
      announce(left > 1 ? String(left - 1) : text("Go!"));
      setStep(
        left > 1
          ? { name: "countdown", left: left - 1, rows }
          : { name: "table", startedAt: performance.now(), rows },
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [step, text, announce]);

  const start = () => {
    announce("3");
    setStep({ name: "countdown", left: 3, rows: drillRows(targets, edition, Date.now()) });
  };
  const finish = (startedAt: number, wrong: number) => {
    const time = drillTime(performance.now() - startedAt, wrong);
    setStep({ name: "result", outcome: { time, wrong, previousBest: best } });
    setBest(best === null ? time : Math.min(best, time));
  };

  return (
    <>
      <span role="status" className="sr-only">
        {/* A new element each time, so the same message is read out again. */}
        <span key={announcement.count}>{announcement.message}</span>
      </span>
      {step.name === "ready" && <Ready targets={targets} start={start} />}
      {(step.name === "countdown" || step.name === "table") && (
        <Play targets={targets} step={step} announce={announce} onFinish={finish} />
      )}
      {step.name === "result" && (
        <Result
          outcome={step.outcome}
          courseCount={targets.length}
          announce={announce}
          again={start}
        />
      )}
    </>
  );
}
