import type {
  CourseCategory,
  Curriculum,
  CurriculumCourse,
  PrerequisiteRelation,
} from "@g13/domain/curricula";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { Badge } from "../ui/badge";
import { Loading } from "../ui/loading";
import { Typography } from "../ui/typography";
import { useLocale } from "../useLocale";
import { lazy, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DeferredContent } from "../ui/deferred-content";
import { Drawer } from "../ui/drawer";
import { CompactButton } from "../ui/compact-button";
import { useMediaQuery } from "../ui/media-query";
import { RiCloseLine } from "@remixicon/react";
import { CopyCourseButton } from "./CopyCourseButton";
import { courseLabels, creditsFor } from "./course-utils";
import { showStarNudgeToast } from "../ui/star-nudge-toast";
import { noteCourseOpen } from "../ui/star-nudge";
import { courseLayout } from "./layout";

export type CourseDetailsProps = {
  course: CurriculumCourse | null;
  data: Curriculum;
  relations: readonly PrerequisiteRelation[];
  select: (id: string) => void;
  close: () => void;
  modal?: boolean;
  footer?: ReactNode;
  onHeightChange?: (height: number) => void;
};

const loadCourseDetailsPanel = () =>
  import("./CourseDetailsPanel").then((module) => ({ default: module.CourseDetailsPanel }));

const CourseDetailsPanel = lazy(loadCourseDetailsPanel);

function CoursePanelHeader({
  course,
  credit,
  labels,
}: {
  course: CurriculumCourse;
  credit: number | null;
  labels: CourseCategory[];
}) {
  const { text, courseName } = useLocale();
  const codeText = course.code || text("Elective courses");
  return (
    <Drawer.Header className="shrink-0 items-start gap-4 p-4 pt-0 pr-20 sm:p-5 sm:pr-24">
      <div className="min-w-0 flex-1">
        <Typography as="p" variant="caption" color="muted" className="m-0 tabular-nums">
          {credit === null
            ? codeText
            : `${codeText} · ${text(credit === 1 ? "{{v0}} credit" : "{{v0}} credits", { v0: credit })}`}
        </Typography>
        <Drawer.Title asChild>
          <Typography as="h2" variant="subtitle1" color="strong" className="m-0 mt-1.5 min-w-0">
            {courseName(course)}
          </Typography>
        </Drawer.Title>
        <div className="mt-2.5 flex flex-wrap gap-2" aria-label={text("Course categories")}>
          {labels.map((label) => {
            const { tone } = categoryAppearance[label];
            return (
              <Badge.Root variant={tone} size="medium" shape="tag" key={label}>
                {text(label)}
              </Badge.Root>
            );
          })}
        </div>
      </div>
    </Drawer.Header>
  );
}

const sheetSnapPoints = courseLayout.sheetHeights.map((height) => height / 100);

function CourseDrawerToolbar({
  courseId,
  closeButton,
}: {
  courseId: string;
  closeButton: React.RefObject<HTMLButtonElement | null>;
}) {
  const { text } = useLocale();
  return (
    <div
      data-drawer-no-drag=""
      className="absolute right-4 top-4 z-10 flex items-center gap-3 sm:right-5 sm:top-5"
    >
      <CopyCourseButton key={courseId} value={courseId} label={text("Course ID")} />
      <Drawer.Close asChild>
        <CompactButton ref={closeButton} aria-label={text("Close course details")}>
          <RiCloseLine className="size-5" aria-hidden="true" />
        </CompactButton>
      </Drawer.Close>
    </div>
  );
}

function CourseDrawerContent({
  content,
  closeButton,
  select,
  footer,
}: {
  content: {
    course: CurriculumCourse;
    data: Curriculum;
    relations: readonly PrerequisiteRelation[];
  };
  closeButton: React.RefObject<HTMLButtonElement | null>;
  select: (id: string) => void;
  footer?: ReactNode;
}) {
  const { text, courseName } = useLocale();
  const credit = creditsFor(content.course);
  const labels = courseLabels(content.course);
  return (
    <Drawer.Content
      aria-describedby={undefined}
      aria-label={text("Details for {{v0}}", { v0: courseName(content.course) })}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        closeButton.current?.focus();
      }}
      style={{ "--course-details-width": `${courseLayout.detailsWidth}px` }}
      className="min-[650px]:mt-[var(--app-header-height)] min-[650px]:max-w-[var(--course-details-width)] pt-0 max-[650px]:h-[75dvh]"
    >
      <Drawer.Handle aria-label={text("Course details height")} className="min-[650px]:hidden" />
      <CourseDrawerToolbar courseId={content.course.id} closeButton={closeButton} />
      <CoursePanelHeader course={content.course} credit={credit} labels={labels} />
      <Drawer.Description asChild>
        <Typography as="p" variant="caption" className="sr-only">
          {text("Academic information for")} {courseName(content.course)}.
        </Typography>
      </Drawer.Description>
      <DeferredContent fallback={<Loading />}>
        <CourseDetailsPanel {...content} select={select} footer={footer} />
      </DeferredContent>
    </Drawer.Content>
  );
}

export function CourseDetails({
  course,
  data,
  relations,
  select,
  close,
  modal = true,
  footer,
  onHeightChange,
}: CourseDetailsProps) {
  const { text } = useLocale();
  const closeButton = useRef<HTMLButtonElement>(null);
  const phone = useMediaQuery(courseLayout.phoneQuery, null);
  const selection = course ? { course, data, relations } : null;
  // Retain the content while ui-sdk runs the close animation.
  const [lastSelection, setLastSelection] = useState(selection);
  if (
    selection &&
    (course !== lastSelection?.course ||
      data !== lastSelection.data ||
      relations !== lastSelection.relations)
  ) {
    setLastSelection(selection);
  }
  useEffect(() => {
    const courseId = course?.id;
    if (courseId) {
      void loadCourseDetailsPanel();
      if (noteCourseOpen(courseId)) showStarNudgeToast(text);
      // Following a related course removes the pressed button; without focus, Escape does nothing.
      // So does coming back to the page, which focuses its heading.
      const focused = document.activeElement;
      if (focused === document.body || focused?.matches("h1")) closeButton.current?.focus();
    }
  }, [course?.id, text]);
  const content = selection ?? lastSelection;
  // Wait for client media query detection before mounting the drawer so a mobile deep link
  // does not SSR with `side="left"` and jump to `side="bottom"` during hydration.
  if (phone === null) return null;

  return (
    <Drawer.Root
      modal={phone ? true : modal}
      modalAbove={phone ? sheetSnapPoints[0] : undefined}
      open={course !== null}
      onOpenChange={(open) => !open && close()}
      side={phone ? "bottom" : "left"}
      driver="pointer"
      snapPoints={phone ? sheetSnapPoints : undefined}
      onSnapPointChange={
        onHeightChange
          ? (snapPoint) => {
              if (typeof snapPoint === "number") onHeightChange(snapPoint * 100);
            }
          : undefined
      }
    >
      {content && (
        <CourseDrawerContent
          content={content}
          closeButton={closeButton}
          select={select}
          footer={footer}
        />
      )}
    </Drawer.Root>
  );
}
