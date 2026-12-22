import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ui-sdk/react/combobox";
import { useEffect, useId, useRef, useState } from "react";
import { RiCheckLine, RiSearchLine } from "@remixicon/react";
import { Typography } from "@/ui/typography";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocale } from "@/useLocale";
import { courseDisplayName } from "@/server/reviews/course-search";
import type { ReviewCourseOption } from "@/server/reviews/course-search";
import { coursePickerQueryOptions } from "../-client/queries";

const searchDebounceMs = 250;

/** The course search's rule on the client: a case-insensitive substring of the code or a name. */
function matchesCourseQuery(course: ReviewCourseOption, query: string) {
  const needle = query.trim().toLowerCase();
  return [course.code, course.nameId, course.nameEn].some((field) =>
    field.toLowerCase().includes(needle),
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
    <ComboboxItem
      value={course}
      label={courseDisplayName(course, language)}
      className="flex min-h-9 cursor-[var(--interactive-cursor)] items-center gap-3 rounded-md bg-bg-white-0 px-2 py-1.5 text-paragraph-sm text-text-strong-950 transition duration-200 ease-out data-highlighted:bg-bg-weak-50"
    >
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
    </ComboboxItem>
  );
}

function CourseDropdownContent({
  field,
  taught,
  rows,
  isPending,
  hasNextPage,
  sentinelRef,
}: {
  field: HTMLDivElement | null;
  taught: ReviewCourseOption[];
  rows: ReviewCourseOption[];
  isPending: boolean;
  hasNextPage: boolean;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { text, language } = useLocale("lecturers");
  const groupLabel = "px-2 pb-1 pt-2 text-label-xs text-text-sub-600";
  return (
    <ComboboxContent
      anchor={field}
      side="bottom"
      align="start"
      sideOffset={4}
      className="max-h-64 w-[var(--anchor-width)] overflow-y-auto rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md"
    >
      {!taught.length && !rows.length && !isPending && (
        <ComboboxEmpty className="p-3 text-paragraph-sm text-text-sub-600">
          {text("No courses match this search.")}
        </ComboboxEmpty>
      )}
      <ComboboxList aria-label={text("Courses")}>
        {taught.length > 0 && (
          <ComboboxGroup>
            <ComboboxGroupLabel className={groupLabel}>
              {text("Taught by this lecturer")}
            </ComboboxGroupLabel>
            {taught.map((course) => (
              <CourseOptionItem key={course.id} course={course} language={language} />
            ))}
          </ComboboxGroup>
        )}
        {taught.length > 0 && rows.length > 0 ? (
          <ComboboxGroup className="mt-1 border-t border-stroke-soft-200">
            <ComboboxGroupLabel className={groupLabel}>{text("All courses")}</ComboboxGroupLabel>
            {rows.map((course) => (
              <CourseOptionItem key={course.id} course={course} language={language} />
            ))}
          </ComboboxGroup>
        ) : (
          rows.map((course) => (
            <CourseOptionItem key={course.id} course={course} language={language} />
          ))
        )}
      </ComboboxList>
      {hasNextPage && <div ref={sentinelRef} aria-hidden="true" />}
    </ComboboxContent>
  );
}

function CourseComboboxControl({
  id,
  selected,
  displayQuery,
  open,
  error,
  field,
  taught,
  rows,
  isPending,
  hasNextPage,
  sentinelRef,
  setField,
  setOpen,
  setQuery,
  setDebouncedQuery,
  setPicked,
  onChange,
}: {
  id: string;
  selected: ReviewCourseOption | null;
  displayQuery: string;
  open: boolean;
  error?: string;
  field: HTMLDivElement | null;
  taught: ReviewCourseOption[];
  rows: ReviewCourseOption[];
  isPending: boolean;
  hasNextPage: boolean;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  setField: (el: HTMLDivElement | null) => void;
  setOpen: (open: boolean) => void;
  setQuery: (query: string) => void;
  setDebouncedQuery: (query: string) => void;
  setPicked: (course: ReviewCourseOption | null) => void;
  onChange: (value: string) => void;
}) {
  const { text, language } = useLocale("lecturers");
  return (
    <Combobox
      value={selected}
      itemToValue={(course) => course.id}
      itemToLabel={(course) => courseDisplayName(course, language)}
      onValueChange={(next) => {
        onChange(next ? next.id : "");
        if (next) setPicked(next);
      }}
      query={displayQuery}
      onQueryChange={(next, details) => {
        if (details.reason === "input-change") {
          setQuery(next);
          onChange("");
          setOpen(true);
        }
      }}
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setQuery("");
          setDebouncedQuery("");
        }
      }}
      filter={false}
      autoHighlight
      loop={false}
    >
      <div
        ref={setField}
        className="flex h-9 items-center gap-2 rounded-10 border border-stroke-soft-200 px-3 transition-colors focus-within:border-stroke-strong-950"
      >
        <RiSearchLine aria-hidden="true" className="size-5 shrink-0 text-text-sub-600" />
        <ComboboxInput
          id={id}
          aria-label={text("Course")}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-full w-full min-w-0 bg-transparent text-form-control text-text-strong-950 outline-none transition duration-200 ease-out placeholder:text-text-soft-400"
          placeholder={text("Course code or name")}
          onFocus={() => setOpen(true)}
        />
      </div>
      <CourseDropdownContent
        field={field}
        taught={taught}
        rows={rows}
        isPending={isPending}
        hasNextPage={hasNextPage}
        sentinelRef={sentinelRef}
      />
    </Combobox>
  );
}

export function ReviewCourseField({
  initialCourse,
  taughtCourses,
  value,
  onChange,
  error,
}: {
  initialCourse?: ReviewCourseOption;
  taughtCourses: readonly ReviewCourseOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const { text, language } = useLocale("lecturers");
  const id = useId();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<ReviewCourseOption | null>(initialCourse ?? null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const picker = useInfiniteQuery(coursePickerQueryOptions(debouncedQuery, language));
  const taught = taughtCourses.filter((course) => matchesCourseQuery(course, debouncedQuery));
  const taughtIds = new Set(taughtCourses.map((course) => course.id));
  const rows = (picker.data?.pages.flatMap((page) => page.rows) ?? []).filter(
    (row) => !taughtIds.has(row.id),
  );
  const selected =
    [...taughtCourses, ...rows].find((row) => row.id === value) ??
    (picked?.id === value ? picked : null);
  const displayQuery = open
    ? query
    : selected
      ? `${selected.code} · ${courseDisplayName(selected, language)}`
      : "";

  useEffect(() => {
    if (query === debouncedQuery) return;
    const timer = setTimeout(() => setDebouncedQuery(query), searchDebounceMs);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  const { data: pickerPages, hasNextPage, isFetchingNextPage, fetchNextPage } = picker;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !open || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
        void fetchNextPage();
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, pickerPages, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="grid min-w-0 gap-2 sm:grid-cols-[240px_minmax(0,1fr)] sm:gap-6">
      <div>
        <Typography as="label" variant="label" htmlFor={id}>
          {text("Course")}
        </Typography>
      </div>
      <div className="relative min-w-0">
        <CourseComboboxControl
          id={id}
          selected={selected}
          displayQuery={displayQuery}
          open={open}
          error={error}
          field={field}
          taught={taught}
          rows={rows}
          isPending={picker.isPending}
          hasNextPage={Boolean(picker.hasNextPage)}
          sentinelRef={sentinelRef}
          setField={setField}
          setOpen={setOpen}
          setQuery={setQuery}
          setDebouncedQuery={setDebouncedQuery}
          setPicked={setPicked}
          onChange={onChange}
        />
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
