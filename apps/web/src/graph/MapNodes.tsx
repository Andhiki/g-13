import { useLocale } from "../useLocale";
import { memo } from "react";
import { Typography } from "../ui/typography";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { tv } from "tailwind-variants";
import { courseLayout } from "../courses/layout";
import { creditsFor, isCore } from "../courses/course-utils";
import type { CourseNodeData, LaneNodeData } from "./model";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { RiCheckboxBlankCircleLine, RiCheckboxCircleFill } from "@remixicon/react";
import { Button } from "../ui/button";

const courseStyles = tv({
  slots: {
    root: "group relative animate-in fade-in-0 transition-opacity duration-150 motion-reduce:animate-none",
    button:
      "relative flex w-full cursor-[var(--interactive-cursor)] flex-col items-stretch rounded-lg border-0 bg-transparent px-3 pt-[34px] pb-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary-base [[data-compact-nodes=true]_&]:justify-center [[data-compact-nodes=true]_&]:px-3 [[data-compact-nodes=true]_&]:py-2 [[data-compact-nodes=true]_&]:text-center ring-offset-2 ring-offset-bg-white-0 hover:ring-2 hover:ring-stroke-sub-300",
    surface:
      "border border-stroke-soft-200 bg-bg-white-0 group-hover:border-stroke-sub-300 group-hover:bg-bg-weak-50",
    title:
      "m-0 shrink-0 line-clamp-2 text-text-strong-950 group-hover:text-text-strong-950 group-focus-within:text-text-strong-950",
    credit:
      "bg-[color-mix(in_srgb,var(--color-bg-weak-50)_65%,var(--color-bg-white-0))] group-hover:bg-bg-weak-50",
  },
  variants: {
    choice: {
      true: {
        surface:
          "border-transparent bg-bg-weak-50 group-hover:border-transparent group-hover:bg-bg-soft-200",
      },
    },
    state: {
      selected: {
        button: "ring-2 ring-primary-base hover:ring-primary-base",
        surface: "bg-primary-lighter group-hover:bg-primary-lighter",
        title: "text-text-strong-950",
        credit:
          "bg-[color-mix(in_srgb,var(--color-bg-weak-50)_65%,var(--color-primary-lighter))] group-hover:bg-[color-mix(in_srgb,var(--color-bg-weak-50)_65%,var(--color-primary-lighter))]",
      },
      prerequisite: {
        button: "ring-2 ring-warning-dark hover:ring-warning-dark",
        title: "text-text-strong-950",
      },
      dependent: {
        button: "ring-2 ring-feature-dark hover:ring-feature-dark",
        title: "text-text-strong-950",
      },
      unrelated: { root: "opacity-[0.42]" },
    },
    progress: {
      passed: {
        root: "opacity-60",
        surface: "bg-bg-weak-50 group-hover:bg-bg-soft-200",
      },
      available: { button: "ring-2 ring-success-base hover:ring-success-base" },
      blocked: { root: "opacity-[0.42]" },
    },
    marked: {
      true: {
        button: "ring-2 ring-success-base hover:ring-success-base",
        surface: "bg-success-lighter group-hover:bg-success-lighter",
        credit: "bg-success-lighter group-hover:bg-success-lighter",
      },
    },
  },
});

const tab = "h-[25px] truncate rounded-t-lg border-b-0 px-3 pt-[3px] text-text-sub-600";

function CourseNodeMetadata({
  course,
  choice,
  credit,
  passed,
  surface,
  creditClass,
}: {
  course: CourseNodeData["course"];
  choice: boolean;
  credit: number | null;
  passed: boolean;
  surface: ReturnType<typeof courseStyles>["surface"];
  creditClass: string;
}) {
  const { text, courseName } = useLocale();
  return (
    <div
      data-course-metadata
      className="absolute inset-x-0 top-0 flex items-center [[data-compact-nodes=true]_&]:hidden"
    >
      <Typography
        as="span"
        variant="caption"
        className={surface({ class: tab + " max-w-[calc(100%-72px)]" })}
      >
        {course.code || (choice ? text("Elective slot") : courseName(course))}
      </Typography>
      <Typography
        as="span"
        variant="caption"
        className={surface({
          class: tab + " -ml-px flex-none " + creditClass,
        })}
      >
        {passed ? text("Passed") : credit === null ? "—" : credit + text(" credits")}
      </Typography>
    </div>
  );
}

export const CourseNode = memo(function CourseNode({
  data,
}: NodeProps<Node<CourseNodeData, "course">>) {
  const { text, courseName } = useLocale();
  const course = data.course;
  const credit = creditsFor(course);
  const choice = !isCore(course) || course.id.startsWith("2021-slot-");
  const mark = data.mark ?? null;
  const unlock = data.state ? undefined : (data.progress ?? undefined);
  // Only required courses get the "can take" ring; open electives would ring the whole map.
  const progress = unlock === "available" && choice ? undefined : unlock;
  const styles = courseStyles({
    choice,
    state: data.state ?? undefined,
    progress,
    marked: mark?.passed ?? false,
  });
  const MarkIcon = mark?.passed ? RiCheckboxCircleFill : RiCheckboxBlankCircleLine;
  return (
    <div
      style={{ width: courseLayout.cardWidth }}
      className={styles.root()}
      data-course={course.id}
      data-course-kind={choice ? "choice" : "core"}
      data-course-state={data.state ?? undefined}
      data-course-progress={progress}
      data-course-marked={mark ? mark.passed : undefined}
    >
      <div
        data-course-surface
        aria-hidden="true"
        className={styles.surface({
          class:
            "pointer-events-none absolute inset-x-0 top-6 bottom-0 rounded-[0_8px_8px_8px] [[data-compact-nodes=true]_&]:top-0 [[data-compact-nodes=true]_&]:rounded-lg",
        })}
      />
      {data.incoming.length > 0 && (
        <Handle id="in" type="target" position={Position.Left} className="invisible!" />
      )}
      <ButtonPrimitive
        data-course-button
        style={{ height: courseLayout.cardHeight }}
        className={styles.button()}
        onClick={() => (mark ? mark.toggle(course.id) : data.choose(course.id))}
        aria-label={
          mark
            ? text("I passed {{v0}}", { v0: courseName(course) })
            : text("Open details ") + courseName(course)
        }
        aria-pressed={mark ? mark.passed : data.state === "selected"}
      >
        <CourseNodeMetadata
          course={course}
          choice={choice}
          credit={credit}
          passed={mark ? mark.passed : unlock === "passed"}
          surface={styles.surface}
          creditClass={styles.credit()}
        />
        <Typography
          data-course-title
          as="strong"
          variant="label"
          className={styles.title({
            class:
              "[[data-compact-nodes=true]_&]:line-clamp-3 [[data-compact-nodes=true]_&]:text-[20px] [[data-compact-nodes=true]_&]:leading-[1.2]",
          })}
        >
          {courseName(course)}
        </Typography>
        {mark && (
          <MarkIcon
            aria-hidden="true"
            className={`absolute right-2.5 bottom-2.5 size-6 ${mark.passed ? "text-success-base" : "text-text-soft-400"}`}
          />
        )}
      </ButtonPrimitive>
      {data.outgoing.length > 0 && (
        <Handle id="out" type="source" position={Position.Right} className="invisible!" />
      )}
    </div>
  );
});

export const LaneNode = memo(function LaneNode({
  id,
  data,
}: NodeProps<Node<LaneNodeData, "lane">>) {
  const { text } = useLocale();
  const section = id === "lane-choices";
  return (
    <div
      data-map-lane
      className={
        "pointer-events-none flex size-full items-center justify-center " +
        (data.active ? "text-primary-base" : "text-text-sub-600")
      }
    >
      <Typography
        as={section ? "h2" : "strong"}
        variant={section ? "title" : "label"}
        className={section ? "m-0 text-text-strong-950" : undefined}
      >
        {text(data.title)}
      </Typography>
      {data.bulk && (
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="xxsmall"
          className="nodrag nopan pointer-events-auto ml-3"
          aria-label={text(data.bulk.allPassed ? "Untick all of {{v0}}" : "Tick all of {{v0}}", {
            v0: text(data.title),
          })}
          onClick={data.bulk.run}
        >
          {text(data.bulk.allPassed ? "Untick all" : "Tick all")}
        </Button.Root>
      )}
    </div>
  );
});
