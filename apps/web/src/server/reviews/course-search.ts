import type { Course } from "@g13/domain/courses";
import type { Language } from "@g13/i18n";

export type ReviewCourse = Pick<Course, "code" | "nameId" | "nameEn">;
export type ReviewCourseOption = Pick<Course, "id" | "code" | "nameId" | "nameEn">;

export function courseDisplayName(course: ReviewCourse, language: Language): string {
  return language === "en" ? course.nameEn : course.nameId;
}
