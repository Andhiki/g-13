import { lazy, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { DeferredContent } from "@/ui/deferred-content";
import { FocusLoadedPage } from "@/ui/page-focus";
import { Route } from "@/routes/_public/roadmap";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { planningInput } from "../-shared/planning-input";
import {
  parseStoredRoadmap,
  planKey,
  readStoredRoadmap,
  writeStoredRoadmap,
} from "../-client/roadmap-storage";
import { RoadmapQuiz } from "./RoadmapQuiz";
import { RoadmapSave } from "./RoadmapSave";
import { Loading } from "@/ui/loading";
import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch, UpdateRoadmap } from "../-shared/search";

const RoadmapResult = lazy(() =>
  import("./RoadmapResult").then((module) => ({ default: module.RoadmapResult })),
);

function RoadmapResultLoader({
  answers,
  update,
  restart,
  notice,
}: {
  answers: RoadmapSearch;
  update: UpdateRoadmap;
  restart: () => void;
  notice: ReactNode;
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
  return (
    <>
      <RoadmapResult input={input} answers={answers} update={update} restart={restart} />
      {notice}
    </>
  );
}

export function RoadmapPage() {
  const answers = Route.useSearch();
  const navigate = Route.useNavigate();
  // Plans the visitor's edits have moved on from; Back can return to one, and it is still theirs.
  const [earlierPlans, setEarlierPlans] = useState<readonly string[]>([]);
  const current = planKey(answers);
  useEffect(() => {
    const plan = answers.kurikulum ? null : parseStoredRoadmap(readStoredRoadmap());
    if (plan) void navigate({ search: plan, replace: true });
  }, [answers, navigate]);
  const save = (next: RoadmapSearch) => {
    setEarlierPlans((plans) => (plans.includes(current) ? plans : [...plans, current]));
    writeStoredRoadmap(next);
  };
  // Edits to someone's shared plan stay in the URL, so they can't overwrite the visitor's own.
  const update: UpdateRoadmap = (next, options) => {
    const saved = parseStoredRoadmap(readStoredRoadmap());
    if (!saved || planKey(saved) === current || earlierPlans.includes(current)) save(next);
    // Runs from the quiz's answer handler, not during render.
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({
      search: next,
      replace: options?.replace ?? false,
      resetScroll: false,
      state: { roadmapCourse: options?.course },
    });
  };
  const restart = () => {
    const empty = validateRoadmapSearch({});
    writeStoredRoadmap(empty);
    setEarlierPlans([]);
    void navigate({ search: empty, resetScroll: false });
  };
  if (answers.hasil) {
    return (
      <DeferredContent
        fallback={
          <main className="flex min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-4">
            <Loading />
          </main>
        }
      >
        <RoadmapResultLoader
          answers={answers}
          update={update}
          restart={restart}
          notice={
            !earlierPlans.includes(current) && (
              <RoadmapSave answers={answers} save={() => save(answers)} />
            )
          }
        />
        <FocusLoadedPage />
      </DeferredContent>
    );
  }
  return (
    <div className="flex min-h-[calc(100dvh-var(--app-header-height))] flex-col bg-bg-white-0 text-text-strong-950">
      <RoadmapQuiz answers={answers} update={update} />
    </div>
  );
}
