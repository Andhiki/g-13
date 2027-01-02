import { useEffect, useId, useRef, useState } from "react";
import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { creditsFor, searchCourses } from "@/courses/course-utils";
import { Button } from "@/ui/button";
import { Combobox } from "@/ui/combobox";
import { prefersReducedMotion } from "@/ui/media-query";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { compare, guessableCourses, maxGuesses } from "../-shared/puzzle";
import type { Puzzle } from "../-shared/puzzle";
import { readGuesses, saveGuesses } from "../-shared/saved-guesses";
import { GuessRow, useHintText } from "./GuessRow";
import { NextPuzzle } from "./NextPuzzle";
import { PuzzleResult } from "./PuzzleResult";
import { SyllabusSheet } from "./SyllabusSheet";

export function PuzzleGame({
  day,
  edition,
  puzzle,
  playToday,
}: {
  day: number;
  edition: CurriculumEdition;
  puzzle: Puzzle;
  playToday: () => void;
}) {
  const { text, courseName } = useLocale("tebak");
  const hintText = useHintText();
  const courses = guessableCourses(edition);
  const [guesses, setGuesses] = useState(() => readGuesses(day, courses));
  const [restored] = useState(guesses.length);
  const resultId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const solved = guesses.at(-1)?.id === puzzle.course.id;
  const over = solved || guesses.length >= maxGuesses;
  const playedHere = guesses.length > restored;
  const last = guesses.at(-1);
  const nextTopic = puzzle.clues.at(guesses.length);

  // The guess form is gone, and focus would go with it. On a phone the result is below the fold.
  useEffect(() => {
    if (!over || !playedHere) return;
    panel.current?.focus({ preventScroll: true });
    // Motion puts the scroll position back while it measures the growing topics in this frame.
    const frame = requestAnimationFrame(() =>
      panel.current?.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [over, playedHere]);

  const guess = (course: CurriculumCourse) => {
    const next = [...guesses, course];
    setGuesses(next);
    saveGuesses(day, next);
  };

  return (
    <section aria-label={text("Puzzle #{{day}}", { day })}>
      <SyllabusSheet
        day={day}
        puzzle={puzzle}
        revealed={over ? maxGuesses : guesses.length + 1}
        over={over}
      />
      {/* The margin leaves room for the topics above, which are still growing to full height. */}
      <div
        ref={panel}
        role="group"
        aria-label={over ? undefined : text("Your guess")}
        aria-labelledby={over ? resultId : undefined}
        tabIndex={-1}
        className="mt-6 scroll-mb-28 outline-none"
      >
        {over ? (
          <PuzzleResult
            day={day}
            puzzle={puzzle}
            guesses={guesses}
            solved={solved}
            animated={playedHere}
            headingId={resultId}
          />
        ) : (
          <GuessForm
            courses={courses.filter((course) => !guesses.includes(course))}
            left={maxGuesses - guesses.length}
            onGuess={guess}
          />
        )}
        <NextPuzzle day={day} finished={over} playToday={playToday} />
      </div>
      <Typography as="p" className="sr-only" role="status">
        {playedHere && last && !over && (
          <>
            {text("{{course}} is wrong. {{hints}}.", {
              course: courseName(last),
              hints: compare(last, puzzle.course).map(hintText).join(", "),
            })}{" "}
            {nextTopic && text("Next topic: {{topic}}", { topic: nextTopic })}
          </>
        )}
      </Typography>
      {guesses.length > 0 && (
        <ol aria-label={text("Your guesses")} className="mt-6 divide-y divide-stroke-soft-200">
          {guesses
            .map((course, index) => (
              <GuessRow
                key={course.id}
                guess={course}
                answer={puzzle.course}
                animated={index >= restored}
              />
            ))
            .reverse()}
        </ol>
      )}
    </section>
  );
}

function GuessForm({
  courses,
  left,
  onGuess,
}: {
  courses: readonly CurriculumCourse[];
  left: number;
  onGuess: (course: CurriculumCourse) => void;
}) {
  const { text, courseName } = useLocale("tebak");
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<CurriculumCourse | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const options = query ? searchCourses(courses, query) : courses;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!choice) {
          input.current?.focus();
          return;
        }
        onGuess(choice);
        setChoice(null);
        setQuery("");
        // Closes the on-screen keyboard, which would cover the hints and the new topic.
        if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
        else input.current?.focus();
      }}
    >
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Combobox.Root
            value={choice}
            itemToValue={(course) => course.id}
            itemToLabel={courseName}
            onValueChange={setChoice}
            query={query}
            onQueryChange={(next, { reason }) => {
              setQuery(next);
              if (reason === "input-change") setChoice(null);
            }}
            filter={false}
            autoHighlight
          >
            <Combobox.Input
              ref={input}
              aria-label={text("Your guess")}
              placeholder={text("Course name")}
            />
            <Combobox.Content>
              <Combobox.Empty>{text("No matching courses.")}</Combobox.Empty>
              <Combobox.List>
                {options.map((course) => (
                  <Combobox.Item key={course.id} value={course} label={courseName(course)}>
                    <span className="min-w-0 flex-1">{courseName(course)}</span>
                    <Typography as="span" variant="caption" color="muted" className="shrink-0">
                      {text("Credits: {{value}}", { value: creditsFor(course) })}
                    </Typography>
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Content>
          </Combobox.Root>
        </div>
        <Button.Root type="submit">{text("Guess")}</Button.Root>
      </div>
      <Typography as="p" variant="caption" color="muted" className="mb-0 mt-2">
        {left === 1 ? text("Last guess") : text("{{count}} guesses left", { count: left })}
      </Typography>
    </form>
  );
}
