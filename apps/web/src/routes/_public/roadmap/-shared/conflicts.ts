import { getAcademicRules, getCurriculum } from "@g13/curriculum";
import { planningLimit, semesterCredits } from "./schedule";
import type { Course } from "@g13/curriculum";
import type { Roadmap } from "./planner";
import type { PlanningInput } from "./planning-input";

export type Conflict = { key: string; values: Record<string, string | number | Course | Course[]> };

export function findConflicts(plan: Roadmap, answers: PlanningInput, blocked: Set<number>) {
  const curriculum = getCurriculum(answers.kurikulum);
  const rules = getAcademicRules(curriculum.id).scheduling;
  const conflicts: Conflict[] = [];
  const message = (key: string, values: Conflict["values"] = {}): Conflict => ({ key, values });
  const after = plan.courses.filter((x) => x.semester > answers.lulus);
  if (after.length)
    conflicts.push(
      message("{{v0}} courses remain after semester {{v1}}: {{v2}}.", {
        v0: after.length,
        v1: answers.lulus,
        v2: after.map((x) => x.course),
      }),
    );
  if (plan.totalCredits < curriculum.totalCredits)
    conflicts.push(
      message("The total is {{v0}} credits short of the {{v1}}-credit minimum.", {
        v0: curriculum.totalCredits - plan.totalCredits,
        v1: curriculum.totalCredits,
      }),
    );
  const semesters = new Set([
    ...plan.courses.map((x) => x.semester),
    ...plan.activities.map((x) => x.semester),
  ]);
  const companionIds = new Set<string>(rules.communityService?.companionIds);
  for (const term of semesters) {
    const list = plan.courses.filter((x) => x.semester === term);
    const credits = semesterCredits(term, plan.courses, plan.activities);
    if (credits > planningLimit)
      conflicts.push(
        message("Semester {{v0}} has {{v1}} credits, exceeding the {{v2}}-credit planning limit.", {
          v0: term,
          v1: credits,
          v2: planningLimit,
        }),
      );
    const clashes = list.filter(
      (x) => x.kind !== "internship" && x.course.id !== rules.practicalWorkId,
    );
    if (blocked.has(term) && clashes.length)
      conflicts.push(
        message(
          "Semester {{v0}} is reserved for off-campus activities but still contains {{v1}} UGM courses. Equivalencies are not confirmed.",
          { v0: term, v1: clashes.length },
        ),
      );
    if (
      rules.communityService &&
      list.some((x) => x.course.id === rules.communityService?.courseId) &&
      list.filter((x) => !companionIds.has(x.course.id)).length > 1
    )
      conflicts.push(
        message(
          "Semester {{v0}}: schedule community service between semesters or confirm concurrent course limits with the program.",
          { v0: term },
        ),
      );
  }
  const coursesById = new Map<string, (typeof plan.courses)[number]>();
  for (const item of plan.courses)
    if (!coursesById.has(item.course.id)) coursesById.set(item.course.id, item);
  for (const relation of plan.relations) {
    const source = coursesById.get(relation.source);
    const target = coursesById.get(relation.target);
    if (!target) continue;
    if (!source) {
      conflicts.push(
        message("Prerequisite {{v0}} for {{v1}} is missing from the plan.", {
          v0: relation.source,
          v1: target.course,
        }),
      );
      continue;
    }
    const concurrent = relation.timing === "concurrent";
    if (source.semester > target.semester || (source.semester === target.semester && !concurrent))
      conflicts.push(
        message("{{v0}}: check the prerequisite sequence for {{v1}} in semester {{v2}}.", {
          v0: target.course,
          v1: source.course,
          v2: source.semester,
        }),
      );
  }
  if (answers.exposure.kind === "undecided")
    conflicts.push(message("IUP international exposure has not been determined."));
  if (answers.exposure.kind === "double")
    conflicts.push(
      message(
        "A double degree graduation target cannot be assessed without partner university duration and equivalencies.",
      ),
    );
  if (
    answers.exposure.kind === "exchange" &&
    answers.internship.kind !== "none" &&
    answers.semesterPaparan === 6
  )
    conflicts.push(
      message(
        "Student exchange and internship are both planned in semester 6. Move the exposure or confirm the activity schedule.",
      ),
    );
  return [...new Map(conflicts.map((conflict) => [JSON.stringify(conflict), conflict])).values()];
}
