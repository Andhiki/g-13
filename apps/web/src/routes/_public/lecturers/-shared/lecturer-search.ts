import { otherCourseNames } from "@/courses/short-names";

type LecturerCourse = { courseId: string; code: string; nameId: string; nameEn: string };
type Lecturer = { name: string; courses: LecturerCourse[] };

/**
 * Filters lecturers by name and by the courses they have published reviews for. Course terms
 * match a course's code, either name or a short name; a lecturer then keeps only the matching courses.
 */
export function searchLecturers<T extends Lecturer>(lecturers: T[], query: string): T[] {
  const words = query
    .toLocaleLowerCase()
    .replaceAll(/\bmata\s+kuliah\b/gu, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !["di", "pada", "in"].includes(word));
  if (!words.length) return lecturers;
  return lecturers.flatMap((lecturer) => {
    const name = lecturer.name.toLocaleLowerCase();
    const courseWords = words.filter((word) => !name.includes(word));
    if (!courseWords.length) return [lecturer];
    const matchingCourses = lecturer.courses.filter((course) => {
      const other = otherCourseNames([course.nameId, course.nameEn]);
      const searchable = [
        course.code,
        course.nameId,
        course.nameEn,
        ...other.names,
        ...other.mentions,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return courseWords.every((word) => searchable.includes(word));
    });
    return matchingCourses.length ? [{ ...lecturer, courses: matchingCourses }] : [];
  });
}
