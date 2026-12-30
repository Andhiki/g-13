import { useEffect, useEffectEvent, useRef, useState } from "react";
import { RiPlayLine, RiStopLine } from "@remixicon/react";
import { AnimatePresence, motion as m, useReducedMotion } from "motion/react";
import { Button } from "@/ui/button";
import { Tooltip } from "@/ui/tooltip";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import type { Roadmap } from "../-shared/planner";
import { semesterCredits } from "../-shared/schedule";

const stepMs = 1600;
const endingMs = 4000;

/**
 * Plays the plan one semester at a time. `playing` is the semester on screen, one more than
 * `lastSemester` while the ending shows, or null.
 */
export function usePlayback({
  playable,
  lastSemester,
  navigate,
}: {
  playable: boolean;
  lastSemester: number;
  navigate: (navigation: { semester: number } | null) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  if (!playable && playing !== null) setPlaying(null);
  const stop = () => setPlaying(null);
  const show = (semester: number) => {
    setPlaying(semester);
    navigate(semester > lastSemester ? null : { semester });
  };
  const advance = useEffectEvent(() => {
    if (playing === null || playing > lastSemester) stop();
    else show(playing + 1);
  });
  const ending = playing !== null && playing > lastSemester;

  useEffect(() => {
    if (playing === null) return;
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(advance, ending ? endingMs : stepMs);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [playing, ending]);

  const active = playing !== null;
  useEffect(() => {
    if (!active) return;
    // Panning, zooming, and opening a dialog or course all start with one of these events.
    const events = ["pointerdown", "click", "wheel", "focusin"];
    const interrupt = ({ target }: Event) => {
      if (target instanceof Node && button.current?.contains(target)) return;
      setPlaying(null);
    };
    for (const name of events) {
      window.addEventListener(name, interrupt, { capture: true, passive: true });
    }
    return () => {
      for (const name of events) window.removeEventListener(name, interrupt, { capture: true });
    };
  }, [active]);

  // The semesters still to come, which styles.css fades on the map.
  const faded = active
    ? Array.from({ length: lastSemester }, (_, index) => index + 1)
        .filter((semester) => semester > playing)
        .join(" ")
    : undefined;

  return { button, playing, ending, faded, stop, toggle: () => (active ? stop() : show(1)) };
}

type Playback = ReturnType<typeof usePlayback>;

function PlayButton({ button, playing, toggle }: Pick<Playback, "button" | "playing" | "toggle">) {
  const { text } = useLocale("roadmap");
  const label = text(playing === null ? "Play my degree" : "Stop");
  const Icon = playing === null ? RiPlayLine : RiStopLine;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button.Root
          ref={button}
          variant="neutral"
          mode="stroke"
          iconOnly
          aria-label={label}
          aria-keyshortcuts="P"
          onClick={toggle}
        >
          <Icon className="size-5" aria-hidden="true" />
        </Button.Root>
      </Tooltip.Trigger>
      <Tooltip.Content side="top">{label}</Tooltip.Content>
    </Tooltip.Root>
  );
}

/** The Play button and, while playing, the semester and credits so far. */
export function RoadmapPlayback({
  plan,
  playable,
  button,
  playing,
  ending,
  toggle,
}: Playback & { plan: Roadmap; playable: boolean }) {
  const { text } = useLocale("roadmap");
  const reducedMotion = useReducedMotion();
  const statusFor = (semester: number) => {
    if (ending) {
      return text(plan.conflicts.length ? "{{v0}} credits planned" : "{{v0}} credits. Graduated!", {
        v0: plan.totalCredits,
      });
    }
    let credits = 0;
    for (let term = 1; term <= semester; term++) {
      credits += semesterCredits(term, plan.courses, plan.activities);
    }
    return text("Semester {{v0}} · {{v1}} of {{v2}} credits", {
      v0: semester,
      v1: credits,
      v2: plan.totalCredits,
    });
  };
  return (
    <>
      {playable && <PlayButton button={button} playing={playing} toggle={toggle} />}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex justify-center max-[1100px]:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+48px)]"
      >
        <AnimatePresence>
          {playing !== null && (
            <m.div
              data-playback
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
              className="flex h-10 min-w-[256px] items-center justify-center rounded-10 bg-bg-white-0 px-4 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200"
            >
              <Typography as="span" variant="label" color="strong" className="tabular-nums">
                {statusFor(playing)}
              </Typography>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
