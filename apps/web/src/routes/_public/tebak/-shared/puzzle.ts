import type { CourseTopics, CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { courseLabels, creditsFor, placementSemesters } from "@/courses/course-utils";
import { normalizeCourseName } from "@/courses/short-names";

/** The excluded courses below were picked by reading this edition's topics. */
export const puzzleEditionId = "2026";
export const maxGuesses = 6;

const minClues = 5;
const dayMs = 24 * 60 * 60 * 1000;
const wibOffsetMs = 7 * 60 * 60 * 1000;
const firstDay = Date.UTC(2026, 11, 30) / dayMs;

const excludedCourseIds: ReadonlySet<string> = new Set([
  "PACS262311", // Penulisan dan Integritas Akademik: the first topic already says "karya ilmiah".
  "PACS262402", // Algoritma untuk Trading: offered in semesters 4 and 6, so semester hints mislead.
  "PACS262408", // Logika Fuzzy: a topic says "Fuzzifikasi".
  "PACS262424", // Workshop Proyek Kecerdasan Artifisial: lists the steps of one stock-ordering app.
  "PACS262514", // Olahraga dan Seni: every topic is about physical activity.
  "PACS262519", // Pengantar Sistem Siber-Fisik: most topics say "CPS".
  "PACS262521", // Pengembangan Perangkat Lunak Scalable: the topics are about platforms, not scaling.
  "PACS262525", // Proyek Capstone: the steps of any software project.
  "PACS262602", // Hukum dan Tata Kelola Bisnis Digital: the only course about law, and it says so.
]);

/** Topics that say nothing about the course, such as "Pendahuluan" or "Final Project". */
const emptyTopic =
  /^(pendahuluan|penutup|review\b|studi kasus\b|mini project|proyek akhir|presentasi|final (team )?(project|presentation)|midterm)/i;

export type Puzzle = { course: CurriculumCourse; clues: readonly string[] };

const joiningWords: ReadonlySet<string> = new Set(["dan", "and", "of", "for", "di", "ke"]);

/** The first letters of each word, so "Integral" also catches "Integrasi" in a topic. */
function wordStarts(text: string): string[] {
  return normalizeCourseName(text)
    .split(" ")
    .filter((word) => word.length >= 2 && !joiningWords.has(word))
    .map((word) => word.slice(0, 5));
}

/** Topics usable as clues: readable at a glance, and without the course's name or initials. */
function cluesFor(course: CurriculumCourse, topics: readonly string[]): string[] {
  const titles = [course.title, course.englishTitle];
  const titleStarts = new Set(titles.flatMap(wordStarts));
  const initials = new Set(
    titles.map((title) =>
      normalizeCourseName(title)
        .split(" ")
        .filter((word) => word.length >= 4)
        .map((word) => word[0])
        .join(""),
    ),
  );
  return topics.filter(
    (topic) =>
      topic.length >= 8 &&
      topic.length <= 140 &&
      !emptyTopic.test(topic) &&
      !wordStarts(topic).some((start) => titleStarts.has(start)) &&
      !normalizeCourseName(topic)
        .split(" ")
        .some((word) => initials.has(word)),
  );
}

/** Courses taught here. Internships, competitions and other activities are never the answer. */
export function guessableCourses({ curriculum }: CurriculumEdition): CurriculumCourse[] {
  return curriculum.all.filter((course) =>
    course.placements.some((placement) => placement.groupKind !== "activity"),
  );
}

/** Scatters related courses, whose IDs are close, in the same order for everyone. */
function shuffleKey(id: string): number {
  let hash = 0;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 0x9e_37_79_b1) ^ (hash >>> 15);
  return hash;
}

function puzzlePool(edition: CurriculumEdition, topics: readonly CourseTopics[]): Puzzle[] {
  const topicsById = new Map(
    topics.flatMap((entry) =>
      entry.curriculumId === edition.curriculum.id ? [[entry.courseId, entry.topics] as const] : [],
    ),
  );
  return guessableCourses(edition)
    .filter((course) => !excludedCourseIds.has(course.id))
    .map((course) => ({ course, clues: cluesFor(course, topicsById.get(course.id) ?? []) }))
    .filter(({ clues }) => clues.length >= minClues)
    .sort((left, right) => shuffleKey(left.course.id) - shuffleKey(right.course.id));
}

/** The puzzle's number: 1 on 30 December 2026, and one more at every midnight in Yogyakarta. */
export function puzzleDay(now: number): number {
  return Math.floor((now + wibOffsetMs) / dayMs) - firstDay + 1;
}

/** When the puzzle of `day` ends, in epoch milliseconds. */
export function puzzleEnd(day: number): number {
  return (firstDay + day) * dayMs - wibOffsetMs;
}

export function puzzleFor(
  day: number,
  edition: CurriculumEdition,
  topics: readonly CourseTopics[],
): Puzzle | undefined {
  const pool = puzzlePool(edition, topics);
  return pool.at((day - 1) % pool.length);
}

/** What a guess tells about the answer. */
export type Hint = {
  result: "match" | "higher" | "lower" | "different";
  /** Message key with `{{value}}`: the semester, credits or category of the guess. */
  label: string;
  value: number | string;
};

function compareNumbers(
  guess: number,
  answer: number,
  labels: { match: string; higher: string; lower: string },
): Hint {
  const result = guess === answer ? "match" : answer > guess ? "higher" : "lower";
  return { result, label: labels[result], value: guess };
}

/** One hint each for semester, credits and category, unless the edition does not print them. */
export function compare(guess: CurriculumCourse, answer: CurriculumCourse): Hint[] {
  const hints: Hint[] = [];
  const answerSemesters = placementSemesters(answer);
  const semesters = placementSemesters(guess);
  const shared = semesters.find((value) => answerSemesters.includes(value));
  if (semesters.length > 0 && answerSemesters.length > 0) {
    hints.push(
      compareNumbers(shared ?? semesters[0], shared ?? answerSemesters[0], {
        match: "Semester {{value}}",
        higher: "After semester {{value}}",
        lower: "Before semester {{value}}",
      }),
    );
  }
  const credits = creditsFor(guess);
  const answerCredits = creditsFor(answer);
  if (credits !== null && answerCredits !== null) {
    hints.push(
      compareNumbers(credits, answerCredits, {
        match: "Credits: {{value}}",
        higher: "Credits: over {{value}}",
        lower: "Credits: under {{value}}",
      }),
    );
  }
  const answerCategories = courseLabels(answer);
  const categories = courseLabels(guess);
  const category = categories.find((value) => answerCategories.includes(value));
  hints.push(
    category
      ? { result: "match", label: "{{value}}", value: category }
      : { result: "different", label: "Not {{value}}", value: categories[0] },
  );
  return hints;
}

/** How a guess scores in the shared squares: the answer, two or more matching hints, or neither. */
export type Score = "correct" | "close" | "miss";

export function scoreOf(guess: CurriculumCourse, answer: CurriculumCourse): Score {
  if (guess.id === answer.id) return "correct";
  const matches = compare(guess, answer).filter(({ result }) => result === "match");
  return matches.length >= 2 ? "close" : "miss";
}
