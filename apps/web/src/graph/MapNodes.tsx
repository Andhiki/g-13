import { useLocale } from "../useLocale";
import { memo } from "react";
import { Typography } from "../ui/typography";
import { Handle, Position } from "@xyflow/react";
import type { Node, NodeProps } from "@xyflow/react";
import { tv } from "../ui/tv";
import { courseLayout } from "../courses/layout";
import { creditsFor, isCore, semesterLabel } from "../courses/course-utils";
import type { CourseNodeData, LaneNodeData } from "./model";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { RiArrowRightLine, RiLockLine } from "@remixicon/react";

// Cards out of view skip layout and paint but stay in the page, so Tab and screen readers reach
// them. React Flow's onlyRenderVisibleElements would remove them.
const courseStyles = tv({
  slots: {
    root: "group relative transition-opacity duration-150 motion-reduce:transition-none",
    button:
      "relative flex w-full [content-visibility:auto] cursor-[var(--interactive-cursor)] flex-col items-stretch rounded-lg border-0 bg-transparent px-3 pt-[34px] pb-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary-base [[data-compact-nodes=true]_&]:justify-center [[data-compact-nodes=true]_&]:px-3 [[data-compact-nodes=true]_&]:py-2 [[data-compact-nodes=true]_&]:text-center ring-offset-2 ring-offset-bg-white-0 hover:ring-2 hover:ring-stroke-sub-300",
    surface:
      "border border-stroke-soft-200 bg-bg-white-0 group-hover:border-stroke-sub-300 group-hover:bg-bg-weak-50",
    title: "m-0 shrink-0 line-clamp-2 text-text-strong-950",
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
        credit:
          "bg-[color-mix(in_srgb,var(--color-bg-weak-50)_65%,var(--color-primary-lighter))] group-hover:bg-[color-mix(in_srgb,var(--color-bg-weak-50)_65%,var(--color-primary-lighter))]",
      },
      prerequisite: {
        button: "ring-2 ring-warning-dark hover:ring-warning-dark",
      },
      dependent: {
        button: "ring-2 ring-feature-dark hover:ring-feature-dark",
      },
      unrelated: { root: "opacity-[0.42]" },
    },
  },
});

const tab = "h-[25px] truncate rounded-t-lg border-b-0 px-3 pt-[3px] text-text-sub-600";

function CourseNodeMetadata({
  course,
  choice,
  credit,
  surface,
  creditClass,
}: {
  course: CourseNodeData["course"];
  choice: boolean;
  credit: number | null;
  surface: ReturnType<typeof courseStyles>["surface"];
  creditClass: string;
}) {
  const { text, courseName } = useLocale();
  return (
    <div className="absolute inset-x-0 top-0 flex items-center [[data-compact-nodes=true]_&]:hidden">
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
        {credit === null ? "—" : credit + text(credit === 1 ? " credit" : " credits")}
      </Typography>
    </div>
  );
}

const relationMarks = {
  prerequisite: {
    name: "prerequisite of this course",
    Icon: RiArrowRightLine,
    className: "bg-warning-dark",
  },
  dependent: {
    name: "requires this course",
    Icon: RiLockLine,
    className: "bg-feature-dark",
  },
};

export const CourseNode = memo(function CourseNode({
  data,
}: NodeProps<Node<CourseNodeData, "course">>) {
  const { text, courseName } = useLocale();
  const course = data.course;
  const credit = creditsFor(course);
  const choice = !isCore(course) || course.id.startsWith("2021-slot-");
  const styles = courseStyles({ choice, state: data.state ?? undefined });
  const relation =
    data.state === "prerequisite" || data.state === "dependent" ? relationMarks[data.state] : null;
  const name = [
    text("Open details ") + courseName(course),
    data.semester === null
      ? semesterLabel(course, text)
      : text("Semester {{v0}}", { v0: data.semester }),
    credit !== null && text(credit === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: credit }),
    relation && text(relation.name),
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div
      style={{ width: courseLayout.cardWidth }}
      className={styles.root()}
      data-course={course.id}
    >
      <div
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
        onClick={() => data.choose(course.id)}
        aria-label={name}
        aria-pressed={data.state === "selected"}
      >
        <CourseNodeMetadata
          course={course}
          choice={choice}
          credit={credit}
          surface={styles.surface}
          creditClass={styles.credit()}
        />
        <Typography
          as="strong"
          variant="label"
          className={styles.title({
            class:
              "[[data-compact-nodes=true]_&]:line-clamp-3 [[data-compact-nodes=true]_&]:text-[20px] [[data-compact-nodes=true]_&]:leading-[1.2]",
          })}
        >
          {courseName(course)}
        </Typography>
      </ButtonPrimitive>
      {relation && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -right-2.5 -top-2.5 flex size-5 items-center justify-center rounded-full text-text-white-0 ${relation.className}`}
        >
          <relation.Icon className="size-3.5" />
        </span>
      )}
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
    </div>
  );
});
