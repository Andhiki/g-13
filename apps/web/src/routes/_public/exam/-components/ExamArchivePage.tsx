import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { PaperPreview } from "./PaperPreview";
import { formatLongDateTime } from "@/date-format";
import { useMissingCourseNotice } from "@/courses/use-missing-course-notice";
import { useLocale } from "@/useLocale";
import {
  Fragment,
  lazy,
  Suspense,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { RefObject } from "react";
import { CatchBoundary, Link } from "@tanstack/react-router";
import { RiFilePdf2Line, RiFileTextLine, RiFolder3Line, RiArrowRightSLine } from "@remixicon/react";
import { Breadcrumb } from "@/ui/breadcrumb";
import { Badge } from "@/ui/badge";
import { Kbd } from "@/ui/kbd";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { EmptyState } from "@/ui/empty-state";
import { SegmentedControl } from "@/ui/segmented-control";
import { SearchField } from "@/ui/search-field";
import { useUrlQuery } from "@/ui/use-url-query";
import { Typography } from "@/ui/typography";
import { browseArchive, resolveArchive } from "../-shared/archive";
import { folderSearch } from "../-shared/search";
import { archiveUpdatedAt } from "../-shared/metadata";
import { Route } from "@/routes/_public/exam";
import type { ArchiveLocation, ExamCourse, ExamPaper } from "../-shared/contracts";

const SemesterToggle = lazy(() =>
  import("./SemesterExams").then((module) => ({ default: module.SemesterToggle })),
);
const SemesterExams = lazy(() =>
  import("./SemesterExams").then((module) => ({ default: module.SemesterExams })),
);

type ArchiveFolder = ReturnType<typeof browseArchive>;

const keyboardTips: readonly { keys: readonly string[]; label: string }[] = [
  { keys: ["/"], label: "Search courses" },
  { keys: ["j", "arrowdown"], label: "Move down" },
  { keys: ["k", "arrowup"], label: "Move up" },
  { keys: ["enter", "arrowright"], label: "Open folder or file" },
  { keys: ["-", "arrowleft"], label: "Up one folder" },
];

function KeyHint({ shortcut }: { shortcut: string }) {
  return <Kbd.Root>{useShortcutHint(shortcut).text}</Kbd.Root>;
}

function ExamKeyboardTips() {
  const { text } = useLocale("exam");
  return (
    <div className="mt-8 hidden text-text-sub-600 min-[650px]:block">
      <ul className="m-0 list-none space-y-1 p-0">
        {keyboardTips.map((tip) => (
          <li key={tip.label}>
            <span className="flex items-center gap-1.5">
              <KeyHint shortcut={tip.keys[0]} />
              {tip.keys[1] && (
                <>
                  {" / "}
                  <KeyHint shortcut={tip.keys[1]} />
                </>
              )}
              <Typography as="span"> — {text(tip.label)}</Typography>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExamBreadcrumbs({
  breadcrumbs,
  filters,
}: {
  breadcrumbs: ArchiveFolder["breadcrumbs"];
  filters: Parameters<typeof folderSearch>[1];
}) {
  const { text } = useLocale("exam");
  return (
    <Breadcrumb.Root>
      <nav aria-label={text("Folder location")} className="min-w-0">
        {breadcrumbs.map((crumb, index) => (
          <Fragment key={crumb.name}>
            {index > 0 && (
              <Breadcrumb.ArrowIcon>
                <RiArrowRightSLine aria-hidden="true" />
              </Breadcrumb.ArrowIcon>
            )}
            <Breadcrumb.Item
              active={index === breadcrumbs.length - 1}
              className="min-w-0 max-w-full break-words"
            >
              <Link
                aria-label={index === 0 ? text("Exam archive — home directory") : undefined}
                to="/exam"
                search={folderSearch(crumb.location, filters)}
                resetScroll={false}
                aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}
              >
                {index === 0 ? "~" : text(crumb.name)}
              </Link>
            </Breadcrumb.Item>
          </Fragment>
        ))}
      </nav>
    </Breadcrumb.Root>
  );
}

function hasBothExams(course: ExamCourse) {
  const exams = new Set(course.years.flatMap((year) => year.papers.map((paper) => paper.exam)));
  return exams.has("UTS") && exams.has("UAS");
}

const isDesktopSearch = () => window.matchMedia("(min-width: 640px)").matches;

/** The rows of the list, without the link in the roadmap heading. */
const rowLink = "a:not(h2 a)";

function listLinks(list: RefObject<HTMLDivElement | null>) {
  return Array.from(list.current?.querySelectorAll<HTMLAnchorElement>(rowLink) ?? []);
}

function focusLink(list: RefObject<HTMLDivElement | null>, position: "first" | "last" = "first") {
  const target =
    position === "first"
      ? list.current?.querySelector<HTMLAnchorElement>(rowLink)
      : listLinks(list).at(-1);
  target?.focus();
}

function FolderRow({
  entry,
  folderName,
}: {
  entry: ArchiveFolder["entries"][number];
  /** The archive's name for the folder, when `entry` is named after a course instead. */
  folderName?: string;
}) {
  const { text } = useLocale("exam");
  return (
    <Link
      data-folder="true"
      data-location={JSON.stringify(entry.location)}
      data-name-only="true"
      to="/exam"
      search={folderSearch(entry.location)}
      resetScroll={false}
      className="exam-entry-row"
    >
      <span className="flex min-w-0 items-center gap-3">
        <svg
          className="size-5 shrink-0 text-text-sub-600"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <use href="#exam-folder-icon" />
        </svg>
        <Typography as="span" className="min-w-0 break-words">
          {text(entry.name)}
          {folderName && (
            <>
              {" "}
              <Typography as="span" variant="caption" color="muted">
                {text(folderName)}
              </Typography>
            </>
          )}
        </Typography>
      </span>
    </Link>
  );
}

const subscribeNever = () => () => {};

/**
 * Checks the raw text: importing the roadmap's storage or loading pieces here would add scripts
 * for students who never set a semester.
 */
function hasSavedSemester() {
  try {
    return localStorage.getItem("cs-courses:roadmap")?.includes('"semester":') ?? false;
  } catch {
    return false;
  }
}

/** The toggle comes with the list it shows, so a student without a semester loads neither. */
function SavedSemesterToggle(props: { pressed: boolean; onToggle: () => void }) {
  const saved = useSyncExternalStore(subscribeNever, hasSavedSemester, () => false);
  if (!saved) return null;
  return (
    <CatchBoundary getResetKey={() => 0} errorComponent={() => null}>
      <Suspense>
        <SemesterToggle {...props} />
      </Suspense>
    </CatchBoundary>
  );
}

function PaperRow({ paper, course, year }: { paper: ExamPaper; course: string; year: string }) {
  const { text } = useLocale("exam");
  const Icon = paper.mimeType === "application/pdf" ? RiFilePdf2Line : RiFileTextLine;
  return (
    <Link
      data-paper={paper.id}
      from="/exam"
      to="/exam"
      search={({ exam }) => ({ course, exam, year, file: paper.id })}
      resetScroll={false}
      className="exam-entry-row"
    >
      <span className="flex min-w-0 items-center gap-3">
        <Icon className="size-5 shrink-0 text-text-sub-600" aria-hidden="true" />
        <Typography as="span" className="min-w-0 break-words">
          {paper.name}
        </Typography>
      </span>
      <span className="flex justify-center text-text-sub-600">
        {paper.exam ? (
          <Badge.Root variant={paper.exam === "UTS" ? "information" : "warning"} size="small">
            {text(paper.exam)}
          </Badge.Root>
        ) : (
          <Typography as="span" variant="caption">
            —
          </Typography>
        )}
      </span>
    </Link>
  );
}

function PaperListHeader() {
  const { text } = useLocale("exam");
  return (
    <div
      className="grid shrink-0 grid-cols-[minmax(0,1fr)_64px] items-center gap-2 border-b border-stroke-soft-200 px-4 py-2 text-text-sub-600 sm:px-3"
      aria-hidden="true"
    >
      <Typography as="span" variant="caption">
        {text("Name")}
      </Typography>
      <Typography as="span" variant="caption" className="text-center">
        {text("Exam")}
      </Typography>
    </div>
  );
}

const yearId = (year: string) => `exam-year-${year.replaceAll(/\s+/g, "-")}`;

/** Every paper of the course at `course`, newest year first. */
function PapersByYear({ years, course }: { years: ArchiveFolder["years"]; course: string }) {
  const { text } = useLocale("exam");
  return years.map((year) => (
    <section
      key={year.name}
      id={yearId(year.name)}
      aria-labelledby={`${yearId(year.name)}-heading`}
      className="scroll-mt-40 lg:scroll-mt-0"
    >
      <div
        id={`${yearId(year.name)}-heading`}
        className="border-b border-stroke-soft-200 bg-bg-weak-50 px-4 py-2 sm:px-3 lg:sticky lg:top-0 lg:z-10"
      >
        <Typography as="h2" variant="label" className="m-0">
          {text(year.name)}
        </Typography>
      </div>
      {year.papers.map((paper) => (
        <PaperRow key={paper.id} paper={paper} course={course} year={year.name} />
      ))}
    </section>
  ));
}

const examFilters = ["all", "UTS", "UAS"] as const;
type ExamFilter = (typeof examFilters)[number];

function ExamTypeFilter({
  value,
  onChange,
}: {
  value: ExamFilter;
  onChange: (value: ExamFilter) => void;
}) {
  const { text } = useLocale("exam");
  return (
    <SegmentedControl.Root
      value={value}
      onValueChange={(next) => {
        const filter = examFilters.find((item) => item === next);
        if (filter) onChange(filter);
      }}
      aria-label={text("Exam type")}
      className="ml-auto"
    >
      <SegmentedControl.Indicator />
      {examFilters.map((item) => (
        <SegmentedControl.Item key={item} value={item}>
          {item === "all" ? text("All") : text(item)}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
}

function rememberOpenedRow(
  event: React.MouseEvent<HTMLDivElement>,
  list: RefObject<HTMLDivElement | null>,
  openedRow: RefObject<number>,
) {
  if (!(event.target instanceof Element)) return;
  const row = event.target.closest<HTMLAnchorElement>("a[data-location]");
  if (row) openedRow.current = listLinks(list).indexOf(row);
}

function handleArchiveListKeyDown(
  event: React.KeyboardEvent<HTMLDivElement>,
  parentLocation: ArchiveLocation | undefined,
  focusNextFolder: RefObject<boolean>,
  openFolder: (next: ArchiveLocation) => void,
) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (["ArrowLeft", "-", "Backspace", "h"].includes(event.key)) {
    event.preventDefault();
    if (parentLocation) {
      focusNextFolder.current = true;
      openFolder(parentLocation);
    }
    return;
  }
  if (
    (event.key === "ArrowRight" || event.key === "l") &&
    event.target instanceof HTMLAnchorElement
  ) {
    event.preventDefault();
    focusNextFolder.current = event.target.dataset.folder === "true";
    event.target.click();
    return;
  }
  if (event.key === "Enter" && event.target instanceof HTMLAnchorElement) {
    focusNextFolder.current = event.target.dataset.folder === "true";
  }
  if (!["ArrowDown", "ArrowUp", "j", "k"].includes(event.key)) return;
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>(rowLink));
  if (!links.length) return;
  event.preventDefault();
  const focused = document.activeElement;
  const index = focused instanceof HTMLAnchorElement ? links.indexOf(focused) : -1;
  const delta = event.key === "ArrowDown" || event.key === "j" ? 1 : -1;
  const next = index === -1 ? 0 : Math.max(0, Math.min(links.length - 1, index + delta));
  links[next]?.focus();
}

function ExamArchiveList({
  folder,
  location,
  query,
  semesterOnly,
  list,
  focusNextFolder,
  openedRow,
  onOpenFolder,
}: {
  folder: ArchiveFolder;
  location: ArchiveLocation;
  query: string;
  semesterOnly: boolean;
  list: RefObject<HTMLDivElement | null>;
  focusNextFolder: RefObject<boolean>;
  openedRow: RefObject<number>;
  onOpenFolder: (next: ArchiveLocation) => void;
}) {
  const { text } = useLocale("exam");
  const parent = folder.breadcrumbs.at(-2);
  const entries = folder.entries.map((entry) => <FolderRow key={entry.id} entry={entry} />);
  return (
    <div
      ref={list}
      role="group"
      tabIndex={-1}
      aria-label={text("Folder contents")}
      onClick={(event) => rememberOpenedRow(event, list, openedRow)}
      onKeyDown={(event) =>
        handleArchiveListKeyDown(event, parent?.location, focusNextFolder, onOpenFolder)
      }
      className="min-h-0 flex-1 p-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-base lg:overflow-y-auto lg:overscroll-contain"
    >
      <svg aria-hidden="true" className="hidden">
        <symbol id="exam-folder-icon" viewBox="0 0 24 24" fill="currentColor">
          <RiFolder3Line />
        </symbol>
      </svg>
      {parent && (
        <Link
          data-folder="true"
          to="/exam"
          search={folderSearch(parent.location, { q: query.trim() || undefined })}
          resetScroll={false}
          aria-label={text("Up one folder")}
          className="flex w-full items-center gap-3 border-b border-stroke-soft-200 px-4 py-3 text-paragraph-sm sm:px-3 text-text-strong-950 transition-colors duration-200 hover:bg-bg-weak-50 focus-visible:bg-bg-weak-50 focus-visible:outline-none focus-visible:shadow-[inset_2px_0_0_var(--color-primary-base)]"
        >
          <RiFolder3Line className="size-5 shrink-0 text-text-sub-600" aria-hidden="true" />
          <Typography as="span">..</Typography>
        </Link>
      )}
      {semesterOnly && location.length === 0 ? (
        <Suspense fallback={entries}>
          <SemesterExams Row={FolderRow} />
        </Suspense>
      ) : (
        entries
      )}
      {location[0] !== undefined && <PapersByYear years={folder.years} course={location[0]} />}
      {folder.entries.length === 0 && folder.years.length === 0 && (
        <EmptyState.Root align="center" role="status" className="py-16 sm:py-16">
          <EmptyState.Title>
            {location.length === 0 && query.trim()
              ? text("No matching courses.")
              : text("Empty folder")}
          </EmptyState.Title>
        </EmptyState.Root>
      )}
    </div>
  );
}

/** One filter at a time: typing leaves the semester list, and the toggle clears the search. */
function CourseFilters({
  inputRef,
  query,
  setQuery,
  semesterOnly,
  setSemesterOnly,
  focusFirstRow,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  setQuery: (query: string) => void;
  semesterOnly: boolean;
  setSemesterOnly: (semesterOnly: boolean) => void;
  focusFirstRow: () => void;
}) {
  const { text } = useLocale("exam");
  const searchHint = useShortcutHint("/");
  return (
    <div className="flex min-w-0 flex-1 justify-end gap-2">
      <SavedSemesterToggle
        pressed={semesterOnly}
        onToggle={() => {
          setSemesterOnly(!semesterOnly);
          setQuery("");
        }}
      />
      <form
        role="search"
        className="min-w-0 sm:w-72"
        {...webMcpFormProps(
          "search_exam_courses",
          "Filter courses in the Himakom UGM past exam archive (UTS and UAS papers) by course name or alias.",
        )}
        action={() => {}}
      >
        <SearchField
          inputRef={inputRef}
          name="query"
          toolParamDescription="Course name or alias (for example Basis Data or basdat)."
          label={text("Search courses")}
          placeholder={text("Courses")}
          clearLabel={text("Clear search")}
          hint={searchHint.text}
          value={query}
          onValueChange={(next) => {
            setQuery(next);
            if (next) setSemesterOnly(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              focusFirstRow();
            }
          }}
        />
      </form>
    </div>
  );
}

function useArchiveFilters(course: ExamCourse | null) {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  // An opened course keeps the search of the list it came from, for the way back up.
  const [listQuery, setListQuery] = useState(search.q ?? "");
  if (!search.course && listQuery !== (search.q ?? "")) setListQuery(search.q ?? "");
  const [query, setQuery] = useUrlQuery("/exam", listQuery, (q) => {
    // A course clicked right after typing is in the address bar before its papers have loaded.
    if (new URLSearchParams(window.location.search).has("course")) return;
    void navigate({ search: { q }, replace: true, resetScroll: false });
  });
  const exam: ExamFilter = (course && hasBothExams(course) && search.exam) || "all";
  const setExam = (next: ExamFilter) => {
    void navigate({
      search: (previous) => ({ ...previous, exam: next === "all" ? undefined : next }),
      replace: true,
      resetScroll: false,
    });
  };
  useMissingCourseNotice(search.course !== undefined && course === null, () => {
    void navigate({ search: folderSearch([]), replace: true, resetScroll: false });
  });
  const filters = { q: query.trim() || undefined, exam: search.exam };
  return { query, setQuery, exam, setExam, filters };
}

export function ExamArchivePage() {
  const { text, language } = useLocale("exam");
  const { text: commonText } = useLocale();
  const archiveUpdatedLabel = formatLongDateTime(archiveUpdatedAt, language);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const course = Route.useLoaderData();
  const { location, year, paper } = resolveArchive(search, course);
  const { query, setQuery, exam, setExam, filters } = useArchiveFilters(course);
  const [semesterOnly, setSemesterOnly] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const focusSearch = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const focusNextFolder = useRef(false);
  // Two courses of a semester can share a folder; going back up returns to the row that was opened.
  const openedRow = useRef(-1);
  const previousLocation = useRef(location);
  const locationKey = JSON.stringify(location);
  const lastGAt = useRef<number | null>(null);
  const goFirstLink = (event: KeyboardEvent) => {
    lastGAt.current = null;
    if (event.target instanceof Node && list.current?.contains(event.target)) return;
    focusLink(list, "first");
  };
  const goListTop = () => {
    if (lastGAt.current !== null && performance.now() - lastGAt.current < 1000) {
      lastGAt.current = null;
      focusLink(list, "first");
    } else {
      lastGAt.current = performance.now();
    }
  };
  const goListEnd = () => {
    lastGAt.current = null;
    focusLink(list, "last");
  };
  const focusCourseSearch = () => {
    lastGAt.current = null;
    if (searchInput.current) searchInput.current.focus();
    else {
      focusSearch.current = true;
      // Runs from a keyboard shortcut, not during render.
      // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
      void navigate({ search: folderSearch([], filters), resetScroll: false });
    }
  };
  // The registry replaces the old window listener: the preview modal pauses
  // page shortcuts while it is open, and ordinary typing stays typing. The
  // list's own keydown handler keeps moving inside the list and wins by
  // preventing the event before the registry sees it.
  useKeyboardShortcuts({
    j: { run: goFirstLink, description: "Move down" },
    k: { run: goFirstLink, description: "Move up" },
    arrowdown: { run: goFirstLink, description: "Move down" },
    arrowup: { run: goFirstLink, description: "Move up" },
    g: goListTop,
    "shift+g": goListEnd,
    "/": { run: focusCourseSearch, description: "Search courses", when: isDesktopSearch },
    "shift+/": { run: focusCourseSearch, when: isDesktopSearch },
  });
  // Runs after each folder change; it reads the current location without re-running for it.
  const restoreFocus = useEffectEvent(() => {
    const previous = previousLocation.current;
    previousLocation.current = location;
    if (focusSearch.current) {
      focusSearch.current = false;
      searchInput.current?.focus();
    } else if (
      location.length < previous.length &&
      location.every((segment, index) => segment === previous[index])
    ) {
      focusNextFolder.current = false;
      const childLocationKey = JSON.stringify(previous.slice(0, location.length + 1));
      const links = listLinks(list);
      const isChild = (link: HTMLAnchorElement | undefined) =>
        link?.dataset.location === childLocationKey;
      const opened = links[openedRow.current];
      const child = isChild(opened) ? opened : links.find(isChild);
      (child ?? links[0] ?? list.current)?.focus();
    } else if (focusNextFolder.current) {
      focusNextFolder.current = false;
      (list.current?.querySelector<HTMLAnchorElement>(rowLink) ?? list.current)?.focus();
    }
  });
  useLayoutEffect(() => restoreFocus(), [locationKey]);
  // A link to a year, or to a paper in it, opens the course there. Opening a paper from the
  // list also sets the year, but keeps the course, so the list stays where it is.
  const showLinkedYear = useEffectEvent(() => {
    if (year) document.getElementById(yearId(year))?.scrollIntoView();
  });
  useLayoutEffect(() => showLinkedYear(), [course?.id]);
  const folder = browseArchive({
    location,
    query,
    exam: exam === "all" ? null : exam,
    course,
    displayName: (item) => text(item.name),
    locale: language,
  });
  const openFolder = (next: ArchiveLocation) => {
    void navigate({ search: folderSearch(next, filters), resetScroll: false });
  };

  return (
    <main className="flex min-h-[calc(100dvh-var(--app-header-height))] flex-col bg-bg-white-0 text-text-strong-950 lg:grid lg:h-[calc(100dvh-var(--app-header-height))] lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)]">
      <header className="shrink-0 px-4 py-10 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <Typography as="h1" variant="pageTitle" className="m-0">
          {text("Exam archive")}
        </Typography>
        <Typography as="p" variant="paragraph" color="muted" className="mb-0 mt-5 max-w-md">
          {text("Provided by")}{" "}
          <a
            href="https://himakom.ugm.ac.id"
            className="underline underline-offset-4 hover:text-text-strong-950"
          >
            Himakom UGM
          </a>
          {text(". Last updated at")}{" "}
          <time dateTime={archiveUpdatedAt}>
            {archiveUpdatedLabel} {text("WIB")}
          </time>
          .
        </Typography>
        <ExamKeyboardTips />
      </header>
      <section className="flex min-h-0 flex-1 flex-col" aria-label={text("Exam archive browser")}>
        <div className="flex min-h-0 flex-1 flex-col border-t border-stroke-soft-200 lg:overflow-hidden lg:border-l lg:border-t-0">
          <div className="sticky top-[var(--app-header-height)] z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stroke-soft-200 bg-bg-white-0 px-4 py-2 sm:px-3 lg:static">
            <ExamBreadcrumbs breadcrumbs={folder.breadcrumbs} filters={filters} />
            {location.length === 0 && (
              <CourseFilters
                inputRef={searchInput}
                query={query}
                setQuery={setQuery}
                semesterOnly={semesterOnly}
                setSemesterOnly={setSemesterOnly}
                focusFirstRow={() => focusLink(list, "first")}
              />
            )}
            {course && hasBothExams(course) && <ExamTypeFilter value={exam} onChange={setExam} />}
          </div>
          <Typography role="status" className="sr-only">
            {location.length === 0 && query.trim() && folder.entries.length > 0
              ? commonText("courseCount", { count: folder.entries.length })
              : null}
          </Typography>
          {folder.years.length > 0 && <PaperListHeader />}
          <ExamArchiveList
            folder={folder}
            location={location}
            query={query}
            semesterOnly={semesterOnly}
            list={list}
            focusNextFolder={focusNextFolder}
            openedRow={openedRow}
            onOpenFolder={openFolder}
          />
        </div>
      </section>
      <PaperPreview
        paper={paper}
        years={folder.years}
        location={location}
        onShow={(next) => {
          // Replaces the entry, so Back leaves the preview however many papers were read.
          void navigate({
            search: { ...folderSearch(location, filters), year: next.year, file: next.paper.id },
            replace: true,
            resetScroll: false,
          });
        }}
        list={list}
        onClose={() => openFolder(location)}
      />
    </main>
  );
}
