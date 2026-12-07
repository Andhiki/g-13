import { getAcademicRules } from "@g13/curriculum";
import type { Activity } from "./planner";
import type { PlanningInput } from "./planning-input";

export function planActivities(answers: PlanningInput) {
  const activities: Activity[] = [];
  const blocked = new Set<number>();
  const notes: string[] = [];
  const curriculum = answers.kurikulum;
  const rules = getAcademicRules(curriculum);
  const internshipCredits = answers.internship.kind === "activity" ? 20 : 0;
  const internshipCreditDetail =
    "Recommended: 20 internship credits. Conversion of 4–20 credits requires program approval and is not determined by duration; this plan reduces elective courses.";
  if (answers.exposure.kind !== "none") {
    const option = answers.exposure.option;
    const carriesInternship = answers.exposure.kind === "internship" && internshipCredits > 0;
    const fullSemester = ["exchange", "internship", "double"].includes(answers.exposure.kind);
    const semester = answers.exposure.kind === "double" ? 5 : answers.semesterPaparan;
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
      notes.push(
        "A double degree requires a partner university plan. Semesters 5–8 are reserved provisionally; actual duration and equivalencies are not yet determined.",
      );
    } else if (fullSemester) blocked.add(semester);
    if (answers.exposure.kind === "undecided")
      notes.push(
        "International exposure has not been selected. This IUP requirement remains unresolved.",
      );
    else
      notes.push(
        "International exposure evidence and course equivalencies require program approval. Partner university credits are not counted automatically.",
      );
    if (answers.exposure.kind === "internship")
      notes.push(
        "One international internship can fulfill the exposure requirement. Internship credit conversion still requires approval and is not counted twice.",
      );
  }
  if (answers.internship.kind !== "none") {
    const semester = answers.exposure.kind === "internship" ? answers.semesterPaparan : 6;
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
    if (answers.internship.kind === "activity") {
      notes.push(
        "2021 internship credits are planning recommendations. Conversion of 4–20 credits and replacement modules require program approval.",
      );
    } else notes.push(rules.internship.note);
  } else if (rules.internship.noInternshipNote) {
    notes.push(rules.internship.noInternshipNote);
  }
  return { activities, blocked, notes };
}
