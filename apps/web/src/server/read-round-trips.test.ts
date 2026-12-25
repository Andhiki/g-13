import { describe, expect, setDefaultTimeout, test } from "bun:test";
import { courses } from "@g13/db/schema/courses";
import { curricula, curriculumCourses, lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import { LecturerId } from "@g13/domain/lecturers";
import { emptyAcademicRules } from "@/test/curricula";
import type { RoundTripStats } from "@/test/database-round-trips";
import { testActor } from "./actor.test-support";
import { withCountingDatabase } from "./database.test-support";
import type { DatabaseRunners, TestDatabase } from "./database.test-support";
import { makeReviewRow } from "./fixtures.test-support";
import { inspectCourses } from "./courses/service";
import { getCurriculumCourseDetails } from "./curricula/repository";
import { inspectDashboardHome } from "./dashboard/service";
import { getLecturerDetailData, getLecturerDirectoryData } from "./lecturers/repository";
import { getReviewReferences } from "./reviews/repository";
import { inspectUsers } from "./users/service";

// Each test starts a local D1; the first cold start can outlast the 5s default.
setDefaultTimeout(30_000);

/**
 * D1 bills one round trip per statement, so a page that reads twice pays twice.
 * These paths are server-rendered on every request (they are not prerendered),
 * which makes their round-trip count the public latency floor. Each must stay
 * at one: a second round trip here is a second network call on every view.
 */

function withDatabase(
  body: (database: TestDatabase, stats: RoundTripStats, runners: DatabaseRunners) => Promise<void>,
) {
  return withCountingDatabase(async (database, stats, runners) => {
    await seed(database);
    stats.roundTrips = 0;
    stats.statements = 0;
    await body(database, stats, runners);
  });
}

async function seed(database: TestDatabase) {
  const lecturerRows = Array.from({ length: 6 }, (_, index) => ({
    id: LecturerId.make(`lecturer-${index}`),
    name: `Lecturer ${String(index).padStart(2, "0")}`,
  }));
  const courseRows = Array.from({ length: 4 }, (_, index) => ({
    id: CourseId.make(`course-${index}`),
    code: `IF${index}`,
    nameId: `Mata Kuliah ${index}`,
    nameEn: `Course ${index}`,
  }));
  await database.insert(lecturers).values(lecturerRows);
  await database.insert(courses).values(courseRows);

  const reviewRows = lecturerRows.flatMap((lecturer, lecturerIndex) =>
    courseRows.slice(0, 2).map((course, courseIndex) =>
      makeReviewRow({
        id: `review-${lecturerIndex}-${courseIndex}`,
        lecturerId: lecturer.id,
        courseId: course.id,
        termLabel: "2024/2025 Ganjil",
        authorName: `Author ${lecturerIndex}`,
        clarity: 4,
        support: 5,
        organization: 3,
      }),
    ),
  );
  // D1 caps bound parameters per statement, so insert in small chunks.
  for (let index = 0; index < reviewRows.length; index += 4) {
    await database.insert(reviews).values(reviewRows.slice(index, index + 4));
  }
}

describe("public read paths cost one D1 round trip", () => {
  test("lecturer directory aggregates every lecturer and course in one trip", () =>
    withDatabase(async (_database, stats, { run }) => {
      const data = await run(getLecturerDirectoryData);
      expect(stats.roundTrips).toBe(1);
      expect(data.lecturers).toHaveLength(6);
      expect(data.courseAggregates.length).toBeGreaterThan(0);
    }));

  test("lecturer detail reads its summary and courses in one trip", () =>
    withDatabase(async (_database, stats, { run }) => {
      const data = await run(getLecturerDetailData(LecturerId.make("lecturer-0")));
      expect(stats.roundTrips).toBe(1);
      expect(data?.lecturer.reviewCount).toBe(2);
      expect(data?.courses).toHaveLength(2);
    }));

  test("review references resolve the lecturer and course in one trip", () =>
    withDatabase(async (_database, stats, { run }) => {
      const references = await run(
        getReviewReferences({
          lecturerId: LecturerId.make("lecturer-0"),
          courseId: CourseId.make("course-0"),
        }),
      );
      expect(stats.roundTrips).toBe(1);
      expect(references?.courseCode).toBe("IF0");
    }));

  test("course details reads syllabus and relevant lecturers in one trip", () =>
    withDatabase(async (database, stats, { run }) => {
      await database.batch([
        database.insert(curricula).values({
          id: CurriculumId.make("2026"),
          edition: "Kurikulum 2026",
          summary: "",
          sourceTitle: "",
          sourceUrl: null,
          requiredCredits: 0,
          totalCredits: 0,
          readingNotes: [],
          academicRules: emptyAcademicRules({ proposalId: "course-0" }),
        }),
        database.insert(curriculumCourses).values({
          curriculumId: CurriculumId.make("2026"),
          id: CurriculumCourseId.make("course-0"),
          position: 0,
          courseId: CourseId.make("course-0"),
          code: "IF0",
          title: "Mata Kuliah 0",
          englishTitle: "Course 0",
          syllabus: null,
        }),
        database.insert(lecturerCourses).values({
          lecturerId: LecturerId.make("lecturer-0"),
          courseId: CourseId.make("course-0"),
        }),
      ]);
      stats.roundTrips = 0;

      const details = await run(
        getCurriculumCourseDetails(CurriculumId.make("2026"), CurriculumCourseId.make("course-0")),
      );
      expect(stats.roundTrips).toBe(1);
      expect(details.lecturers.length).toBeGreaterThan(0);
    }));
});

describe("dashboard read paths cost no more than one round trip each", () => {
  test("an admin list reads its page and every tab probe together", () =>
    withDatabase(async (_database, stats, { run }) => {
      const page = await run(inspectCourses(testActor("admin-1", "admin"), 0, "active", ""));
      // One page plus one probe per tab, in a single batch. The fixture seeds
      // active courses and no deleted ones.
      expect(page?.hasRows).toEqual({ active: true, deleted: false });
      expect(stats.roundTrips).toBe(1);
    }));

  test("the users page reads its page and each tab probe together", () =>
    withDatabase(async (_database, stats, { run }) => {
      await run(inspectUsers(testActor("admin-1", "admin")));
      expect(stats.roundTrips).toBe(1);
    }));

  test("the dashboard home batches each card's pair of reads", () =>
    withDatabase(async (_database, stats, { run }) => {
      await run(inspectDashboardHome(testActor("admin-1", "admin")));
      // The review queue and the access requests are separate cards, so two.
      expect(stats.roundTrips).toBe(2);
    }));
});
