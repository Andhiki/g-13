import type { CurriculumCourse } from "@g13/domain/curricula";
import { useLocale } from "@/useLocale";
import { prefersReducedMotion } from "@/ui/media-query";
import { Typography } from "@/ui/typography";
import { useEffect } from "react";
import { groupCoursesForList } from "../shared/list-groups";
import { CourseTable } from "./CourseTable";

export function CourseList({
  navigation,
  onVisibleSemesters,
  courses,
  selectedId,
  select,
}: {
  navigation: { semester: number } | null;
  onVisibleSemesters: (semesters: number[]) => void;
  courses: readonly CurriculumCourse[];
  selectedId: string | null;
  select: (id: string) => void;
}) {
  const { text, language } = useLocale();
  const sections = groupCoursesForList(courses, language);

  useEffect(() => {
    const elements = [...document.querySelectorAll<HTMLElement>("[data-semester]")];
    if (elements.length === 0) onVisibleSemesters([]);
    let observer: IntersectionObserver;
    const observe = () => {
      observer?.disconnect();
      const visible = new Set<HTMLElement>();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!(entry.target instanceof HTMLElement)) continue;
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
          }
          onVisibleSemesters(
            elements.flatMap((element) =>
              visible.has(element) ? [Number(element.dataset.semester)] : [],
            ),
          );
        },
        { rootMargin: `-${window.innerHeight * 0.25}px 0px -${window.innerHeight * 0.25}px 0px` },
      );
      for (const element of elements) observer.observe(element);
    };
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [sections, onVisibleSemesters]);

  useEffect(() => {
    if (!navigation) return;
    const section = document.getElementById(`semester-${navigation.semester}`);
    if (!section) return;
    const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
    const top = headerHeight + (window.matchMedia("(width < 1100px)").matches ? 144 : 128);
    const target = Math.max(
      0,
      Math.min(
        window.scrollY + section.getBoundingClientRect().top - top,
        document.documentElement.scrollHeight - window.innerHeight,
      ),
    );
    window.scrollTo({
      top: target,
      left: 0,
      behavior: prefersReducedMotion() ? "instant" : "smooth",
    });
    const stop = () => window.scrollTo({ top: window.scrollY, behavior: "instant" });
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [navigation]);

  if (!sections.length) {
    return (
      <div className="p-4">
        <Typography as="p" variant="paragraph" color="muted" role="status">
          {text("No courses match these filters.")}
        </Typography>
      </div>
    );
  }

  return (
    <div
      className="space-y-10 [&>section+section]:border-t [&>section+section]:border-stroke-soft-200 [&>section+section]:pt-6"
      aria-label={text("Course list")}
    >
      {sections.map((section) => (
        <CourseTable key={section.id} section={section} selectedId={selectedId} select={select} />
      ))}
    </div>
  );
}
