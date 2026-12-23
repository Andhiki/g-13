import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocale } from "@/useLocale";
import { EmptyState } from "@/ui/empty-state";
import { SearchField } from "@/ui/search-field";
import { Typography } from "@/ui/typography";
import { LecturerReviewCard } from "./LecturerReviewCard";
import { RatingGuidePopover } from "./RatingGuidePopover";
import { ReviewSortMenu } from "./ReviewSortMenu";
import { orderLecturers } from "../-shared/lecturer-order";
import type { LecturerOrder } from "../-shared/lecturer-order";
import { searchLecturers } from "../-shared/lecturer-search";
import { Route } from "../../lecturers.index";
import { defaultLecturerOrder } from "../-shared/search";
import { lecturerDirectoryQueryOptions } from "../-client/queries";

function LecturerSearchSection({
  query,
  lecturerOrder,
  visibleCount,
  onQueryChange,
  onOrderChange,
}: {
  query: string;
  lecturerOrder: LecturerOrder;
  visibleCount: number;
  onQueryChange: (value: string) => void;
  onOrderChange: (value: LecturerOrder) => void;
}) {
  const { text } = useLocale("lecturers");
  return (
    <section aria-label={text("Search and sort")}>
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="min-w-32 flex-1"
          {...webMcpFormProps(
            "search_lecturers",
            "Search CS UGM lecturers and their reviewed courses by lecturer name, course title, or course code.",
          )}
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchField
            name="query"
            toolParamDescription="Lecturer name, course title, or course code."
            label={text("Search lecturers or courses")}
            placeholder={text("Lecturer or course")}
            clearLabel={text("Clear search")}
            value={query}
            onValueChange={onQueryChange}
          />
        </form>
        <ReviewSortMenu kind="lecturer" value={lecturerOrder} onValueChange={onOrderChange} />
      </div>
      {query.trim() && (
        <Typography as="p" variant="caption" color="muted" role="status" className="mb-0 mt-2">
          {text("{{count}} lecturers match this search.", { count: visibleCount })}
        </Typography>
      )}
    </section>
  );
}

export function LecturerReviewsPage() {
  const { data } = useSuspenseQuery(lecturerDirectoryQueryOptions());
  const { text } = useLocale("lecturers");
  const search = Route.useSearch();
  const urlQuery = search.q ?? "";
  const navigate = Route.useNavigate();
  // The list filters on what is typed; the URL keeps it as `q` so it survives leaving the
  // page and coming back.
  const [query, setQuery] = useState(urlQuery);
  const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery);
  const nextUrlQuery = query.trim();

  // The URL can change without typing, such as the header link that drops `q`.
  if (syncedUrlQuery !== urlQuery) {
    setSyncedUrlQuery(urlQuery);
    if (nextUrlQuery !== urlQuery) setQuery(urlQuery);
  }

  useEffect(() => {
    if (nextUrlQuery === urlQuery) return;
    const timer = setTimeout(() => {
      // A fast click onto a lecturer detail route can fire before the component unmounts;
      // avoid replacing the URL back to the directory search query.
      if (window.location.pathname.replace(/\/+$/, "") !== "/lecturers") return;
      void navigate({
        search: (previous) => ({ ...previous, q: nextUrlQuery || undefined }),
        replace: true,
        resetScroll: false,
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [navigate, nextUrlQuery, urlQuery]);

  const lecturerOrder = search.sort ?? defaultLecturerOrder;

  function changeLecturerOrder(sort: LecturerOrder) {
    // Runs from the sort menu's change handler, not during render.
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({
      search: (previous) => ({
        ...previous,
        sort: sort === defaultLecturerOrder ? undefined : sort,
      }),
      resetScroll: false,
    });
  }
  const visibleLecturers = orderLecturers(searchLecturers(data.lecturers, query), lecturerOrder);

  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-10 text-text-strong-950 sm:px-8 sm:py-12 lg:px-12">
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 sm:gap-8">
        <header>
          <div className="relative flex items-center gap-2">
            <Typography as="h1" variant="title" className="m-0">
              {text("Lecturers and reviews")}
            </Typography>
            <RatingGuidePopover />
          </div>
        </header>
        <div className="min-w-0">
          <LecturerSearchSection
            query={query}
            lecturerOrder={lecturerOrder}
            visibleCount={visibleLecturers.length}
            onQueryChange={setQuery}
            onOrderChange={changeLecturerOrder}
          />
          <section
            aria-label={text("Lecturers and reviews")}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {visibleLecturers.length ? (
              visibleLecturers.map((lecturer) => (
                <LecturerReviewCard
                  key={lecturer.id}
                  lecturer={lecturer}
                  directorySearch={search}
                />
              ))
            ) : (
              <EmptyState.Root align="center" className="sm:col-span-2">
                <EmptyState.Title>
                  {text("No lecturers or reviewed courses match this search.")}
                </EmptyState.Title>
                <EmptyState.Description>
                  {text("Try another name or clear your search.")}
                </EmptyState.Description>
              </EmptyState.Root>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
