import type { Curriculum, CurriculumCourse } from "@g13/domain/curricula";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useRef, useState } from "react";
import { useEarlyClick } from "@/ui/early-click";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { Button } from "@/ui/button";
import { CommandMenu } from "@/ui/command-menu";
import { Kbd } from "@/ui/kbd";
import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { searchCourses, semesterLabel } from "@/courses/course-utils";

/** Enough for every course named after a common word such as "data"; the list scrolls. */
const MAX_RESULTS = 20;

const footerHints = [
  { key: "↓", label: "Down", ariaLabel: "Down arrow" },
  { key: "↑", label: "Up", ariaLabel: "Up arrow" },
  { key: "Enter", label: "Open course", ariaLabel: undefined },
] as const;

export function CourseSearch({
  data,
  onSelect,
}: {
  data: Curriculum;
  onSelect: (course: CurriculumCourse) => void;
}) {
  const { text, courseName } = useLocale();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEarlyClick(triggerRef);
  const changeOpen = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (!nextOpen) setQuery("");
  };
  useKeyboardShortcuts({
    "/": { run: () => setIsOpen(true), description: "Search courses" },
  });
  const searchHint = useShortcutHint("/");
  const results = searchCourses(data.all, query).slice(0, MAX_RESULTS);

  return (
    <div className="relative flex min-w-0 flex-col gap-[5px]">
      <Button.Root
        ref={triggerRef}
        variant="neutral"
        mode="stroke"
        size="medium"
        aria-label={text("Search courses")}
        aria-haspopup="dialog"
        aria-keyshortcuts={searchHint.ariaKeyshortcuts}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        <span className="min-w-0 flex-1 truncate text-left">{text("Search courses")}</span>
        <Kbd.Root aria-hidden="true">{searchHint.text}</Kbd.Root>
      </Button.Root>
      <CommandMenu.Dialog
        open={isOpen}
        onOpenChange={changeOpen}
        className="max-[650px]:my-0 max-[650px]:h-dvh max-[650px]:max-h-none max-[650px]:w-full max-[650px]:max-w-none max-[650px]:rounded-none"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        filter={false}
        query={query}
        onQueryChange={setQuery}
      >
        <CommandMenu.DialogTitle className="sr-only">
          {text("Search courses")}
        </CommandMenu.DialogTitle>
        <CommandMenu.DialogDescription className="sr-only">
          {text("Search by name, code, or prerequisite.")}
        </CommandMenu.DialogDescription>
        <div className="flex items-center gap-3 px-5 py-4">
          <form
            role="search"
            className="min-w-0 flex-1"
            {...webMcpFormProps(
              "search_curriculum_courses",
              "Filter UGM Computer Science courses in the active curriculum edition by title, code, specialization group, or prerequisite.",
            )}
            action={() => {}}
          >
            <CommandMenu.Input
              autoFocus
              name="query"
              toolparamdescription="Course title, English title, course code, specialization group, or prerequisite keyword."
              aria-label={text("Search courses")}
              placeholder={text("Name, code, prerequisite…")}
            />
          </form>
          <div className="shrink-0 min-[650px]:hidden">
            <Button.Root
              variant="neutral"
              mode="ghost"
              size="small"
              onClick={() => changeOpen(false)}
              aria-label={text("Close search")}
            >
              {text("Cancel")}
            </Button.Root>
          </div>
        </div>
        <CommandMenu.List className="max-[650px]:max-h-none">
          {results.length ? (
            <CommandMenu.Group>
              {results.map((course) => (
                <CommandMenu.Item
                  key={course.id}
                  value={course.id}
                  onSelect={() => {
                    changeOpen(false);
                    onSelect(course);
                  }}
                >
                  <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5">
                    <span>{courseName(course)}</span>
                    {course.code && (
                      <Typography
                        as="span"
                        variant="labelSmall"
                        color="muted"
                        className="whitespace-nowrap"
                      >
                        {course.code}
                      </Typography>
                    )}
                    <Typography
                      as="small"
                      variant="labelSmall"
                      color="muted"
                      className="col-start-1"
                    >
                      {semesterLabel(course, text)}
                    </Typography>
                  </span>
                </CommandMenu.Item>
              ))}
            </CommandMenu.Group>
          ) : query.trim() ? (
            <div className="px-5 py-4 text-text-sub-600" role="status">
              <Typography>{text("No matching courses.")}</Typography>
            </div>
          ) : null}
        </CommandMenu.List>
        <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 bg-bg-white-0 px-5 py-3 text-text-sub-600 min-[650px]:flex">
          {footerHints.map((hint) => (
            <span key={hint.key} className="flex items-center gap-1.5">
              <Kbd.Root aria-label={hint.ariaLabel ? text(hint.ariaLabel) : undefined}>
                {hint.key}
              </Kbd.Root>
              <Typography as="span" variant="caption">
                {text(hint.label)}
              </Typography>
            </span>
          ))}
        </div>
      </CommandMenu.Dialog>
    </div>
  );
}
