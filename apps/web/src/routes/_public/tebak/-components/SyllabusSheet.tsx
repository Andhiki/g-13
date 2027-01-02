import { motion as m, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { maxGuesses } from "../-shared/puzzle";
import type { Puzzle } from "../-shared/puzzle";

// Fixed widths: bars as long as the hidden words would give them away.
const barWidths = ["62%", "78%", "54%", "70%", "46%", "66%"];

/** The answer's syllabus with its title and the topics still to come blacked out. */
export function SyllabusSheet({
  day,
  puzzle,
  revealed,
  over,
}: {
  day: number;
  puzzle: Puzzle;
  revealed: number;
  over: boolean;
}) {
  const { text, courseName } = useLocale("tebak");
  const { course } = puzzle;
  const clues = puzzle.clues.slice(0, maxGuesses);
  return (
    <div className="rounded-2xl border border-stroke-soft-200 px-5 py-5 sm:px-6">
      <Typography as="p" variant="caption" color="muted" className="m-0">
        {text("Puzzle #{{day}}", { day })}
      </Typography>
      <Typography as="h2" variant="title" color="strong" className="mb-4 mt-1">
        <Redacted
          revealed={over}
          delay={0.15}
          barWidth="72%"
          hiddenLabel={text("Hidden course name")}
        >
          {courseName(course)}
        </Redacted>
      </Typography>
      <ol className="m-0 list-none p-0">
        {clues.map((clue, index) => (
          <li key={clue} className="flex gap-3 border-t border-stroke-soft-200 py-3 last:pb-0">
            <Typography
              as="span"
              variant="paragraph"
              color="muted"
              className="w-3 shrink-0 tabular-nums"
            >
              {index + 1}
            </Typography>
            <Typography as="span" variant="paragraph" color="strong" className="min-w-0 flex-1">
              <Redacted
                revealed={index < revealed}
                delay={over ? 0.5 + index * 0.07 : 0.1}
                barWidth={barWidths[index]}
                hiddenLabel={text("Hidden topic")}
              >
                {clue}
              </Redacted>
            </Typography>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Text under a black bar; revealing it slides the bar off to the right. */
function Redacted({
  revealed,
  delay,
  barWidth,
  hiddenLabel,
  children,
}: {
  revealed: boolean;
  delay: number;
  barWidth: string;
  hiddenLabel: string;
  children: ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const [hiddenAtFirst] = useState(!revealed);
  const bar = (
    <span
      className="block h-[0.8lh] translate-y-[0.1lh] rounded bg-bg-surface-800"
      style={{ width: barWidth }}
    />
  );
  if (!revealed) {
    return (
      <span className="block h-[1lh]">
        <span className="sr-only">{hiddenLabel}</span>
        {bar}
      </span>
    );
  }
  if (!hiddenAtFirst || reducedMotion) return <span className="block">{children}</span>;
  const transition = { delay, duration: 0.55, ease: [0.23, 1, 0.32, 1] as const };
  return (
    <m.span
      className="relative block overflow-hidden"
      initial={{ height: "1lh" }}
      animate={{ height: "auto" }}
      transition={transition}
    >
      <m.span
        className="block"
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={transition}
      >
        {children}
      </m.span>
      <m.span
        aria-hidden="true"
        className="absolute inset-x-0 top-0"
        initial={{ x: "0%" }}
        animate={{ x: "101%" }}
        transition={transition}
      >
        {bar}
      </m.span>
    </m.span>
  );
}
