import { lazy, useEffect, useRef } from "react";
import { DeferredContent } from "@/ui/deferred-content";
import { Route } from "@/routes/_public/roadmap";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { planningInput } from "../-shared/planning-input";
import { RoadmapQuiz } from "./RoadmapQuiz";
import { Loading } from "@/ui/loading";
import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch, UpdateRoadmap } from "../-shared/search";

const RoadmapResult = lazy(() =>
  import("./RoadmapResult").then((module) => ({ default: module.RoadmapResult })),
);

function readStoredRoadmap(): RoadmapSearch | null {
  try {
    let stored: unknown;
    try {
      stored = JSON.parse(localStorage.getItem("cs-courses:roadmap") ?? "null");
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      localStorage.removeItem("cs-courses:roadmap");
      return null;
    }
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
    const saved = validateRoadmapSearch(Object.fromEntries(Object.entries(stored)));
    return saved.kurikulum ? saved : null;
  } catch {
    // Browsing still works when storage is unavailable or its contents are invalid.
    return null;
  }
}

function writeStoredRoadmap(answers: RoadmapSearch) {
  try {
    if (answers.kurikulum) localStorage.setItem("cs-courses:roadmap", JSON.stringify(answers));
    else localStorage.removeItem("cs-courses:roadmap");
  } catch {
    // Browsing still works when storage is unavailable.
  }
}

function RoadmapResultLoader({
  answers,
  update,
  restart,
}: {
  answers: RoadmapSearch;
  update: UpdateRoadmap;
  restart: () => void;
}) {
  const catalog = useCurriculumCatalog();
  const input = planningInput(answers, catalog);
  if (!input) {
    return (
      <div className="flex min-h-[calc(100dvh-var(--app-header-height))] flex-col bg-bg-white-0 text-text-strong-950">
        <RoadmapQuiz answers={answers} update={update} />
      </div>
    );
  }
  return <RoadmapResult input={input} answers={answers} update={update} restart={restart} />;
}

export function RoadmapPage() {
  const answers = Route.useSearch();
  const navigate = Route.useNavigate();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = !answers.kurikulum ? readStoredRoadmap() : null;
    if (saved) void navigate({ search: saved, replace: true });
  }, [answers, navigate]);
  // Saves only the visitor's own edits, so opening someone's shared link keeps their saved roadmap.
  const update: UpdateRoadmap = (next, { replace = false } = {}) => {
    writeStoredRoadmap(next);
    // Runs from the quiz's answer handler, not during render.
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({ search: next, replace, resetScroll: false });
  };
  const restart = () => update(validateRoadmapSearch({}));
  if (answers.hasil) {
    return (
      <DeferredContent
        fallback={
          <main className="flex min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5">
            <Loading />
          </main>
        }
      >
        <RoadmapResultLoader answers={answers} update={update} restart={restart} />
      </DeferredContent>
    );
  }
  return (
    <div className="flex min-h-[calc(100dvh-var(--app-header-height))] flex-col bg-bg-white-0 text-text-strong-950">
      <RoadmapQuiz answers={answers} update={update} />
    </div>
  );
}
