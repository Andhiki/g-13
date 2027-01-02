import { useQuery } from "@tanstack/react-query";
import { ClientOnly } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { CourseTopics, CurriculumEdition } from "@g13/domain/curricula";
import { editionFor } from "@/curriculum/edition";
import { curriculumCatalogQuery, expandCatalog, syllabusTopicsQuery } from "@/curriculum/queries";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { PublicSplitPage } from "../../-PublicFrame";
import { maxGuesses, puzzleDay, puzzleEditionId, puzzleFor } from "../-shared/puzzle";
import { PuzzleGame } from "./PuzzleGame";

export function PuzzlePage() {
  const { text } = useLocale("tebak");
  return (
    <PublicSplitPage
      title={text("Guess the Course")}
      headerAction={
        <Typography
          as="p"
          variant="paragraph"
          color="muted"
          wrap="pretty"
          className="mb-0 mt-3 max-w-sm"
        >
          {text("One 2026 course a day, hidden behind its syllabus. You get {{count}} guesses.", {
            count: maxGuesses,
          })}
        </Typography>
      }
    >
      {/* The page is cached at the edge for longer than a day, so its HTML must not name a day. */}
      <ClientOnly fallback={<PuzzleSkeleton />}>
        <PuzzleLoader />
      </ClientOnly>
    </PublicSplitPage>
  );
}

function PuzzleLoader() {
  const catalog = useQuery({ ...curriculumCatalogQuery(), select: expandCatalog });
  const topics = useQuery(syllabusTopicsQuery());
  if (catalog.data && topics.data) {
    return (
      <TodaysPuzzle edition={editionFor(catalog.data, puzzleEditionId)} topics={topics.data} />
    );
  }
  if (!catalog.isError && !topics.isError) return <PuzzleSkeleton />;
  return (
    <LoadError
      onRetry={() => {
        if (catalog.isError) void catalog.refetch();
        if (topics.isError) void topics.refetch();
      }}
    />
  );
}

function TodaysPuzzle({
  edition,
  topics,
}: {
  edition: CurriculumEdition;
  topics: readonly CourseTopics[];
}) {
  const [day, setDay] = useState(() => puzzleDay(Date.now()));
  const container = useRef<HTMLDivElement>(null);
  const puzzle = puzzleFor(day, edition, topics);
  if (!puzzle) return <LoadError onRetry={() => window.location.reload()} />;
  return (
    <div ref={container} tabIndex={-1} className="outline-none">
      <PuzzleGame
        key={day}
        day={day}
        edition={edition}
        puzzle={puzzle}
        playToday={() => {
          setDay(puzzleDay(Date.now()));
          // The pressed button goes away with the old game.
          container.current?.focus();
        }}
      />
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const { text } = useLocale("tebak");
  return (
    <EmptyState.Root role="alert">
      <EmptyState.Title>{text("Could not load today’s puzzle.")}</EmptyState.Title>
      <EmptyState.Actions>
        <Button.Root variant="neutral" mode="stroke" onClick={onRetry}>
          {text("Retry")}
        </Button.Root>
      </EmptyState.Actions>
    </EmptyState.Root>
  );
}

function PuzzleSkeleton() {
  const { text } = useLocale("tebak");
  return (
    <div role="status">
      <span className="sr-only">{text("Loading today’s puzzle")}</span>
      <div className="rounded-2xl border border-stroke-soft-200 px-5 py-5 sm:px-6">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="mb-4 mt-1 h-10 w-3/4" />
        {Array.from({ length: maxGuesses }, (_, index) => (
          <div key={index} className="border-t border-stroke-soft-200 py-3 last:pb-0">
            <Skeleton className="h-5 w-2/3" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-10 w-full rounded-10" />
    </div>
  );
}
