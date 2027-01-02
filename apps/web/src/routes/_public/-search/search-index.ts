import type { CourseTopics, CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import type { Language } from "@g13/i18n";
import { courseSearchRank } from "@/courses/course-utils";
import { queryWords } from "@/text-match";
import { searchLecturers } from "../lecturers/-shared/lecturer-search";
import type { ExamCourseSummary } from "../exam/-shared/contracts";

const MAX_RESULTS_PER_GROUP = 5;
const MIN_TOPIC_QUERY_LENGTH = 3;
const EXCERPT_LENGTH = 80;
const EXCERPT_LEAD = 20;

export type SearchGroupId = "courses" | "lecturers" | "exams" | "resources" | "faq";

/** Topics are listed in the Courses group, but load and fail on their own. */
export type SearchSourceId = SearchGroupId | "topics";

export type SearchLecturerEntry = {
  id: string;
  name: string;
  reviewCount: number;
  overallAverage: number | null;
  courses: { courseId: string; code: string; nameId: string; nameEn: string }[];
};

export type SearchResourceEntry = {
  id: string;
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  url: string;
};

export type SearchCourseHit = {
  kind: "course";
  key: string;
  editionId: string;
  course: CurriculumCourse;
  /** The syllabus topic that matched, cut around the match; absent when the course itself did. */
  topic?: string;
};

export type SearchLecturerHit = {
  kind: "lecturer";
  key: string;
  id: string;
  name: string;
  reviewCount: number;
  overallAverage: number | null;
};

export type SearchExamHit = {
  kind: "exam";
  key: string;
  id: string;
  name: string;
};

export type SearchResourceHit = {
  kind: "resource";
  key: string;
  id: string;
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  url: string;
};

export type SearchQuestionEntry = {
  slug: string;
  questionId: string;
  questionEn: string;
  answerId: string;
  answerEn: string;
};

type SearchQuestionHit = SearchQuestionEntry & { kind: "question"; key: string };

export type SearchHit =
  SearchCourseHit | SearchLecturerHit | SearchExamHit | SearchResourceHit | SearchQuestionHit;

export type SourceState<T> =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

type SearchGroup<Hit extends SearchHit = SearchHit> = {
  id: SearchGroupId;
  items: Hit[];
};

export type SearchResult = {
  groups: SearchGroup[];
  total: number;
  loadingSources: SearchSourceId[];
  failedSources: SearchSourceId[];
};

export type ExamSearchMatcher = (query: string) => ExamCourseSummary[];

const WORD_SPLIT = /[^\p{L}\p{N}]+/u;

/** Lower rank is better; `null` means no match across the given fields. */
function textMatchRank(
  primaryFields: readonly string[],
  secondaryFields: readonly string[],
  words: readonly string[],
  phrase: string,
  locale: string,
): number | null {
  const primaries = primaryFields.map((field) => field.toLocaleLowerCase(locale));
  if (primaries.includes(phrase)) return 0;
  if (primaries.some((field) => field.startsWith(phrase))) return 1;
  const primaryWords = primaries.join(" ").split(WORD_SPLIT).filter(Boolean);
  if (words.every((word) => primaryWords.some((item) => item.startsWith(word)))) return 2;
  const primaryText = primaries.join(" ");
  if (words.every((word) => primaryText.includes(word))) return 3;
  const allText = `${primaryText} ${secondaryFields.join(" ").toLocaleLowerCase(locale)}`;
  return words.every((word) => allText.includes(word)) ? 4 : null;
}

/**
 * Searches courses across every loaded curriculum edition, reusing `courseSearchRank`.
 * Equal matches prefer newer editions (later entries in `editions`, which are ordered oldest first).
 */
export function matchCourseHits(
  editions: readonly CurriculumEdition[],
  query: string,
  limit = MAX_RESULTS_PER_GROUP,
): SearchCourseHit[] {
  const words = queryWords(query, "id");
  if (!words.length || limit <= 0) return [];

  const matches: {
    hit: SearchCourseHit;
    rank: number;
    editionOrder: number;
    courseOrder: number;
  }[] = [];

  for (let editionIndex = editions.length - 1; editionIndex >= 0; editionIndex--) {
    const edition = editions[editionIndex];
    const editionOrder = editions.length - 1 - editionIndex;
    const courses = edition.curriculum.all;
    for (let courseOrder = 0; courseOrder < courses.length; courseOrder++) {
      const course = courses[courseOrder];
      const rank = courseSearchRank(course, words);
      if (rank === null) continue;
      matches.push({
        hit: {
          kind: "course",
          key: `course:${edition.curriculum.id}:${course.id}`,
          editionId: edition.curriculum.id,
          course,
        },
        rank,
        editionOrder,
        courseOrder,
      });
    }
  }

  return matches
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        left.editionOrder - right.editionOrder ||
        left.courseOrder - right.courseOrder,
    )
    .slice(0, limit)
    .map(({ hit }) => hit);
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/** Where `word` first starts a word of `text`, or -1. Looking anywhere would find "git" in "digital". */
function wordStart(text: string, word: string): number {
  let index = text.indexOf(word);
  while (index > 0 && LETTER_OR_DIGIT.test(text[index - 1])) index = text.indexOf(word, index + 1);
  return index;
}

/** Cuts a topic so the match stays visible when a narrow row truncates it. */
function topicExcerpt(topic: string, match: number): string {
  let start = 0;
  if (match > EXCERPT_LEAD) {
    const space = topic.indexOf(" ", match - EXCERPT_LEAD);
    start = space === -1 || space > match ? match : space + 1;
  }
  const end = start + EXCERPT_LENGTH;
  return `${start > 0 ? "…" : ""}${topic.slice(start, end).trimEnd()}${end < topic.length ? "…" : ""}`;
}

/**
 * Courses whose syllabus has one topic with a word starting with every query word, newest edition
 * first. Courses the query already finds by name are left out.
 */
function matchTopicHits(
  editions: readonly CurriculumEdition[],
  topics: readonly CourseTopics[],
  query: string,
  limit: number,
): SearchCourseHit[] {
  if (query.trim().length < MIN_TOPIC_QUERY_LENGTH) return [];
  const words = queryWords(query, "id");
  const hits: SearchCourseHit[] = [];
  for (const { curriculum } of [...editions].reverse()) {
    const courses = new Map(curriculum.all.map((course) => [course.id, course]));
    for (const entry of topics) {
      if (entry.curriculumId !== curriculum.id) continue;
      const course = courses.get(entry.courseId);
      if (!course) continue;
      for (const topic of entry.topics) {
        // Indonesian has no casing rules of its own, and this is twice as fast on every keystroke.
        const text = topic.toLowerCase();
        const starts = words.map((word) => wordStart(text, word));
        if (starts.includes(-1)) continue;
        if (courseSearchRank(course, words) !== null) break;
        hits.push({
          kind: "course",
          key: `course:${curriculum.id}:${course.id}`,
          editionId: curriculum.id,
          course,
          topic: topicExcerpt(topic, Math.min(...starts)),
        });
        break;
      }
      if (hits.length === limit) return hits;
    }
  }
  return hits;
}

/**
 * Filters lecturers with `searchLecturers` and ranks direct name matches ahead of course matches.
 */
export function matchLecturerHits(
  lecturers: readonly SearchLecturerEntry[],
  query: string,
  language: Language,
  limit = MAX_RESULTS_PER_GROUP,
): SearchLecturerHit[] {
  const words = queryWords(query, language);
  if (!words.length || limit <= 0) return [];
  const phrase = words.join(" ");

  return searchLecturers([...lecturers], query)
    .map((lecturer) => {
      const rank = textMatchRank([lecturer.name], [], words, phrase, language) ?? 4;
      return { lecturer, rank };
    })
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        right.lecturer.reviewCount - left.lecturer.reviewCount ||
        left.lecturer.name.localeCompare(right.lecturer.name, language),
    )
    .slice(0, limit)
    .map(({ lecturer }) => ({
      kind: "lecturer",
      key: `lecturer:${lecturer.id}`,
      id: lecturer.id,
      name: lecturer.name,
      reviewCount: lecturer.reviewCount,
      overallAverage: lecturer.overallAverage,
    }));
}

/**
 * Wraps the exam archive search matcher (backed by `prepareCourseSearch` and `browseArchive`)
 * into capped global search hits.
 */
export function matchExamHits(
  matchExams: ExamSearchMatcher,
  query: string,
  limit = MAX_RESULTS_PER_GROUP,
): SearchExamHit[] {
  if (!query.trim() || limit <= 0) return [];
  return matchExams(query)
    .slice(0, limit)
    .map((exam) => ({
      kind: "exam",
      key: `exam:${exam.id}`,
      id: exam.id,
      name: exam.name,
    }));
}

/**
 * Matches public learning resources against Indonesian and English titles and descriptions.
 */
export function matchResourceHits(
  resources: readonly SearchResourceEntry[],
  query: string,
  language: Language,
  limit = MAX_RESULTS_PER_GROUP,
): SearchResourceHit[] {
  const words = queryWords(query, language);
  if (!words.length || limit <= 0) return [];
  const phrase = words.join(" ");

  return resources
    .flatMap((resource, order) => {
      const rank = textMatchRank(
        [resource.titleId, resource.titleEn],
        [resource.descriptionId, resource.descriptionEn],
        words,
        phrase,
        language,
      );
      return rank === null ? [] : [{ resource, rank, order }];
    })
    .sort((left, right) => left.rank - right.rank || left.order - right.order)
    .slice(0, limit)
    .map(({ resource }) => ({
      kind: "resource",
      key: `resource:${resource.id}`,
      ...resource,
    }));
}

/** Matches FAQ entries by question first, then by answer, in either language. */
function matchQuestionHits(
  questions: readonly SearchQuestionEntry[],
  query: string,
  language: Language,
  limit: number,
): SearchQuestionHit[] {
  const words = queryWords(query, language);
  const phrase = words.join(" ");
  return questions
    .flatMap((entry) => {
      const rank = textMatchRank(
        [entry.questionId, entry.questionEn],
        [entry.answerId, entry.answerEn],
        words,
        phrase,
        language,
      );
      return rank === null ? [] : [{ entry, rank }];
    })
    .sort((left, right) => left.rank - right.rank)
    .slice(0, limit)
    .map(({ entry }) => ({ kind: "question", key: `question:${entry.slug}`, ...entry }));
}

function collectSource<Hit extends SearchHit>(
  id: SearchGroupId,
  source: SourceState<unknown>,
  match: () => Hit[],
  groups: SearchGroup[],
  loadingSources: SearchSourceId[],
  failedSources: SearchSourceId[],
) {
  if (source.status === "loading") {
    loadingSources.push(id);
    return;
  }
  if (source.status === "error") {
    failedSources.push(id);
    return;
  }
  const items = match();
  if (items.length > 0) groups.push({ id, items });
}

export function buildSearchResult({
  query,
  language,
  courses,
  topics,
  lecturers,
  exams,
  resources,
  faq,
  limitPerGroup = MAX_RESULTS_PER_GROUP,
}: {
  query: string;
  language: Language;
  courses: SourceState<readonly CurriculumEdition[]>;
  topics: SourceState<readonly CourseTopics[]>;
  lecturers: SourceState<readonly SearchLecturerEntry[]>;
  exams: SourceState<ExamSearchMatcher>;
  resources: SourceState<readonly SearchResourceEntry[]>;
  faq: SourceState<readonly SearchQuestionEntry[]>;
  limitPerGroup?: number;
}): SearchResult {
  const groups: SearchGroup[] = [];
  const loadingSources: SearchSourceId[] = [];
  const failedSources: SearchSourceId[] = [];

  if (!query.trim()) {
    return { groups, total: 0, loadingSources, failedSources };
  }

  collectSource(
    "courses",
    courses,
    () =>
      courses.status === "ready"
        ? [
            ...matchCourseHits(courses.data, query, limitPerGroup),
            ...(topics.status === "ready"
              ? matchTopicHits(courses.data, topics.data, query, limitPerGroup)
              : []),
          ]
        : [],
    groups,
    loadingSources,
    failedSources,
  );
  // Topic rows need the course they belong to, so without courses they do not matter.
  if (courses.status !== "error" && topics.status === "error") failedSources.push("topics");
  if (courses.status !== "error" && topics.status === "loading") {
    // Topic matches are added under the course names, so the groups below wait for them instead
    // of being pushed down. This holds for any query, so typing never hides a group again.
    loadingSources.push("topics");
    return {
      groups,
      total: groups.flatMap(({ items }) => items).length,
      loadingSources,
      failedSources,
    };
  }
  collectSource(
    "lecturers",
    lecturers,
    () =>
      lecturers.status === "ready"
        ? matchLecturerHits(lecturers.data, query, language, limitPerGroup)
        : [],
    groups,
    loadingSources,
    failedSources,
  );
  collectSource(
    "exams",
    exams,
    () => (exams.status === "ready" ? matchExamHits(exams.data, query, limitPerGroup) : []),
    groups,
    loadingSources,
    failedSources,
  );
  collectSource(
    "resources",
    resources,
    () =>
      resources.status === "ready"
        ? matchResourceHits(resources.data, query, language, limitPerGroup)
        : [],
    groups,
    loadingSources,
    failedSources,
  );

  collectSource(
    "faq",
    faq,
    () =>
      faq.status === "ready" ? matchQuestionHits(faq.data, query, language, limitPerGroup) : [],
    groups,
    loadingSources,
    failedSources,
  );

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return { groups, total, loadingSources, failedSources };
}
