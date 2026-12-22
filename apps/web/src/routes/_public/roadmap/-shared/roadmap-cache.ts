import type { CurriculumEdition } from "@g13/domain/curricula";
import { buildRoadmap } from "./planner";
import type { Roadmap } from "./planner";
import type { PlanningInput } from "./planning-input";

// Keyed by edition object, so a refetched catalog plans afresh and the old plans are collected.
const plans = new WeakMap<CurriculumEdition, Map<string, Roadmap>>();
const maxPlans = 32;

export function getRoadmap(input: PlanningInput) {
  const { edition, ...answers } = input;
  let editionPlans = plans.get(edition);
  if (!editionPlans) {
    editionPlans = new Map();
    plans.set(edition, editionPlans);
  }
  const key = JSON.stringify(answers);
  let plan = editionPlans.get(key);
  if (!plan) {
    plan = buildRoadmap(input);
    const oldest = editionPlans.keys().next();
    if (editionPlans.size >= maxPlans && !oldest.done) editionPlans.delete(oldest.value);
    editionPlans.set(key, plan);
  }
  return plan;
}
