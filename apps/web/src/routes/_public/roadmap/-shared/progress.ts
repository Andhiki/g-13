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
  for (const [id, done] of Object.entries(changed)) {
    if (done) finished.add(id);
    else finished.delete(id);
  }
  return finished;
}

/** Credits of the courses and activities a plan holds as passed before `semester`. */
export function passedCredits(plan: Roadmap, semester: number) {
  return totalRoadmapCredits(
    plan.courses.filter((item) => item.passed),
    plan.activities.filter((activity) => activity.endSemester < semester),
  );
}
