import { useRef } from "react";
import type { RefObject } from "react";
import { getRouteApi, Link, useSearch } from "@tanstack/react-router";
import { RiArrowLeftLine, RiExternalLinkLine, RiInformationLine } from "@remixicon/react";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useLocale } from "@/useLocale";
import { Accordion } from "@/ui/accordion";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { LinkButton } from "@/ui/link-button";
import { SearchField } from "@/ui/search-field";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { Typography } from "@/ui/typography";
import {
  changeFields,
  compareCurriculumEditions,
  filterComparisonEntries,
  selectComparisonPair,
} from "../-shared/compare-curricula";
import type {
  ChangeField,
  ComparisonEntry,
  ComparisonFilter,
  CurriculumComparison,
} from "../-shared/compare-curricula";
import { CompareCourseRow } from "./CompareCourseRow";
import { changeFieldAppearance } from "./compare-appearance";

const route = getRouteApi("/_public/compare");

const statusFilterOrder: readonly { id: ComparisonFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "changed", label: "Changed" },
  { id: "added", label: "Added" },
  { id: "removed", label: "Removed" },
  { id: "unchanged", label: "Unchanged" },
  { id: "ambiguous", label: "Possible match" },
  { id: "unlinked", label: "Not linked" },
];

function EditionOverviewCard({
  label,
  summary,
}: {
  label: string;
  summary: CurriculumComparison["previousEdition"];
}) {
  const { text } = useLocale("compare");
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-bg-weak-50 p-4 ring-1 ring-inset ring-stroke-soft-200">
      <Typography as="span" variant="labelSmall" color="muted">
        {label}
      </Typography>
      <Typography as="h2" variant="subtitle1" color="strong" className="m-0">
        {summary.edition}
      </Typography>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Typography as="span" variant="caption" color="muted" className="tabular-nums">
          {text("{{count}} courses", { count: summary.totalCourses })}
        </Typography>
        <Typography as="span" variant="caption" color="muted" className="tabular-nums">
          {text("{{required}} required / {{total}} total SKS", {
            required: summary.requiredCredits,
            total: summary.totalCredits,
          })}
        </Typography>
      </div>
      {summary.sourceUrl && (
        <div className="pt-1">
          <LinkButton.Root
            asChild
            size="small"
            variant="gray"
            className="h-auto max-w-full justify-start whitespace-normal text-left"
          >
            <a href={summary.sourceUrl} target="_blank" rel="noopener noreferrer">
              <span className="min-w-0 break-words">
                {text("Official source:")} {summary.sourceTitle}
              </span>
              <RiExternalLinkLine aria-hidden="true" className="size-3.5 shrink-0" />
            </a>
          </LinkButton.Root>
        </div>
      )}
    </div>
  );
}

function EntryGroupSection({
  title,
  entries,
  previousEditionId,
  nextEditionId,
  previousEditionLabel,
  nextEditionLabel,
}: {
  title: string;
  entries: readonly ComparisonEntry[];
  previousEditionId: string;
  nextEditionId: string;
  previousEditionLabel: string;
  nextEditionLabel: string;
}) {
  if (!entries.length) return null;
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-center gap-2">
        <Typography as="h2" variant="subtitle1" color="strong" className="m-0">
          {title}
        </Typography>
        <Badge.Root variant="light" size="medium">
          {entries.length}
        </Badge.Root>
      </div>
      <div className="space-y-3">
        {entries.map((entry) => (
          <CompareCourseRow
            key={entry.key}
            entry={entry}
            previousEditionId={previousEditionId}
            nextEditionId={nextEditionId}
            previousEditionLabel={previousEditionLabel}
            nextEditionLabel={nextEditionLabel}
          />
        ))}
      </div>
    </section>
  );
}

function CompareFilters({
  comparison,
  activeFilter,
  activeField,
  query,
  filteredCount,
  searchInput,
  searchHintText,
  onUpdate,
}: {
  comparison: CurriculumComparison;
  activeFilter: ComparisonFilter;
  activeField: ChangeField | "all";
  query: string;
  filteredCount: number;
  searchInput: RefObject<HTMLInputElement | null>;
  searchHintText: string;
  onUpdate: (patch: { filter?: ComparisonFilter; field?: ChangeField | "all"; q?: string }) => void;
}) {
  const { text } = useLocale("compare");
  const showFieldFilters =
    activeFilter === "all" || activeFilter === "changed" || activeField !== "all";
  const hasActiveFilters = activeFilter !== "all" || activeField !== "all" || query.trim() !== "";

  return (
    <section className="space-y-4">
      <SearchField
        inputRef={searchInput}
        name="query"
        label={text("Search by course code or title")}
        placeholder={text("Search by course code or title")}
        clearLabel={text("Clear search")}
        hint={searchHintText}
        value={query}
        onValueChange={(value) => onUpdate({ q: value })}
      />
      <div role="group" aria-label={text("Change type filters")} className="flex flex-wrap gap-2">
        {statusFilterOrder.map(({ id, label }) => {
          const isSelected = activeFilter === id;
          const count = comparison.counts[id];
          return (
            <Button.Root
              key={id}
              type="button"
              size="xsmall"
              variant={isSelected ? "neutral-inverse" : "neutral"}
              mode={isSelected ? "filled" : "stroke"}
              aria-pressed={isSelected}
              onClick={() =>
                onUpdate({
                  filter: id,
                  field: id === "all" || id === "changed" ? activeField : "all",
                })
              }
            >
              {text(label)} ({count})
            </Button.Root>
          );
        })}
      </div>
      {showFieldFilters && (
        <div
          role="group"
          aria-label={text("Changed field filters")}
          className="flex flex-wrap items-center gap-2"
        >
          <LinkButton.Root
            type="button"
            size="small"
            variant={activeField === "all" ? "primary" : "gray"}
            underline={activeField === "all"}
            aria-pressed={activeField === "all"}
            onClick={() => onUpdate({ field: "all" })}
          >
            {text("All fields")}
          </LinkButton.Root>
          {changeFields.map((field) => {
            const isSelected = activeField === field;
            const count = comparison.changed.filter((entry) =>
              entry.changedFields.includes(field),
            ).length;
            return (
              <LinkButton.Root
                key={field}
                type="button"
                size="small"
                variant={isSelected ? "primary" : "gray"}
                underline={isSelected}
                aria-pressed={isSelected}
                onClick={() => onUpdate({ filter: "changed", field })}
              >
                {text(changeFieldAppearance[field].label)} ({count})
              </LinkButton.Root>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography as="p" variant="caption" color="muted" role="status" className="m-0">
          {text("Showing {{count}} matching courses", { count: filteredCount })}
        </Typography>
        {hasActiveFilters && (
          <LinkButton.Root
            type="button"
            size="small"
            variant="gray"
            onClick={() => onUpdate({ filter: "all", field: "all", q: "" })}
          >
            {text("Reset filters")}
          </LinkButton.Root>
        )}
      </div>
    </section>
  );
}

function CompareResults({
  comparison,
  filtered,
  activeFilter,
  query,
  hasActiveFilters,
  onReset,
}: {
  comparison: CurriculumComparison;
  filtered: readonly ComparisonEntry[];
  activeFilter: ComparisonFilter;
  query: string;
  hasActiveFilters: boolean;
  onReset: () => void;
}) {
  const { text } = useLocale("compare");
  if (filtered.length === 0) {
    return (
      <EmptyState.Root align="center">
        <EmptyState.Title>{text("No matching courses")}</EmptyState.Title>
        <EmptyState.Description>
          {text("Try a different code, title, or filter.")}
        </EmptyState.Description>
        {hasActiveFilters && (
          <EmptyState.Actions>
            <Button.Root
              type="button"
              variant="neutral"
              mode="stroke"
              size="small"
              onClick={onReset}
            >
              {text("Reset filters")}
            </Button.Root>
          </EmptyState.Actions>
        )}
      </EmptyState.Root>
    );
  }

  const changedRows = filtered.filter((entry) => entry.status === "changed");
  const addedRows = filtered.filter((entry) => entry.status === "added");
  const removedRows = filtered.filter((entry) => entry.status === "removed");
  const unchangedRows = filtered.filter((entry) => entry.status === "unchanged");
  const sharedProps = {
    previousEditionId: comparison.previousEdition.id,
    nextEditionId: comparison.nextEdition.id,
    previousEditionLabel: comparison.previousEdition.edition,
    nextEditionLabel: comparison.nextEdition.edition,
  };

  return (
    <div className="space-y-10">
      <EntryGroupSection title={text("Changed courses")} entries={changedRows} {...sharedProps} />
      <EntryGroupSection
        title={text("Added in {{edition}}", { edition: comparison.nextEdition.edition })}
        entries={addedRows}
        {...sharedProps}
      />
      <EntryGroupSection
        title={text("Removed from {{edition}}", { edition: comparison.previousEdition.edition })}
        entries={removedRows}
        {...sharedProps}
      />
      {unchangedRows.length > 0 &&
        (activeFilter === "unchanged" || query.trim() !== "" ? (
          <EntryGroupSection
            title={text("Unchanged courses")}
            entries={unchangedRows}
            {...sharedProps}
          />
        ) : (
          <Accordion.Root
            type="single"
            collapsible
            className="border-t border-stroke-soft-200 pt-2"
          >
            <Accordion.Item value="unchanged">
              <Accordion.Header>
                <Accordion.Trigger>
                  {text("Unchanged courses ({{count}})", { count: unchangedRows.length })}
                  <Accordion.Arrow aria-hidden="true" className="shrink-0" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="pb-4">
                <div className="space-y-3 pt-2">
                  {unchangedRows.map((entry) => (
                    <CompareCourseRow key={entry.key} entry={entry} {...sharedProps} />
                  ))}
                </div>
              </Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>
        ))}
    </div>
  );
}

export function ComparePage() {
  const { text, language } = useLocale("compare");
  const catalog = useCurriculumCatalog();
  const navigate = route.useNavigate();
  const search = useSearch({ from: "/_public/compare" });
  const searchInput = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    "/": {
      run: () => searchInput.current?.focus(),
      description: "Search by course code or title",
      when: () => window.matchMedia("(min-width: 640px)").matches,
    },
  });
  const searchHint = useShortcutHint("/");

  const pair = selectComparisonPair(catalog);
  if (!pair) {
    return (
      <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-12 text-text-strong-950 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <EmptyState.Root align="center">
            <EmptyState.Title>{text("Curriculum comparison")}</EmptyState.Title>
            <EmptyState.Description>
              {text("Two curriculum editions are needed to run a comparison.")}
            </EmptyState.Description>
            <EmptyState.Actions>
              <Button.Root asChild variant="neutral" mode="stroke" size="small">
                <Link to="/" search={{}}>
                  {text("Back to curriculum map")}
                </Link>
              </Button.Root>
            </EmptyState.Actions>
          </EmptyState.Root>
        </div>
      </main>
    );
  }

  const comparison = compareCurriculumEditions(pair.previous, pair.next);
  const activeFilter: ComparisonFilter = search.filter ?? "all";
  const activeField: ChangeField | "all" = search.field ?? "all";
  const query = search.q ?? "";
  const hasActiveFilters = activeFilter !== "all" || activeField !== "all" || query.trim() !== "";

  const updateSearch = (patch: {
    filter?: ComparisonFilter;
    field?: ChangeField | "all";
    q?: string;
  }) => {
    const nextFilter = patch.filter !== undefined ? patch.filter : activeFilter;
    const nextField = patch.field !== undefined ? patch.field : activeField;
    const nextQuery = patch.q !== undefined ? patch.q : query;
    void navigate({
      search: {
        filter: nextFilter === "all" ? undefined : nextFilter,
        field: nextField === "all" ? undefined : nextField,
        q: nextQuery.trim() ? nextQuery : undefined,
      },
      replace: true,
      resetScroll: false,
    });
  };

  const filtered = filterComparisonEntries(comparison.entries, {
    filter: activeFilter,
    field: activeField,
    query,
    language,
  });

  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-8 text-text-strong-950 sm:px-8 sm:py-12 lg:px-12">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <LinkButton.Root asChild variant="gray" size="medium">
              <Link to="/" search={{}}>
                <RiArrowLeftLine aria-hidden="true" className="size-4" />
                {text("Back to curriculum map")}
              </Link>
            </LinkButton.Root>
            <LinkButton.Root asChild variant="primary" size="small">
              <Link to="/faq">{text("View curriculum transition FAQ")}</Link>
            </LinkButton.Root>
          </div>
          <div className="space-y-2">
            <Typography as="h1" variant="pageTitle" color="strong" className="m-0">
              {text("Compare {{previous}} and {{next}}", {
                previous: comparison.previousEdition.edition,
                next: comparison.nextEdition.edition,
              })}
            </Typography>
            <Typography as="p" variant="paragraph" color="muted" className="m-0 max-w-3xl">
              {text(
                "Side-by-side changes derived from the loaded curriculum data: added, removed, changed, and unchanged courses.",
              )}
            </Typography>
          </div>
          <section
            aria-label={text("Edition summary")}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <EditionOverviewCard
              label={text("Previous edition")}
              summary={comparison.previousEdition}
            />
            <EditionOverviewCard label={text("New edition")} summary={comparison.nextEdition} />
          </section>
          <aside className="flex items-start gap-3 rounded-xl bg-warning-lighter p-4 text-warning-dark ring-1 ring-inset ring-warning-light">
            <RiInformationLine aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <Typography as="p" variant="paragraph" className="m-0">
              {text(
                "Official transition and equivalence rules come from the department. Courses are only paired automatically when they share a unique catalog link, an exact code without conflicting links, or a documented 1-to-1 equivalence — ambiguous or unlinked entries stay flagged rather than guessed.",
              )}
            </Typography>
          </aside>
        </header>

        <CompareFilters
          comparison={comparison}
          activeFilter={activeFilter}
          activeField={activeField}
          query={query}
          filteredCount={filtered.length}
          searchInput={searchInput}
          searchHintText={searchHint.text}
          onUpdate={updateSearch}
        />

        <CompareResults
          comparison={comparison}
          filtered={filtered}
          activeFilter={activeFilter}
          query={query}
          hasActiveFilters={hasActiveFilters}
          onReset={() => updateSearch({ filter: "all", field: "all", q: "" })}
        />
      </div>
    </main>
  );
}
