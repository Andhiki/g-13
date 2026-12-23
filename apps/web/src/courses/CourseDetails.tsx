import type { Curriculum, CurriculumCourse, PrerequisiteRelation } from "@g13/domain/curricula";
import { Loading } from "../ui/loading";
import { useLocale } from "../useLocale";
import { lazy, useEffect, useSyncExternalStore, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DeferredContent } from "../ui/deferred-content";
import { Drawer } from "../ui/drawer";
import { CompactButton } from "../ui/compact-button";
import { RiCloseLine } from "@remixicon/react";
import { CopyCourseButton } from "./CopyCourseButton";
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

const CourseDetailsPanel = lazy(() =>
  import("./CourseDetailsPanel").then((module) => ({ default: module.CourseDetailsPanel })),
);

const sheetSnapPoints = courseLayout.sheetHeights.map((height) => height / 100);

function subscribeToPhone(onChange: () => void) {
  const query = window.matchMedia(courseLayout.phoneQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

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
      <DeferredContent
        fallback={
          <>
            <Drawer.Title className="sr-only">{text("Loading course details…")}</Drawer.Title>
            <Loading />
          </>
        }
      >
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
  const phone = useSyncExternalStore<boolean | null>(
    subscribeToPhone,
    () => window.matchMedia(courseLayout.phoneQuery).matches,
    () => null,
  );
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
    if (courseId && noteCourseOpen(courseId)) showStarNudgeToast(text);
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
