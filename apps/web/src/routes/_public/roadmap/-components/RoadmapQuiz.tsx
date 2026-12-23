import { useLocale } from "@/useLocale";
import { RiArrowLeftLine, RiCornerDownLeftLine } from "@remixicon/react";
import { Typography } from "@/ui/typography";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { motion as m, useReducedMotion } from "motion/react";
import { Kbd } from "@/ui/kbd";
import { Button } from "@/ui/button";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { answerQuestion, questionIndex, quizQuestions } from "../-shared/quiz";
import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch } from "../-shared/search";
import { noteRoadmapCreated } from "@/ui/star-nudge";
import { showStarNudgeToast } from "@/ui/star-nudge-toast";

function QuizChoiceCard({
  choice,
  choiceIndex,
  selected,
  reducedMotion,
  onChoose,
}: {
  choice: { value: string; label: string };
  choiceIndex: number;
  selected: boolean;
  reducedMotion: boolean | null;
  onChoose: () => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <m.div
      variants={{
        hidden: { opacity: 0, y: 20, scale: 0.98 },
        visible: { opacity: 1, y: 0, scale: 1 },
      }}
      transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="min-w-0"
    >
      <Button.Root
        variant={selected ? "primary" : "neutral"}
        mode={selected ? "lighter" : "stroke"}
        aria-pressed={selected}
        className={
          // oxlint-disable-next-line shadcn/no-restyle -- quiz choice card: bare p-0 button — the card's padding and text sizing live on the inner wrapper so the ring traces the card box
          "min-h-24 h-auto w-full whitespace-normal p-0 sm:min-h-32"
        }
        aria-keyshortcuts={String(choiceIndex + 1)}
        onClick={onChoose}
      >
        <Kbd.Root aria-hidden="true" className="absolute left-3 top-3">
          {choiceIndex + 1}
        </Kbd.Root>
        <span className="px-10 py-8 text-text-strong-950 text-label-sm sm:px-12">
          {text(choice.label)}
        </span>
      </Button.Root>
    </m.div>
  );
}
function QuizChoiceGrid({
  choices,
  selected,
  reducedMotion,
  onChoose,
}: {
  choices: readonly { value: string; label: string }[];
  selected?: string;
  reducedMotion: boolean | null;
  onChoose: (value: string) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <m.div
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: 0,
            staggerChildren: reducedMotion ? 0 : 0.03,
          },
        },
      }}
      className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
      role="group"
      aria-label={text("Answer choices")}
      aria-describedby="quiz-description"
    >
      {choices.map((choice, choiceIndex) => (
        <QuizChoiceCard
          key={choice.value}
          choice={choice}
          choiceIndex={choiceIndex}
          selected={selected === choice.value}
          reducedMotion={reducedMotion}
          onChoose={() => onChoose(choice.value)}
        />
      ))}
    </m.div>
  );
}

function QuizQuestionHeader({
  title,
  description,
  heading,
  reducedMotion,
}: {
  title: string;
  description: string;
  heading: RefObject<HTMLHeadingElement | null>;
  reducedMotion: boolean | null;
}) {
  const { text } = useLocale("roadmap");
  const titleClassName =
    // oxlint-disable-next-line shadcn/no-restyle -- programmatic focus target; keyboard focus is shown by the quiz choice and footer buttons
    "m-0 max-w-[680px] outline-none";

  return (
    <m.div
      variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
      transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <Typography
        as="h1"
        variant="question"
        id="quiz-title"
        ref={heading}
        tabIndex={-1}
        className={titleClassName}
      >
        {text(title)}
      </Typography>
      <Typography
        as="p"
        variant="paragraph"
        color="muted"
        id="quiz-description"
        className="mb-8 mt-3 max-w-[650px]"
      >
        {text(description)}
      </Typography>
    </m.div>
  );
}

function QuizFooter({
  canGoBack,
  canAdvance,
  isLast,
  onBack,
  onAdvance,
}: {
  canGoBack: boolean;
  canAdvance: boolean;
  isLast: boolean;
  onBack: () => void;
  onAdvance: () => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <footer className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-stroke-soft-200 bg-bg-white-0 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mt-10 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-3">
      <Button.Root
        variant="neutral"
        mode="ghost"
        disabled={!canGoBack}
        aria-keyshortcuts="ArrowLeft"
        onClick={onBack}
      >
        {text("Back")}
        <Kbd.Root aria-hidden="true">
          <RiArrowLeftLine className="size-3" />
        </Kbd.Root>
      </Button.Root>
      <Button.Root
        variant="neutral"
        mode="filled"
        disabled={!canAdvance}
        aria-keyshortcuts="ArrowRight Enter"
        onClick={onAdvance}
      >
        {isLast ? text("View roadmap") : text("Next")}
        <Kbd.Root aria-hidden="true">
          <RiCornerDownLeftLine className="size-3" />
        </Kbd.Root>
      </Button.Root>
    </footer>
  );
}

/** Whether Enter belongs to the focused control: a link, or a button other than the chosen answer. */
function focusedControlTakesEnter() {
  const control = document.activeElement?.closest("a[href], button");
  return control ? control.getAttribute("aria-pressed") !== "true" : false;
}

export function RoadmapQuiz({
  answers,
  update,
}: {
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
}) {
  const { text: commonText } = useLocale();
  const reducedMotion = useReducedMotion();
  const questions = quizQuestions(answers, useCurriculumCatalog());
  const index = questionIndex(questions, answers);
  const question = questions[index];
  const selected = answers[question.key];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [question.key]);
  const advance = () => {
    const next = questions[index + 1];
    update({ ...answers, langkah: next?.key, hasil: next ? undefined : true });
    if (!next && noteRoadmapCreated()) showStarNudgeToast(commonText);
  };
  const choose = (value: string) =>
    update(
      validateRoadmapSearch({
        ...answerQuestion(answers, question.key, value),
        langkah: question.key,
      }),
    );
  // Focus follows a number key, so the Enter that comes next acts on the answer just picked.
  const chooseByKey = (value: string, choiceIndex: number) => {
    choose(value);
    heading.current
      ?.closest("section")
      ?.querySelector<HTMLElement>(`[aria-keyshortcuts="${choiceIndex + 1}"]`)
      ?.focus();
  };
  const back = () => update({ ...answers, langkah: questions[index - 1].key });
  const canAdvance = question.choices.some((choice) => choice.value === selected);
  useKeyboardShortcuts({
    ...Object.fromEntries(
      question.choices.map((choice, choiceIdx) => [
        String(choiceIdx + 1),
        () => chooseByKey(choice.value, choiceIdx),
      ]),
    ),
    ...(index > 0 ? { arrowleft: back } : null),
    ...(canAdvance
      ? {
          arrowright: advance,
          enter: { run: advance, when: () => !focusedControlTakesEnter() },
        }
      : null),
  });
  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col px-5 pt-6 pb-28 sm:px-10 sm:py-10">
      <m.section
        key={question.key}
        initial={reducedMotion ? false : "hidden"}
        animate="visible"
        className="my-auto py-2 sm:py-5"
        aria-labelledby="quiz-title"
      >
        <QuizQuestionHeader
          title={question.title}
          description={question.description}
          heading={heading}
          reducedMotion={reducedMotion}
        />
        <QuizChoiceGrid
          choices={question.choices}
          selected={selected}
          reducedMotion={reducedMotion}
          onChoose={choose}
        />
      </m.section>
      <QuizFooter
        canGoBack={index > 0}
        canAdvance={canAdvance}
        isLast={index === questions.length - 1}
        onBack={back}
        onAdvance={advance}
      />
    </main>
  );
}
