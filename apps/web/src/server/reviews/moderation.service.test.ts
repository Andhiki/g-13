import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import type { Actor } from "@g13/domain/users";
import { expect, it } from "bun:test";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import {
  errorResult,
  expectForbiddenForRoles,
  nonModeratorRoles,
  testActor,
} from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import type { DatabaseRunners, TestDatabase, TestResult } from "../database.test-support";
import { makeReviewRow } from "../fixtures.test-support";
import { getLecturerDetail, getLecturerDirectory } from "../lecturers/service";
import {
  inspectReview as inspectReviewEffect,
  inspectReviews as inspectReviewsEffect,
} from "./moderation.service";
import {
  getLecturerReviewsPage,
  moderateLecturerReview,
  runReviewProgram,
} from "./review.test-support";

const inspectReviews = (db: TestDatabase, ...args: Parameters<typeof inspectReviewsEffect>) =>
  runReviewProgram(db, inspectReviewsEffect(...args));
const inspectReview = (db: TestDatabase, ...args: Parameters<typeof inspectReviewEffect>) =>
  runReviewProgram(db, inspectReviewEffect(...args));

const firstReviewPage = {
  lecturerId: LecturerId.make("lecturer"),
  order: "newest",
  cursor: null,
  courseId: null,
} as const;

type Tab = "all" | "pending" | "published" | "hidden" | "deleted";

function resultData<T>(result: TestResult<T>): T {
  if (result.error !== null) throw new Error(result.error);
  return result.data;
}

async function expectTabs(db: TestDatabase, actor: Actor, present: readonly Tab[]) {
  const expected: Record<Tab, boolean> = {
    all: false,
    pending: false,
    published: false,
    hidden: false,
    deleted: false,
  };
  for (const tab of present) expected[tab] = true;
  expect(resultData(await inspectReviews(db, actor)).hasRows).toEqual(expected);
}

function withModerationFixture(use: (db: TestDatabase, runners: DatabaseRunners) => Promise<void>) {
  return withTestDatabase(async (db, runners) => {
    await db.insert(lecturers).values({ id: LecturerId.make("lecturer"), name: "Lecturer" });
    await db
      .insert(courses)
      .values({ id: CourseId.make("course"), code: "CS", nameId: "Data", nameEn: "Data" });
    await use(db, runners);
  });
}

it(
  "enforces moderation RBAC, status transitions, and public aggregate updates",
  () =>
    withModerationFixture(async (db, { run }) => {
      await db.insert(reviews).values(
        makeReviewRow({
          id: "review",
          lecturerId: "lecturer",
          courseId: "course",
          termLabel: "2026",
          clarity: 5,
          support: 3,
          organization: 1,
          body: "Feedback",
        }),
      );
      const admin = testActor("admin", "admin");
      const maintainer = testActor("maintainer", "maintainer");

      await expectForbiddenForRoles(
        nonModeratorRoles,
        (actor) => inspectReviews(db, actor),
        (actor) =>
          moderateLecturerReview(db, actor, {
            reviewId: ReviewId.make("review"),
            action: "hide",
            from: "published",
          }),
      );

      expect(resultData(await inspectReview(db, admin, ReviewId.make("review")))).toMatchObject({
        id: "review",
        lecturerName: "Lecturer",
        courseCode: "CS",
      });
      await expectTabs(db, maintainer, ["all", "published"]);

      expect(resultData(await inspectReviews(db, admin, 0, "published", "CS Data")).hasNext).toBe(
        false,
      );
      expect(resultData(await inspectReviews(db, admin, 0, "pending", "Feedback")).rows).toEqual(
        [],
      );

      // Hide removes review from public detail and directory aggregates.
      expect(
        await moderateLecturerReview(db, maintainer, {
          reviewId: ReviewId.make("review"),
          action: "hide",
          from: "published",
        }),
      ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "hide" }, error: null });
      expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
      expect((await run(getLecturerDirectory)).lecturers[0]).toMatchObject({
        reviewCount: 0,
        overallAverage: null,
        courses: [],
      });
      await expectTabs(db, admin, ["all", "hidden"]);

      // Restore brings it back.
      expect(
        await moderateLecturerReview(db, admin, {
          reviewId: ReviewId.make("review"),
          action: "restore",
          from: "hidden",
        }),
      ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "restore" }, error: null });
      expect((await run(getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer).toMatchObject({
        reviewCount: 1,
        overallAverage: 3,
      });

      for (const status of ["all", "published"] as const) {
        const { rows } = resultData(await inspectReviews(db, admin, 0, status));
        expect(rows.map(({ id }) => id)).toEqual([ReviewId.make("review")]);
      }
      expect(resultData(await inspectReviews(db, admin, 0, "hidden")).rows).toEqual([]);

      // Soft-delete is permanent and rejects subsequent actions.
      expect(
        await moderateLecturerReview(db, admin, {
          reviewId: ReviewId.make("review"),
          action: "delete",
          from: "published",
        }),
      ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "delete" }, error: null });
      expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
      await expectTabs(db, admin, ["all", "deleted"]);
      for (const action of ["restore", "hide", "delete"] as const) {
        expect(
          await moderateLecturerReview(db, admin, {
            reviewId: ReviewId.make("review"),
            action,
            from: "published",
          }),
        ).toEqual(errorResult("CONFLICT"));
      }
      expect(
        await moderateLecturerReview(db, admin, {
          reviewId: ReviewId.make("missing-review"),
          action: "hide",
          from: "published",
        }),
      ).toEqual(errorResult("CONFLICT"));
    }),
  30_000,
);

it(
  "holds pending reviews out of public reads until an admin approves or hides them",
  () =>
    withModerationFixture(async (db, { run }) => {
      await db.insert(reviews).values([
        makeReviewRow({
          id: "to-approve",
          lecturerId: "lecturer",
          courseId: "course",
          termLabel: "2026",
          authorName: "Student",
          clarity: 2,
          support: 4,
          organization: 5,
          body: "Needs a closer look",
          status: "pending",
        }),
        makeReviewRow({
          id: "to-hide",
          lecturerId: "lecturer",
          courseId: "course",
          termLabel: "2026",
          authorName: "Student",
          clarity: 1,
          support: 1,
          organization: 1,
          body: "Abusive",
          status: "pending",
        }),
      ]);
      const admin = testActor("admin", "admin");

      await expectTabs(db, admin, ["all", "pending"]);
      expect(
        resultData(await inspectReviews(db, admin, 0, "pending"))
          .rows.map(({ id }) => id)
          .sort(),
      ).toEqual([ReviewId.make("to-approve"), ReviewId.make("to-hide")]);
      expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
      expect((await run(getLecturerDirectory)).lecturers[0]).toMatchObject({
        reviewCount: 0,
        overallAverage: null,
        courses: [],
      });

      expect(
        await moderateLecturerReview(db, admin, {
          reviewId: ReviewId.make("to-approve"),
          action: "approve",
          from: "pending",
        }),
      ).toEqual({
        data: { reviewId: ReviewId.make("to-approve"), action: "approve" },
        error: null,
      });
      expect((await run(getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer).toMatchObject({
        reviewCount: 1,
      });
      await expectTabs(db, admin, ["all", "pending", "published"]);

      expect(
        await moderateLecturerReview(db, admin, {
          reviewId: ReviewId.make("to-hide"),
          action: "hide",
          from: "pending",
        }),
      ).toEqual({ data: { reviewId: ReviewId.make("to-hide"), action: "hide" }, error: null });
      await expectTabs(db, admin, ["all", "published", "hidden"]);
      expect((await run(getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer).toMatchObject({
        reviewCount: 1,
      });
    }),
  30_000,
);

it(
  "accepts only legal moderation moves",
  () =>
    withModerationFixture(async (db) => {
      const admin = testActor("admin", "admin");
      type State = "pending" | "published" | "hidden";
      type Action = "approve" | "hide" | "restore" | "delete";
      const legal: [from: State, action: Action, expected: State | "deleted" | null][] = [
        ["pending", "approve", "published"],
        ["pending", "hide", "hidden"],
        ["pending", "restore", null],
        ["pending", "delete", "deleted"],
        ["published", "approve", null],
        ["published", "hide", "hidden"],
        ["published", "restore", null],
        ["published", "delete", "deleted"],
        ["hidden", "approve", null],
        ["hidden", "hide", null],
        ["hidden", "restore", "published"],
        ["hidden", "delete", "deleted"],
      ];
      for (const [from, action, expected] of legal) {
        const move = `${from}:${action}`;
        const reviewId = ReviewId.make(`review-${move}`);
        await db.insert(reviews).values(
          makeReviewRow({
            id: reviewId,
            lecturerId: "lecturer",
            courseId: "course",
            termLabel: "2026",
            clarity: 5,
            support: 5,
            organization: 5,
            body: "Feedback",
            status: from,
          }),
        );
        const result = await moderateLecturerReview(db, admin, { reviewId, action, from });
        const review = resultData(await inspectReview(db, admin, reviewId));
        if (expected === null) {
          expect(result, move).toEqual(errorResult("CONFLICT"));
          expect(review?.status, move).toBe(from);
          expect(review?.deletedAt, move).toBeNull();
        } else {
          expect(result.error, move).toBeNull();
          if (expected === "deleted") expect(review?.deletedAt, move).not.toBeNull();
          else expect(review?.status, move).toBe(expected);
        }
      }
    }),
  30_000,
);
