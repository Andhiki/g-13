import { useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  RiBookOpenLine,
  RiExternalLinkLine,
  RiFileTextLine,
  RiLinksLine,
  RiPuzzle2Line,
  RiQuestionLine,
  RiSearchLine,
  RiUser3Line,
} from "@remixicon/react";
import { loadMessages } from "@g13/i18n/messages";
import type { Messages } from "@g13/i18n/messages";
import { formatLecturerRatingSummary, semesterLabel } from "@/courses/course-utils";
import { curriculumCatalogQuery, expandCatalog, syllabusTopicsQuery } from "@/curriculum/queries";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { CommandMenu } from "@/ui/command-menu";
import { EmptyState } from "@/ui/empty-state";
import { Kbd } from "@/ui/kbd";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { lecturerDirectoryQueryOptions } from "../lecturers/-client/queries";
import { learningResourcesQueryOptions } from "../resources/-client/queries";
import { buildSearchResult } from "./search-index";
import type {
  ExamSearchMatcher,
  SearchGroupId,
  SearchHit,
  SearchSourceId,
  SourceState,
} from "./search-index";

const GROUP_LABEL_KEY: Record<SearchGroupId, string> = {
  courses: "Courses",
  lecturers: "Lecturers",
  exams: "Exam archive",
  resources: "Learning resources",
  faq: "FAQ",
};

const SOURCE_LABEL_KEY: Record<SearchSourceId, string> = {
  ...GROUP_LABEL_KEY,
  topics: "Course topics",
};

const QUICK_LINKS = [
  {
    id: "courses",
    to: "/" as const,
    labelKey: "Courses",
    descriptionKey: "Browse all courses",
    Icon: RiBookOpenLine,
  },
  {
    id: "lecturers",
    to: "/lecturers" as const,
    labelKey: "Lecturers",
    descriptionKey: "Browse lecturer reviews",
    Icon: RiUser3Line,
  },
  {
    id: "exams",
    to: "/exam" as const,
    labelKey: "Exam archive",
    descriptionKey: "Browse past exam papers",
    Icon: RiFileTextLine,
  },
  {
    id: "resources",
    to: "/resources" as const,
    labelKey: "Learning resources",
    descriptionKey: "Browse curated study links",
    Icon: RiLinksLine,
  },
  {
    id: "faq",
    to: "/faq" as const,
    labelKey: "FAQ",
    descriptionKey: "Browse academic questions",
    Icon: RiQuestionLine,
  },
  {
    id: "tebak",
    to: "/tebak" as const,
    labelKey: "Guess the Course",
    descriptionKey: "One mystery course a day",
    Icon: RiPuzzle2Line,
  },
] as const;

const FOOTER_HINTS = [
  { key: "↓", label: "Down", ariaLabel: "Down arrow" },
  { key: "↑", label: "Up", ariaLabel: "Up arrow" },
  { key: "Enter", label: "Open", ariaLabel: undefined },
  { key: "Esc", label: "Close", ariaLabel: undefined },
] as const;

const emptyMessages: Messages = {};

function examCatalogQueryOptions() {
  return queryOptions({
    queryKey: ["global-search", "exam-catalog"],
    queryFn: async () => {
      const [{ examCourseSummaries }, archive, idMessages, enMessages] = await Promise.all([
        import("@/exam/catalog"),
        import("../exam/-shared/archive"),
        loadMessages("id", "exam").catch(() => emptyMessages),
        loadMessages("en", "exam").catch(() => emptyMessages),
      ]);
      return {
        examCourses: examCourseSummaries,
        idMessages,
        enMessages,
        prepareCourseSearch: archive.prepareCourseSearch,
        browseArchive: archive.browseArchive,
      };
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

function faqQueryOptions() {
  return queryOptions({
    queryKey: ["global-search", "faq"],
    queryFn: async () => {
      const [{ questions, questionSlug }, id, en] = await Promise.all([
        import("../faq/-shared/questions"),
        loadMessages("id", "faq"),
        loadMessages("en", "faq"),
      ]);
      return questions.map(({ question, answer }) => ({
        slug: questionSlug(question),
        questionId: id[question] ?? question,
        questionEn: en[question] ?? question,
        answerId: id[answer] ?? answer,
        answerEn: en[answer] ?? answer,
      }));
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

function querySourceState<T>(query: {
  isError: boolean;
  isSuccess: boolean;
  data: T | undefined;
}): SourceState<T> {
  if (query.isError) return { status: "error" };
  if (query.isSuccess && query.data !== undefined) return { status: "ready", data: query.data };
  return { status: "loading" };
}

function HitIcon({ kind }: { kind: SearchHit["kind"] }) {
  switch (kind) {
    case "course":
      return <RiBookOpenLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />;
    case "lecturer":
      return <RiUser3Line aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />;
    case "exam":
      return <RiFileTextLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />;
    case "resource":
      return <RiLinksLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />;
    case "question":
      return <RiQuestionLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />;
  }
}

function SearchResultItem({
  hit,
  onSelect,
}: {
  hit: SearchHit;
  onSelect: (hit: SearchHit) => void;
}) {
  const { text, language, courseName } = useLocale();

  if (hit.kind === "course") {
    const subtitle =
      hit.topic ?? [hit.course.code, semesterLabel(hit.course, text)].filter(Boolean).join(" · ");
    return (
      <CommandMenu.Item value={hit.key} onSelect={() => onSelect(hit)}>
        <HitIcon kind="course" />
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5">
          <span className="truncate">{courseName(hit.course)}</span>
          <Badge.Root variant="light" size="small" className="shrink-0">
            <span className="sr-only">
              {text("Curriculum {{edition}}", { edition: hit.editionId })}{" "}
            </span>
            {hit.editionId}
          </Badge.Root>
          <Typography as="span" variant="labelSmall" color="muted" className="col-start-1 truncate">
            {subtitle}
          </Typography>
        </span>
      </CommandMenu.Item>
    );
  }

  if (hit.kind === "lecturer") {
    const { reviewCountLabel } = formatLecturerRatingSummary(hit, text, {
      emptyLabel: "No reviews yet",
    });
    const subtitle =
      hit.overallAverage !== null && hit.reviewCount > 0
        ? `${hit.overallAverage.toFixed(1)}/5 · ${reviewCountLabel}`
        : reviewCountLabel;
    return (
      <CommandMenu.Item value={hit.key} onSelect={() => onSelect(hit)}>
        <HitIcon kind="lecturer" />
        <span className="grid min-w-0 flex-1 gap-y-0.5">
          <span className="truncate">{hit.name}</span>
          <Typography as="span" variant="labelSmall" color="muted" className="truncate">
            {subtitle}
          </Typography>
        </span>
      </CommandMenu.Item>
    );
  }

  if (hit.kind === "exam") {
    return (
      <CommandMenu.Item value={hit.key} onSelect={() => onSelect(hit)}>
        <HitIcon kind="exam" />
        <span className="min-w-0 flex-1 truncate">{hit.name}</span>
      </CommandMenu.Item>
    );
  }

  if (hit.kind === "question") {
    return (
      <CommandMenu.Item value={hit.key} onSelect={() => onSelect(hit)}>
        <HitIcon kind="question" />
        <span className="grid min-w-0 flex-1 gap-y-0.5">
          <span className="truncate">{language === "en" ? hit.questionEn : hit.questionId}</span>
          <Typography as="span" variant="labelSmall" color="muted" className="truncate">
            {language === "en" ? hit.answerEn : hit.answerId}
          </Typography>
        </span>
      </CommandMenu.Item>
    );
  }

  const title = language === "en" ? hit.titleEn : hit.titleId;
  const description = language === "en" ? hit.descriptionEn : hit.descriptionId;
  return (
    <CommandMenu.Item value={hit.key} onSelect={() => onSelect(hit)}>
      <HitIcon kind="resource" />
      <span className="grid min-w-0 flex-1 gap-y-0.5">
        <span className="truncate">
          {title}
          <span className="sr-only"> {text("(opens in a new tab)")}</span>
        </span>
        {description && (
          <Typography as="span" variant="labelSmall" color="muted" className="truncate">
            {description}
          </Typography>
        )}
      </span>
      <RiExternalLinkLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />
    </CommandMenu.Item>
  );
}

function QuickLinksGroup({
  onSelect,
}: {
  onSelect: (to: (typeof QUICK_LINKS)[number]["to"]) => void;
}) {
  const { text } = useLocale();
  return (
    <CommandMenu.Group>
      <CommandMenu.GroupLabel>{text("Quick links")}</CommandMenu.GroupLabel>
      {QUICK_LINKS.map(({ id, to, labelKey, descriptionKey, Icon }) => (
        <CommandMenu.Item key={id} value={`quick:${id}`} onSelect={() => onSelect(to)}>
          <Icon aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />
          <span className="grid min-w-0 flex-1 gap-y-0.5">
            <span className="truncate">{text(labelKey)}</span>
            <Typography as="span" variant="labelSmall" color="muted" className="truncate">
              {text(descriptionKey)}
            </Typography>
          </span>
        </CommandMenu.Item>
      ))}
    </CommandMenu.Group>
  );
}

function SearchSkeletonGroup() {
  const { text } = useLocale();
  return (
    <div className="space-y-3 px-5 py-4" role="status">
      <span className="sr-only">{text("Searching…")}</span>
      <Skeleton className="h-3 w-20" />
      <div className="space-y-2.5">
        <Skeleton className="h-9 w-full rounded-10" />
        <Skeleton className="h-9 w-5/6 rounded-10" />
      </div>
    </div>
  );
}

function FailedSourcesNotice({
  failedSources,
  onRetry,
}: {
  failedSources: SearchSourceId[];
  onRetry: () => void;
}) {
  const { text } = useLocale();
  const names = failedSources.map((id) => text(SOURCE_LABEL_KEY[id])).join(", ");
  return (
    <div
      className="flex items-center justify-between gap-3 px-5 py-3 text-text-sub-600"
      role="status"
    >
      <Typography as="span" variant="caption" color="muted" className="min-w-0">
        {text("Could not load: {{sources}}.", { sources: names })}
      </Typography>
      <Button.Root variant="neutral" mode="stroke" size="xxsmall" onClick={onRetry}>
        {text("Retry")}
      </Button.Root>
    </div>
  );
}

function PaletteFooter() {
  const { text } = useLocale();
  return (
    <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 bg-bg-white-0 px-5 py-3 text-text-sub-600 min-[650px]:flex">
      {FOOTER_HINTS.map((hint) => (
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
  );
}

function useGlobalSearchData(open: boolean, query: string, language: "id" | "en") {
  const coursesQuery = useQuery({
    ...curriculumCatalogQuery(),
    enabled: open,
    select: expandCatalog,
    retry: false,
  });
  const topicsQuery = useQuery({ ...syllabusTopicsQuery(), enabled: open, retry: false });
  const lecturersQuery = useQuery({
    ...lecturerDirectoryQueryOptions(),
    enabled: open,
    retry: false,
  });
  const resourcesQuery = useQuery({
    ...learningResourcesQueryOptions(),
    enabled: open,
    retry: false,
  });
  const examsQuery = useQuery({
    ...examCatalogQueryOptions(),
    enabled: open,
    retry: false,
  });

  const faqQuery = useQuery({ ...faqQueryOptions(), enabled: open, retry: false });

  const examData = examsQuery.data;
  const examMatcher = useMemo<ExamSearchMatcher | undefined>(() => {
    if (!examData) return undefined;
    const { examCourses, idMessages, enMessages, prepareCourseSearch, browseArchive } = examData;
    const displayMessages = language === "en" ? enMessages : idMessages;
    const namesById = new Map(
      examCourses.map((course) => [course.id, displayMessages[course.name] ?? course.name]),
    );
    const searchIndex = prepareCourseSearch(
      examCourses,
      (course) => enMessages[course.name] ?? course.name,
      language,
    );
    return (searchQuery) =>
      browseArchive({
        location: [],
        query: searchQuery,
        catalog: examCourses,
        searchIndex,
        locale: language,
      }).entries.map((entry) => ({ id: entry.id, name: namesById.get(entry.id) ?? entry.name }));
  }, [examData, language]);

  const result = buildSearchResult({
    query,
    language,
    courses: querySourceState(coursesQuery),
    topics: querySourceState({
      // A refetch after a failure counts as failed, not loading, which would hide the groups below.
      isError: topicsQuery.errorUpdateCount > 0 && !topicsQuery.isSuccess,
      isSuccess: topicsQuery.isSuccess,
      data: topicsQuery.data,
    }),
    lecturers: querySourceState({
      isError: lecturersQuery.isError,
      isSuccess: lecturersQuery.isSuccess,
      data: lecturersQuery.data?.lecturers,
    }),
    exams: querySourceState({
      isError: examsQuery.isError,
      isSuccess: examsQuery.isSuccess && examMatcher !== undefined,
      data: examMatcher,
    }),
    resources: querySourceState(resourcesQuery),
    faq: querySourceState(faqQuery),
  });

  const retryFailed = () => {
    if (coursesQuery.isError) void coursesQuery.refetch();
    if (topicsQuery.isError) void topicsQuery.refetch();
    if (lecturersQuery.isError) void lecturersQuery.refetch();
    if (examsQuery.isError) void examsQuery.refetch();
    if (resourcesQuery.isError) void resourcesQuery.refetch();
    if (faqQuery.isError) void faqQuery.refetch();
  };

  return { result, retryFailed };
}

export function GlobalSearchPalette({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}) {
  const { text, language } = useLocale();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [movedTo, setMovedTo] = useState<string | null>(null);
  const didSelectRef = useRef(false);
  const { result, retryFailed } = useGlobalSearchData(open, query, language);

  const changeQuery = (nextQuery: string) => {
    setQuery(nextQuery);
    setMovedTo(null);
  };

  const changeOpen = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) changeQuery("");
  };

  const selectHit = (hit: SearchHit) => {
    didSelectRef.current = true;
    changeOpen(false);
    switch (hit.kind) {
      case "course":
        void navigate({ to: "/", search: { kurikulum: hit.editionId, mk: hit.course.id } });
        return;
      case "lecturer":
        void navigate({ to: "/lecturers/$lecturerId", params: { lecturerId: hit.id } });
        return;
      case "exam":
        void navigate({ to: "/exam", search: { course: hit.id } });
        return;
      case "question":
        void navigate({ to: "/faq", search: { tanya: hit.slug } });
        return;
      case "resource":
        if (hit.url.startsWith("https://")) {
          window.open(hit.url, "_blank", "noopener,noreferrer");
        }
    }
  };

  const selectQuickLink = (to: (typeof QUICK_LINKS)[number]["to"]) => {
    didSelectRef.current = true;
    changeOpen(false);
    if (to === "/") void navigate({ to: "/", search: {} });
    else void navigate({ to });
  };

  const hasQuery = query.trim().length > 0;
  const itemKeys = hasQuery
    ? result.groups.flatMap((group) => group.items.map((hit) => hit.key))
    : QUICK_LINKS.map(({ id }) => `quick:${id}`);
  // Sources arrive one by one and can add rows above the highlighted one, so the highlight stays
  // on the first row until the arrow keys or pointer move it.
  const highlighted =
    movedTo !== null && itemKeys.includes(movedTo) ? movedTo : (itemKeys[0] ?? null);
  const allFailed =
    result.failedSources.filter((id) => id !== "topics").length ===
    Object.keys(GROUP_LABEL_KEY).length;
  const showEmpty =
    hasQuery && result.total === 0 && result.loadingSources.length === 0 && !allFailed;

  return (
    <CommandMenu.Dialog
      open={open}
      onOpenChange={changeOpen}
      autoHighlight
      loop
      filter={false}
      query={query}
      onQueryChange={changeQuery}
      value={highlighted}
      onValueChange={(next, { reason }) => {
        if (reason === "list-navigation" || reason === "item-hover") setMovedTo(next);
      }}
      status={hasQuery && result.loadingSources.length > 0 ? "loading" : "idle"}
      className="max-[650px]:my-0 max-[650px]:h-dvh max-[650px]:max-h-none max-[650px]:w-full max-[650px]:max-w-none max-[650px]:rounded-none"
      onCloseAutoFocus={(event) => {
        const selected = didSelectRef.current;
        didSelectRef.current = false;
        if (selected) {
          event.preventDefault();
          return;
        }
        const target = returnFocusRef.current;
        if (target?.isConnected) {
          event.preventDefault();
          target.focus();
        }
      }}
    >
      <CommandMenu.DialogTitle className="sr-only">
        {text("Search everything")}
      </CommandMenu.DialogTitle>
      <CommandMenu.DialogDescription className="sr-only">
        {text("Courses, lecturers, exam archive, learning resources, and FAQ.")}
      </CommandMenu.DialogDescription>
      <div className="flex items-center gap-3 px-5 py-4">
        <RiSearchLine aria-hidden="true" className="size-4 shrink-0 text-text-sub-600" />
        <div className="min-w-0 flex-1" role="search">
          <CommandMenu.Input
            autoFocus
            aria-label={text("Search everything")}
            placeholder={text("Search courses, lecturers, exams, or resources…")}
          />
        </div>
        <div className="shrink-0 min-[650px]:hidden">
          <Button.Root
            variant="neutral"
            mode="ghost"
            size="small"
            onClick={() => changeOpen(false)}
          >
            {text("Cancel")}
          </Button.Root>
        </div>
      </div>
      <CommandMenu.List className="max-[650px]:max-h-none">
        {!hasQuery ? (
          <>
            <QuickLinksGroup onSelect={selectQuickLink} />
            <div className="px-5 py-3 text-text-sub-600">
              <Typography as="span" variant="caption" color="muted">
                {text("Jump to a section or start typing.")}
              </Typography>
            </div>
          </>
        ) : (
          <>
            {result.groups.map((group) => (
              <CommandMenu.Group key={group.id}>
                <CommandMenu.GroupLabel>{text(GROUP_LABEL_KEY[group.id])}</CommandMenu.GroupLabel>
                {group.items.map((hit) => (
                  <SearchResultItem key={hit.key} hit={hit} onSelect={selectHit} />
                ))}
              </CommandMenu.Group>
            ))}
            {result.loadingSources.length > 0 && <SearchSkeletonGroup />}
            {allFailed && (
              <EmptyState.Root align="center" role="status" className="px-5">
                <EmptyState.Title>
                  {text("Could not load search data. Check your connection.")}
                </EmptyState.Title>
                <EmptyState.Actions>
                  <Button.Root variant="neutral" mode="stroke" size="small" onClick={retryFailed}>
                    {text("Retry")}
                  </Button.Root>
                </EmptyState.Actions>
              </EmptyState.Root>
            )}
            {showEmpty && (
              <EmptyState.Root align="center" role="status" className="px-5">
                <EmptyState.Title>
                  {result.failedSources.length > 0
                    ? text("No results in available sources.")
                    : text("No matching results.")}
                </EmptyState.Title>
                <EmptyState.Description>
                  {text("Try another keyword or check your spelling.")}
                </EmptyState.Description>
              </EmptyState.Root>
            )}
            {!allFailed && result.failedSources.length > 0 && (
              <FailedSourcesNotice failedSources={result.failedSources} onRetry={retryFailed} />
            )}
          </>
        )}
      </CommandMenu.List>
      <PaletteFooter />
    </CommandMenu.Dialog>
  );
}
