import { planActivities } from "./activities";
import { findConflicts } from "./conflicts";
import type { PlannedCourse, Roadmap } from "./planner";
import type { PlanningInput, Progress } from "./planning-input";
import { openRelations } from "./progress";
import { electiveSemester, lastPlanningSemester, scheduleCourses } from "./schedule";

const semestersOf = (courses: readonly PlannedCourse[]) =>
  new Map(courses.map((item) => [item.course.id, item.semester]));

/**
 * What changes in `plan` when the student takes `item` without passing it and passes everything
 * else up to that semester. It reschedules the courses `plan` holds instead of building a new
 * plan, which would recommend a swapped-out elective again.
 */
export function failedCourse(input: PlanningInput, plan: Roadmap, item: PlannedCourse) {
  const semester = item.semester + 1;
  const replan = (changed: Progress["changed"], passed: (course: PlannedCourse) => boolean) => {
    const answers: PlanningInput = {
      ...input,
      // A student in semester 8 can only target 8, as the progress dialog has it.
      lulus: semester === lastPlanningSemester ? 8 : input.lulus,
      progress: { semester, changed },
    };
    const { activities, blocked } = planActivities(
      answers,
      new Set([
        ...plan.courses.filter(passed).map((other) => other.course.id),
        ...plan.activities.filter((x) => x.endSemester < semester).map((x) => x.id),
      ]),
    );
    const relations = openRelations(input.edition, answers.progress);
    const courses = scheduleCourses(
      plan.courses.map((other): PlannedCourse => {
        if (passed(other)) return { ...other, passed: true };
        // Like the planner, let these take room that opens up before their planned semester.
        return other.kind === "elective" || other.kind === "interest"
          ? { ...other, semester: electiveSemester(other.course) }
          : other;
      }),
      relations,
      answers,
      blocked,
      activities,
    );
    return {
      courses,
      conflicts: findConflicts({ ...plan, courses, activities, relations }, answers, blocked),
    };
  };

  const changed = input.progress?.changed ?? {};
  const before = replan(changed, (other) => other.semester < semester);
  const after = replan(
    { ...changed, [item.course.id]: "taken" },
    (other) => other.semester < semester && other !== item,
  );
  // Planning from a later semester can reorder electives by itself, so a move or note counts only
  // when passing the course would not cause it too.
  const passed = semestersOf(before.courses);
  const failed = semestersOf(after.courses);
  const known = new Set(
    [...plan.conflicts, ...before.conflicts].map((conflict) => JSON.stringify(conflict)),
  );
  return {
    repeat: failed.get(item.course.id) ?? semester,
    moved: plan.courses
      .flatMap((other) => {
        const { course, semester: from } = other;
        const to = failed.get(course.id) ?? from;
        return other === item || to === from || to === passed.get(course.id)
          ? []
          : [{ course, from, to }];
      })
      .sort((a, b) => a.from - b.from),
    conflicts: after.conflicts.filter((conflict) => !known.has(JSON.stringify(conflict))),
  };
}
