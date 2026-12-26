import { examCourseId, examCourseRows } from "@/exam/catalog";
import type { ExamCourseDetail, ExamCourseEntry } from "../contracts";

export const archiveSource = "https://himakom.ugm.ac.id/exam/";

export function slugifyCourse(name: string) {
  return (
    name
      .normalize("NFKD")
      .replaceAll(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, "-")
      .replaceAll(/^-|-$/g, "") || "course"
  );
}

export const examCourses: ExamCourseEntry[] = examCourseRows.map((row) => {
  const [, name, , slug] = row;
  const file = slug ?? slugifyCourse(name);
  return {
    id: examCourseId(row),
    name,
    load: (): Promise<{ default: ExamCourseDetail }> => import(`./courses/${file}.ts`),
  };
});
