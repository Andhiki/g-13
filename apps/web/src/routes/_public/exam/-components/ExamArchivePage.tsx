import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { PaperPreview } from "./PaperPreview";
import { formatAge, formatLongDateTime } from "@/date-format";
import { useLocale } from "@/useLocale";
import { Fragment, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { RiFilePdf2Line, RiFileTextLine, RiFolder3Line, RiArrowRightSLine } from "@remixicon/react";
import { Breadcrumb } from "@/ui/breadcrumb";
import { Badge } from "@/ui/badge";
import { Kbd } from "@/ui/kbd";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { EmptyState } from "@/ui/empty-state";
import { SearchField } from "@/ui/search-field";
import { Typography } from "@/ui/typography";
import { browseArchive, prepareCourseSearch, resolveArchive } from "../-shared/archive";
import { folderSearch } from "../-shared/search";
import { examCourses } from "../-shared/catalog";
import { archiveUpdatedAt } from "../-shared/metadata";
import { Route } from "@/routes/_public/exam";
import type { ArchiveLocation } from "../-shared/contracts";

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

function ExamBreadcrumbs({ breadcrumbs }: { breadcrumbs: ArchiveFolder["breadcrumbs"] }) {
  const { text } = useLocale("exam");
  return (
    <Breadcrumb.Root asChild>
      <nav aria-label={text("Folder location")} className="min-w-0">
        {breadcrumbs.map((crumb, index) => (
          <Fragment key={crumb.name}>
            {index > 0 && (
              <Breadcrumb.ArrowIcon asChild>
                <RiArrowRightSLine aria-hidden="true" />
              </Breadcrumb.ArrowIcon>
            )}
            <Breadcrumb.Item
              asChild
              active={index === breadcrumbs.length - 1}
              className="min-w-0 max-w-full break-words"
            >
              <Link
                aria-label={index === 0 ? text("Exam archive — home directory") : undefined}
                to="/exam"
                search={folderSearch(crumb.location)}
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

function ExamEntryIcon({ entry }: { entry: ArchiveFolder["entries"][number] }) {
  if (entry.kind === "folder") {
    return (
      <svg
        className="size-5 shrink-0 text-text-sub-600"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <use href="#exam-folder-icon" />
      </svg>
    );
  }
  const Icon = entry.paper.mimeType === "application/pdf" ? RiFilePdf2Line : RiFileTextLine;
  return <Icon className="size-5 shrink-0 text-text-sub-600" aria-hidden="true" />;
}

/** Only files have a creation date, an exam and a type worth a column. */
function hasPapers(folder: ArchiveFolder) {
  return folder.entries.some((entry) => entry.kind === "paper");
}

const isDesktopSearch = () => window.matchMedia("(min-width: 640px)").matches;

function listLinks(list: RefObject<HTMLDivElement | null>) {
  return Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
}

function focusLink(list: RefObject<HTMLDivElement | null>, position: "first" | "last" = "first") {
  const target =
    position === "first"
      ? list.current?.querySelector<HTMLAnchorElement>("a")
      : listLinks(list).at(-1);
  target?.focus();
}

function ExamEntryRow({
  entry,
  location,
  showDetails,
}: {
  entry: ArchiveFolder["entries"][number];
  location: ArchiveLocation;
  showDetails: boolean;
}) {
  const { text, language } = useLocale("exam");
  const createdLabel = entry.createdAt ? formatAge(Date.parse(entry.createdAt), language) : "—";
  return (
    <Link
      data-folder={entry.kind === "folder"}
      data-location={entry.kind === "folder" ? JSON.stringify(entry.location) : undefined}
      to="/exam"
      search={
        entry.kind === "folder"
          ? folderSearch(entry.location)
          : { ...folderSearch(location), file: entry.paper.id }
      }
      resetScroll={false}
      data-name-only={!showDetails}
      className="exam-entry-row"
    >
      <span className="flex min-w-0 items-center gap-3">
        <ExamEntryIcon entry={entry} />
        <span className="flex min-w-0 flex-1 flex-col">
          <Typography as="span" className="min-w-0 break-words">
            {entry.kind === "folder" ? text(entry.name) : entry.name}
          </Typography>
          {entry.createdAt && (
            <Typography as="span" variant="caption" color="muted" className="sm:hidden">
              {text("Created")} {createdLabel}
            </Typography>
          )}
        </span>
      </span>
      {showDetails && (
        <>
          <Typography
            as="span"
            variant="caption"
            color="muted"
            className="hidden text-center sm:block"
          >
            {createdLabel}
          </Typography>
          <span className="flex justify-center text-text-sub-600">
            {entry.kind === "paper" && entry.paper.exam ? (
              <Badge.Root
                variant={entry.paper.exam === "UTS" ? "information" : "warning"}
                size="small"
              >
                {text(entry.paper.exam)}
              </Badge.Root>
            ) : (
              <Typography as="span" variant="caption">
                —
              </Typography>
            )}
          </span>
          <Badge.Root variant="light" size="small" className="w-fit justify-self-center rounded-md">
            {entry.kind === "folder" ? text("Folder") : text("File")}
          </Badge.Root>
        </>
      )}
    </Link>
  );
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
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>("a"));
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
  list,
  focusNextFolder,
  onOpenFolder,
}: {
  folder: ArchiveFolder;
  location: ArchiveLocation;
  query: string;
  list: RefObject<HTMLDivElement | null>;
  focusNextFolder: RefObject<boolean>;
  onOpenFolder: (next: ArchiveLocation) => void;
}) {
  const { text } = useLocale("exam");
  const parent = folder.breadcrumbs.at(-2);
  const showDetails = hasPapers(folder);
  return (
    <div
      ref={list}
      role="group"
      tabIndex={-1}
      aria-label={text("Folder contents")}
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
          search={folderSearch(parent.location)}
          resetScroll={false}
          aria-label={text("Up one folder")}
          className="flex w-full items-center gap-3 border-b border-stroke-soft-200 px-3 py-3 text-paragraph-sm text-text-strong-950 transition-colors duration-200 hover:bg-bg-weak-50 focus-visible:bg-bg-weak-50 focus-visible:outline-none focus-visible:shadow-[inset_2px_0_0_var(--color-primary-base)]"
        >
          <RiFolder3Line className="size-5 shrink-0 text-text-sub-600" aria-hidden="true" />
          <Typography as="span">..</Typography>
        </Link>
      )}
      {folder.entries.map((entry) => (
        <ExamEntryRow key={entry.id} entry={entry} location={location} showDetails={showDetails} />
      ))}
      {folder.entries.length === 0 && (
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

export function ExamArchivePage() {
  const { text, language } = useLocale("exam");
  const archiveUpdatedLabel = formatLongDateTime(archiveUpdatedAt, language);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const course = Route.useLoaderData();
  const { location, paper } = resolveArchive(search, course);
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const focusSearch = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const focusNextFolder = useRef(false);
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
      void navigate({ search: folderSearch([]), resetScroll: false });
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
  const searchHint = useShortcutHint("/");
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
      const child = links.find((link) => link.dataset.location === childLocationKey);
      (child ?? links[0] ?? list.current)?.focus();
    } else if (focusNextFolder.current) {
      focusNextFolder.current = false;
      (list.current?.querySelector<HTMLAnchorElement>("a") ?? list.current)?.focus();
    }
  });
  useLayoutEffect(() => restoreFocus(), [locationKey]);
  const searchIndex =
    course?.id === location[0]
      ? undefined
      : prepareCourseSearch(examCourses, (item) => text(item.name), language);
  const folder = browseArchive({
    location,
    query,
    course,
    searchIndex,
    displayName: (item) => text(item.name),
    locale: language,
  });
  const openFolder = (next: ArchiveLocation) => {
    void navigate({ search: folderSearch(next), resetScroll: false });
  };

  return (
    <main className="flex min-h-[calc(100dvh-var(--app-header-height))] flex-col bg-bg-white-0 text-text-strong-950 lg:grid lg:h-[calc(100dvh-var(--app-header-height))] lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)]">
      <header className="shrink-0 px-5 py-10 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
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
          <div className="sticky top-[var(--app-header-height)] z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stroke-soft-200 bg-bg-white-0 px-3 py-2 lg:static">
            <ExamBreadcrumbs breadcrumbs={folder.breadcrumbs} />
            {location.length === 0 && (
              <form
                role="search"
                className="ml-auto sm:w-72"
                {...webMcpFormProps(
                  "search_exam_courses",
                  "Filter courses in the Himakom UGM past exam archive (UTS and UAS papers) by course name or alias.",
                )}
                action={() => {}}
              >
                <SearchField
                  inputRef={searchInput}
                  name="query"
                  toolParamDescription="Course name or alias (for example Basis Data or basdat)."
                  label={text("Search courses")}
                  placeholder={text("Courses")}
                  clearLabel={text("Clear search")}
                  hint={searchHint.text}
                  value={query}
                  onValueChange={setQuery}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      focusLink(list, "first");
                    }
                  }}
                />
              </form>
            )}
          </div>
          {hasPapers(folder) && (
            <div
              className="grid shrink-0 grid-cols-[minmax(0,1fr)_64px_72px] items-center gap-2 border-b border-stroke-soft-200 px-3 py-2 text-text-sub-600 sm:grid-cols-[minmax(0,1fr)_140px_76px_84px] sm:gap-4"
              aria-hidden="true"
            >
              <Typography as="span" variant="caption" className="flex items-center">
                {text("Name")}
              </Typography>
              <Typography as="span" variant="caption" className="hidden text-center sm:block">
                {text("Created")}
              </Typography>
              <Typography as="span" variant="caption" className="text-center">
                {text("Exam")}
              </Typography>
              <Typography as="span" variant="caption" className="text-center">
                {text("Type")}
              </Typography>
            </div>
          )}
          <ExamArchiveList
            folder={folder}
            location={location}
            query={query}
            list={list}
            focusNextFolder={focusNextFolder}
            onOpenFolder={openFolder}
          />
        </div>
      </section>
      <PaperPreview
        paper={paper}
        location={location}
        list={list}
        onClose={() => openFolder(location)}
      />
    </main>
  );
}
