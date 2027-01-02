import { useEffect, useId, useRef, useState } from "react";
import { RiCheckLine } from "@remixicon/react";
import { Combobox } from "@/ui/combobox";
import { Typography } from "@/ui/typography";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocale } from "@/useLocale";
import { titlesByShortName } from "@/courses/short-names";
import { courseDisplayName } from "@/server/reviews/course-search";
import type { ReviewCourseOption } from "@/server/reviews/course-search";
import { coursePickerQueryOptions } from "../-client/queries";

const searchDebounceMs = 250;

/** The course search's rule on the client: part of the code or a name, or a short name. */
function matchesCourseQuery(course: ReviewCourseOption, query: string) {
  const searchTerm = query.trim().toLowerCase();
  return (
    [course.code, course.nameId, course.nameEn].some((field) =>
      field.toLowerCase().includes(searchTerm),
    ) || titlesByShortName(query).includes(course.nameId.toLocaleLowerCase("id"))
  );
}

function CourseOptionItem({
  course,
  language,
}: {
  course: ReviewCourseOption;
  language: "id" | "en";
}) {
  return (
    <Combobox.Item value={course} label={courseDisplayName(course, language)}>
      {(state) => (
        <>
          <span className="min-w-0 flex-1">
            <Typography as="span" variant="paragraph" className="block">
              {courseDisplayName(course, language)}
            </Typography>
            <Typography as="span" variant="code" color="muted">
              {course.code}
            </Typography>
          </span>
          {state.selected && (
            <RiCheckLine aria-hidden="true" className="size-4 shrink-0 text-primary-base" />
          )}
        </>
      )}
    </Combobox.Item>
  );
}

export function ReviewCourseField({
  taughtCourses,
  value: selected,
  onChange,
  error,
}: {
  taughtCourses: readonly ReviewCourseOption[];
  value: ReviewCourseOption | null;
  onChange: (course: ReviewCourseOption | null) => void;
  error?: string;
}) {
  const { text, language } = useLocale("lecturers");
  const id = useId();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const coursePickerQuery = useInfiniteQuery(coursePickerQueryOptions(debouncedQuery, language));
  const taught = taughtCourses.filter((course) => matchesCourseQuery(course, debouncedQuery));
  const taughtIds = new Set(taughtCourses.map((course) => course.id));
  const rows = (coursePickerQuery.data?.pages.flatMap((page) => page.rows) ?? []).filter(
    (row) => !taughtIds.has(row.id),
  );
  const displayQuery = isOpen
    ? query
    : selected
      ? `${selected.code} · ${courseDisplayName(selected, language)}`
      : "";

  useEffect(() => {
    if (query === debouncedQuery) return;
    const timer = setTimeout(() => setDebouncedQuery(query), searchDebounceMs);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  const { data: pickerPages, hasNextPage, isFetchingNextPage, fetchNextPage } = coursePickerQuery;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !isOpen || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
        void fetchNextPage();
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isOpen, pickerPages, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const rowItems = rows.map((course) => (
    <CourseOptionItem key={course.id} course={course} language={language} />
  ));

  return (
    <div className="grid min-w-0 gap-2 sm:grid-cols-[240px_minmax(0,1fr)] sm:gap-6">
      <div>
        <Typography as="label" variant="label" htmlFor={id}>
          {text("Course")}
        </Typography>
      </div>
      <div className="relative min-w-0">
        <Combobox.Root
          value={selected}
          itemToValue={(course) => course.id}
          itemToLabel={(course) => courseDisplayName(course, language)}
          onValueChange={(next) => onChange(next ?? null)}
          query={displayQuery}
          onQueryChange={(next, details) => {
            if (details.reason === "input-change") {
              setQuery(next);
              onChange(null);
              setIsOpen(true);
            }
          }}
          open={isOpen}
          onOpenChange={(nextOpen) => {
            setIsOpen(nextOpen);
            if (!nextOpen) {
              setQuery("");
              setDebouncedQuery("");
            }
          }}
          filter={false}
          autoHighlight
          loop={false}
        >
          <Combobox.Input
            size="sm"
            id={id}
            aria-label={text("Course")}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            placeholder={text("Course code or name")}
            onFocus={() => setIsOpen(true)}
          />
          <Combobox.Content>
            {!taught.length && !rows.length && !coursePickerQuery.isPending && (
              <Combobox.Empty>{text("No courses match this search.")}</Combobox.Empty>
            )}
            <Combobox.List aria-label={text("Courses")}>
              {taught.length > 0 && (
                <Combobox.Group>
                  <Combobox.GroupLabel>{text("Taught by this lecturer")}</Combobox.GroupLabel>
                  {taught.map((course) => (
                    <CourseOptionItem key={course.id} course={course} language={language} />
                  ))}
                </Combobox.Group>
              )}
              {taught.length > 0 && rows.length > 0 ? (
                <Combobox.Group className="mt-1 border-t border-stroke-soft-200">
                  <Combobox.GroupLabel>{text("All courses")}</Combobox.GroupLabel>
                  {rowItems}
                </Combobox.Group>
              ) : (
                rowItems
              )}
            </Combobox.List>
            {coursePickerQuery.hasNextPage && <div ref={sentinelRef} aria-hidden="true" />}
          </Combobox.Content>
        </Combobox.Root>
        {error && (
          <Typography
            as="p"
            variant="caption"
            color="danger"
            id={`${id}-error`}
            className="mb-0 mt-1.5"
          >
            {error}
          </Typography>
        )}
      </div>
    </div>
  );
}
