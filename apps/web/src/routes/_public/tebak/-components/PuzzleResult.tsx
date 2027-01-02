import { Link } from "@tanstack/react-router";
import { motion as m, useReducedMotion } from "motion/react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { canonicalUrl } from "@/seo/site";
import { Button } from "@/ui/button";
import { FormTextarea } from "@/ui/form-control";
import { HalftoneIllustration } from "@/ui/halftone";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { useSharedLink } from "@/ui/use-shared-link";
import { useLocale } from "@/useLocale";
import { maxGuesses, puzzleEditionId, scoreOf } from "../-shared/puzzle";
import type { Puzzle, Score } from "../-shared/puzzle";

const squares: Record<Score, { emoji: string; label: string; className: string }> = {
  correct: { emoji: "🟩", label: "Correct", className: "bg-success-base" },
  close: { emoji: "🟨", label: "Close", className: "bg-away-base" },
  miss: { emoji: "⬜", label: "Wrong", className: "bg-bg-soft-200" },
};

export function PuzzleResult({
  day,
  puzzle,
  guesses,
  solved,
  animated,
  headingId,
}: {
  day: number;
  puzzle: Puzzle;
  guesses: readonly CurriculumCourse[];
  solved: boolean;
  animated: boolean;
  headingId: string;
}) {
  const { text, courseName } = useLocale("tebak");
  const reducedMotion = useReducedMotion();
  const still = !animated || reducedMotion;
  const scores = guesses.map((guess) => scoreOf(guess, puzzle.course));
  const shareText = [
    `${text("Guess the Course")} #${day} ${solved ? guesses.length : "X"}/${maxGuesses}`,
    scores.map((score) => squares[score].emoji).join(""),
    canonicalUrl("/tebak"),
  ].join("\n");
  const { share, copyLink, dismiss } = useSharedLink({
    selection: shareText,
    content: shareText,
    copiedDuration: 2000,
  });
  const copied = share?.status === "copied";

  return (
    <>
      <div className="flex items-center gap-5">
        {solved && (
          <m.div
            className="shrink-0"
            initial={still ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", duration: 0.6, bounce: 0.4, delay: 0.55 }}
          >
            <HalftoneIllustration glyph="review" done className="h-16 w-auto" />
          </m.div>
        )}
        <div className="min-w-0">
          <Typography as="h2" id={headingId} variant="subtitle1" color="strong" className="m-0">
            {solved
              ? guesses.length === 1
                ? text("Got it on the first guess!")
                : text("Got it in {{count}} guesses!", { count: guesses.length })
              : text("Out of guesses")}
            <span className="sr-only">
              {" "}
              {text("The answer is {{course}}.", { course: courseName(puzzle.course) })}
            </span>
          </Typography>
          <ul className="m-0 mt-2.5 flex list-none gap-1.5 p-0" aria-label={text("Your guesses")}>
            {scores.map((score, index) => (
              <m.li
                key={guesses[index].id}
                className={`size-6 rounded-md ${squares[score].className}`}
                initial={still ? false : { opacity: 0, scale: 0.3 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  type: "spring",
                  duration: 0.4,
                  bounce: 0.45,
                  delay: 0.6 + index * 0.09,
                }}
              >
                <span className="sr-only">{text(squares[score].label)}</span>
              </m.li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button.Root onClick={() => void copyLink()}>
          {copied ? text("Result copied") : text("Share result")}
        </Button.Root>
        <Button.Root asChild variant="neutral" mode="stroke">
          <Link to="/" search={{ kurikulum: puzzleEditionId, mk: puzzle.course.id }}>
            {text("Open course")}
          </Link>
        </Button.Root>
      </div>
      <span className="sr-only" role="status">
        {copied ? text("Result copied") : ""}
      </span>
      <Modal.Root
        open={share?.status === "manual"}
        onOpenChange={(open) => {
          if (!open) dismiss();
        }}
      >
        <Modal.Content>
          <Modal.Header>
            <Modal.Title asChild>
              <Typography as="h2" variant="subtitle1">
                {text("Copy your result")}
              </Typography>
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <FormTextarea
              aria-label={text("Your result")}
              readOnly
              rows={3}
              value={shareText}
              onFocus={(event) => event.currentTarget.select()}
            />
          </Modal.Body>
        </Modal.Content>
      </Modal.Root>
    </>
  );
}
