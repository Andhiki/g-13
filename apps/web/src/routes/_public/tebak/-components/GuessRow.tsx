import { RiArrowDownLine, RiArrowUpLine, RiCheckLine, RiCloseLine } from "@remixicon/react";
import { motion as m, useReducedMotion } from "motion/react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { Badge } from "@/ui/badge";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { compare } from "../-shared/puzzle";
import type { Hint } from "../-shared/puzzle";

const hintIcons = {
  match: RiCheckLine,
  higher: RiArrowUpLine,
  lower: RiArrowDownLine,
  different: RiCloseLine,
};

export function useHintText() {
  const { text } = useLocale("tebak");
  return ({ label, value }: Hint) =>
    text(label, { value: typeof value === "string" ? text(value) : value });
}

export function GuessRow({
  guess,
  answer,
  animated,
}: {
  guess: CurriculumCourse;
  answer: CurriculumCourse;
  animated: boolean;
}) {
  const { courseName } = useLocale("tebak");
  const hintText = useHintText();
  const reducedMotion = useReducedMotion();
  const still = !animated || reducedMotion;
  return (
    <m.li
      className="overflow-hidden"
      initial={still ? false : { height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
    >
      <div className="py-3">
        <Typography as="p" variant="label" color="strong" className="m-0">
          {courseName(guess)}
        </Typography>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {compare(guess, answer).map((hint, index) => {
            const Icon = hintIcons[hint.result];
            return (
              <m.span
                key={hint.label}
                className="flex"
                initial={still ? false : { opacity: 0, scale: 0.75 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  type: "spring",
                  duration: 0.3,
                  bounce: 0.3,
                  delay: 0.15 + index * 0.1,
                }}
              >
                <Badge.Root variant={hint.result === "match" ? "success" : "light"} size="medium">
                  <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                  {hintText(hint)}
                </Badge.Root>
              </m.span>
            );
          })}
        </div>
      </div>
    </m.li>
  );
}
