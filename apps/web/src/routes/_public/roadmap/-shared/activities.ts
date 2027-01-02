import type { Activity } from "./planner";
import type { PlanningInput } from "./planning-input";

export function planActivities(answers: PlanningInput, finished: ReadonlySet<string> = new Set()) {
  const current = answers.progress?.semester ?? 1;
  /** A finished activity stays in the past; an open one cannot start before the current semester. */
  const place = (semester: number, done: boolean) =>
    done ? Math.min(semester, current - 1) : Math.max(semester, current);
  const activities: Activity[] = [];
  const blocked = new Set<number>();
  const internshipCredits = answers.internship.kind === "activity" ? 20 : 0;
  const internshipCreditDetail =
    "Recommended: 20 internship credits. Conversion of 4–20 credits requires program approval and is not determined by duration; this plan reduces elective courses.";
  if (answers.exposure.kind !== "none") {
    const option = answers.exposure.option;
    const carriesInternship = answers.exposure.kind === "internship" && internshipCredits > 0;
    const fullSemester = ["exchange", "internship", "double"].includes(answers.exposure.kind);
    const semester =
      answers.exposure.kind === "double"
        ? 5
        : place(answers.exposureSemester, finished.has("exposure"));
    activities.push({
      recommendedCredits: carriesInternship ? internshipCredits : 0,
      id: "exposure",
      title: option.label,
      semester,
      detail: carriesInternship ? internshipCreditDetail : option.detail,
      fullSemester,
      endSemester: answers.exposure.kind === "double" ? 8 : semester,
    });
    if (answers.exposure.kind === "double") {
      for (let term = 5; term <= 8; term++) blocked.add(term);
    } else if (fullSemester) blocked.add(semester);
  }
  if (answers.internship.kind !== "none") {
    const done = finished.has(
      answers.internship.kind === "credited" ? answers.internship.course.id : "internship",
    );
    const semester =
      answers.exposure.kind === "internship"
        ? place(answers.exposureSemester, finished.has("exposure"))
        : place(6, done);
    const fullSemester =
      answers.internship.kind === "activity" || answers.internship.option.fullSemester;
    if (answers.exposure.kind !== "internship") {
      activities.push({
        recommendedCredits: internshipCredits,
        id: "internship",
        title:
          answers.internship.kind === "activity" ? "Internship" : "Internship + Practical Work",
        semester,
        endSemester: semester,
        detail:
          answers.internship.kind === "activity"
            ? internshipCreditDetail
            : "During the semester. Calendar duration follows program guidelines and approval.",
        fullSemester,
      });
    }
    if (fullSemester) blocked.add(semester);
  }
  return { activities, blocked };
}
