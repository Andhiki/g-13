import type { AcademicOption, CurriculumEdition } from "@g13/domain/curricula";
import { editionFor } from "@/curriculum/edition";
import { exposureOptions, interests } from "./options";
import type { RoadmapSearch } from "./search";

type AnswerKey = "kurikulum" | "minat" | "iup" | "paparan" | "magang" | "durasi";
export type Question = {
  key: AnswerKey;
  title: string;
  description: string;
  choices: readonly AcademicOption[];
};
export function quizQuestions(
  answers: RoadmapSearch,
  catalog: readonly CurriculumEdition[],
): Question[] {
  const edition = editionFor(catalog, answers.kurikulum);
  const { rules } = edition;
  const questions: Question[] = [
    {
      key: "kurikulum",
      title: "Which curriculum do you follow?",
      description:
        "Use the curriculum version that applies to you. Already past semester 1? Set your semester once the roadmap opens.",
      choices: [...catalog].reverse().map((item) => ({
        value: item.curriculum.id,
        label: item.curriculum.edition,
        detail: item.rules.choiceDetail,
      })),
    },
    {
      key: "iup",
      title: "Are you an IUP student?",
      description: "International class students need to plan international exposure.",
      choices: [
        {
          value: "ya",
          label: "IUP",
          detail: "Add an international exposure activity.",
        },
        {
          value: "tidak",
          label: "Regular class",
          detail: "Continue to your preferred field.",
        },
      ],
    },
  ];
  if (answers.iup === "ya") {
    questions.push({
      key: "paparan",
      title: "What kind of exposure would you like?",
      description: "Choose an initial plan. You can compare activity timing in the results.",
      choices: exposureOptions(edition),
    });
  }
  const choices = interests(edition);
  if (rules.doubleDegreeWithoutInterest && answers.paparan === "double") {
    choices.push({
      value: "tanpa-minat",
      label: "No specialization",
      detail: "The source allows double degree students to forgo a specialization.",
    });
  }
  questions.push(
    {
      key: "minat",
      title:
        rules.interestMode === "laboratory"
          ? "What field interests you?"
          : "Which specialization do you choose?",
      description:
        rules.interestMode === "laboratory"
          ? "Choices follow laboratories. Software and data belong to the RPLD group."
          : "Specializations are chosen at the start of semester 4. This helps you plan ahead.",
      choices,
    },
    {
      key: "magang",
      title: "Would you like to do an internship?",
      description:
        rules.internship.kind === "credited"
          ? "Internships are optional. The 4-credit Practical Work course remains required for everyone."
          : "An internship may count through activity modules. Credit conversion requires program approval.",
      choices: [
        {
          value: "ya",
          label: "Yes",
          detail:
            answers.paparan === "internship"
              ? "Plan it as the same activity as your international internship."
              : "Add work experience to your study plan.",
        },
        {
          value: "tidak",
          label: "No",
          detail:
            rules.internship.kind === "credited"
              ? "Practical Work still takes place between semesters."
              : "Fill your credit requirements with elective courses.",
        },
      ],
    },
  );
  if (answers.magang === "ya" && rules.internship.kind === "credited") {
    questions.push({
      key: "durasi",
      title: "How long is your planned internship?",
      description:
        "Choose an internship credit tier. Calendar duration follows program guidelines, rather than automatic month-to-credit conversion.",
      choices: rules.internship.options,
    });
  }
  return questions;
}
export function firstUnanswered(answers: RoadmapSearch, catalog: readonly CurriculumEdition[]) {
  return quizQuestions(answers, catalog).find(
    (question) => !question.choices.some((choice) => choice.value === answers[question.key]),
  );
}

export function questionIndex(questions: Question[], answers: RoadmapSearch) {
  const firstMissing = questions.findIndex(
    (question) => !question.choices.some((choice) => choice.value === answers[question.key]),
  );
  const requested = questions.findIndex((question) => question.key === answers.langkah);
  if (requested < 0) return firstMissing < 0 ? 0 : firstMissing;
  return firstMissing < 0 ? requested : Math.min(requested, firstMissing);
}

export function answerQuestion(
  answers: RoadmapSearch,
  key: AnswerKey,
  value: string,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...answers, [key]: value, hasil: undefined };
  if (key === "kurikulum" && value !== answers.kurikulum) {
    next.minat = undefined;
    next.durasi = undefined;
    next.ganti = undefined;
    next.selesai = undefined;
    next.pindah = undefined;
  }
  if (key === "minat" && value !== answers.minat) next.ganti = undefined;
  return next;
}
