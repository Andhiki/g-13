import type { CurriculumEdition, PrerequisiteRelation } from "@g13/domain/curricula";
import type { Roadmap } from "./planner";
import type { Progress } from "./planning-input";
import { totalRoadmapCredits } from "./schedule";

/**
 * IDs of the courses and activities a student has behind them. `fromStart` is their plan from
 * semester 1: everything it puts before their semester counts, except electives, because nobody
 * knows which ones they took. `changed` then adds and removes what the student ticked.
 */
export function finishedIds(fromStart: Roadmap, { semester, changed }: Progress): Set<string> {
  const finished = new Set<string>([
    ...fromStart.courses
      .filter((item) => item.kind !== "elective" && item.semester < semester)
      .map((item) => item.course.id),
    ...fromStart.activities
      .filter((activity) => activity.endSemester < semester)
      .map((activity) => activity.id),
  ]);
  for (const [id, standing] of Object.entries(changed)) {
    if (standing === true) finished.add(id);
    else finished.delete(id);
  }
  return finished;
}

/**
 * The prerequisite links a plan still has to respect. A course the student took without passing
 * already meets the links that only ask for that, so just the others wait for the repeat.
 */
export function openRelations(
  { relations, rules }: CurriculumEdition,
  progress: Progress | null,
): readonly PrerequisiteRelation[] {
  const accepted = rules.scheduling.takenPrerequisites;
  return relations.filter(
    ({ source, target }) =>
      progress?.changed[source] !== "taken" ||
      (accepted !== "all" &&
        !accepted.some((link) => link.source === source && link.target === target)),
  );
}

/** Credits of the courses and activities a plan holds as passed before `semester`. */
export function passedCredits(plan: Roadmap, semester: number) {
  return totalRoadmapCredits(
    plan.courses.filter((item) => item.passed),
    plan.activities.filter((activity) => activity.endSemester < semester),
  );
}
