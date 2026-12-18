import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { testActor } from "../actor.test-support";
import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { runDatabase } from "../database.test-support";
import { getLecturerDetail, getLecturerDirectory } from "../lecturers/service";
import { getLecturerReviewsPage as getLecturerReviewsPageEffect } from "./read.service";
import { createTestPlatformProxy } from "@/test/database";
import {
  inspectReview as inspectReviewEffect,
  inspectReviews as inspectReviewsEffect,
  moderateLecturerReview as moderateLecturerReviewEffect,
} from "./moderation.service";
import type { TestResult } from "../database.test-support";
import { runReviewProgram } from "./review.test-support";

type Database = ReturnType<typeof createDatabase>;

const inspectReviews = (db: Database, ...args: Parameters<typeof inspectReviewsEffect>) =>
  runReviewProgram(db, inspectReviewsEffect(...args));
const inspectReview = (db: Database, ...args: Parameters<typeof inspectReviewEffect>) =>
  runReviewProgram(db, inspectReviewEffect(...args));
const moderateLecturerReview = (
  db: Database,
  ...args: Parameters<typeof moderateLecturerReviewEffect>
) => runReviewProgram(db, moderateLecturerReviewEffect(...args));

async function getLecturerReviewsPage(
  db: Database,
  input: Parameters<typeof getLecturerReviewsPageEffect>[0],
) {
  return resultData(await runReviewProgram(db, getLecturerReviewsPageEffect(input)));
}

const firstReviewPage = {
  lecturerId: LecturerId.make("lecturer"),
  order: "newest",
  cursor: null,
  courseId: null,
} as const;

function resultData<T>(result: TestResult<T>): T {
  if (result.error !== null) throw new Error(result.error);
  return result.data;
}

it("enforces moderation RBAC, status transitions, and public aggregate updates", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("lecturer"), name: "Lecturer" });
    await db
      .insert(courses)
      .values({ id: CourseId.make("course"), code: "CS", nameId: "Data", nameEn: "Data" });
    await db.insert(reviews).values({
      id: ReviewId.make("review"),
      lecturerId: LecturerId.make("lecturer"),
      courseId: CourseId.make("course"),
      termLabel: "2026",
      authorName: "Anonymous",
      clarity: 5,
      support: 3,
      organization: 1,
      body: "Feedback",
    });
    const admin = testActor("admin", "admin");
    const maintainer = testActor("maintainer", "maintainer");

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await inspectReviews(db, actor)).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await moderateLecturerReview(db, actor, {
          reviewId: ReviewId.make("review"),
          action: "hide",
        }),
      ).toEqual({ data: null, error: "FORBIDDEN" });
    }

    expect(resultData(await inspectReview(db, admin, ReviewId.make("review")))).toMatchObject({
      id: "review",
      lecturerName: "Lecturer",
      courseCode: "CS",
    });
    expect(resultData(await inspectReviews(db, maintainer)).hasRows).toEqual({
      all: true,
      pending: false,
      published: true,
      hidden: false,
      deleted: false,
    });

    expect(resultData(await inspectReviews(db, admin, 0, "published", "CS Data")).hasNext).toBe(
      false,
    );
    expect(resultData(await inspectReviews(db, admin, 0, "pending", "Feedback")).rows).toEqual([]);

    // Hide removes review from public detail and directory aggregates.
    expect(
      await moderateLecturerReview(db, maintainer, {
        reviewId: ReviewId.make("review"),
        action: "hide",
      }),
    ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "hide" }, error: null });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect((await runDatabase(db, getLecturerDirectory)).lecturers[0]).toMatchObject({
      reviewCount: 0,
      overallAverage: null,
      courses: [],
    });
    expect(resultData(await inspectReviews(db, admin)).hasRows).toEqual({
      all: true,
      pending: false,
      published: false,
      hidden: true,
      deleted: false,
    });

    // Restore brings it back.
    expect(
      await moderateLecturerReview(db, admin, {
        reviewId: ReviewId.make("review"),
        action: "restore",
      }),
    ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "restore" }, error: null });
    expect(
      (await runDatabase(db, getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer,
    ).toMatchObject({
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
      }),
    ).toEqual({ data: { reviewId: ReviewId.make("review"), action: "delete" }, error: null });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect(resultData(await inspectReviews(db, admin)).hasRows).toEqual({
      all: true,
      pending: false,
      published: false,
      hidden: false,
      deleted: true,
    });
    for (const action of ["restore", "hide", "delete"] as const) {
      expect(
        await moderateLecturerReview(db, admin, { reviewId: ReviewId.make("review"), action }),
      ).toEqual({
        data: null,
        error: "CONFLICT",
      });
    }
    expect(
      await moderateLecturerReview(db, admin, {
        reviewId: ReviewId.make("missing-review"),
        action: "hide",
      }),
    ).toEqual({ data: null, error: "CONFLICT" });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("holds pending reviews out of public reads until an admin approves or hides them", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("lecturer"), name: "Lecturer" });
    await db
      .insert(courses)
      .values({ id: CourseId.make("course"), code: "CS", nameId: "Data", nameEn: "Data" });
    await db.insert(reviews).values([
      {
        id: ReviewId.make("to-approve"),
        lecturerId: LecturerId.make("lecturer"),
        courseId: CourseId.make("course"),
        termLabel: "2026",
        authorName: "Student",
        clarity: 2,
        support: 4,
        organization: 5,
        body: "Needs a closer look",
        status: "pending",
      },
      {
        id: ReviewId.make("to-hide"),
        lecturerId: LecturerId.make("lecturer"),
        courseId: CourseId.make("course"),
        termLabel: "2026",
        authorName: "Student",
        clarity: 1,
        support: 1,
        organization: 1,
        body: "Abusive",
        status: "pending",
      },
    ]);
    const admin = testActor("admin", "admin");

    expect(resultData(await inspectReviews(db, admin)).hasRows).toEqual({
      all: true,
      pending: true,
      published: false,
      hidden: false,
      deleted: false,
    });
    expect(
      resultData(await inspectReviews(db, admin, 0, "pending"))
        .rows.map(({ id }) => id)
        .sort(),
    ).toEqual([ReviewId.make("to-approve"), ReviewId.make("to-hide")]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect((await runDatabase(db, getLecturerDirectory)).lecturers[0]).toMatchObject({
      reviewCount: 0,
      overallAverage: null,
      courses: [],
    });

    expect(
      await moderateLecturerReview(db, admin, {
        reviewId: ReviewId.make("to-approve"),
        action: "approve",
      }),
    ).toEqual({ data: { reviewId: ReviewId.make("to-approve"), action: "approve" }, error: null });
    expect(
      (await runDatabase(db, getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer,
    ).toMatchObject({
      reviewCount: 1,
    });
    expect(resultData(await inspectReviews(db, admin)).hasRows).toEqual({
      all: true,
      pending: true,
      published: true,
      hidden: false,
      deleted: false,
    });

    expect(
      await moderateLecturerReview(db, admin, {
        reviewId: ReviewId.make("to-hide"),
        action: "hide",
      }),
    ).toEqual({ data: { reviewId: ReviewId.make("to-hide"), action: "hide" }, error: null });
    expect(resultData(await inspectReviews(db, admin)).hasRows).toEqual({
      all: true,
      pending: false,
      published: true,
      hidden: true,
      deleted: false,
    });
    expect(
      (await runDatabase(db, getLecturerDetail(LecturerId.make("lecturer"))))?.lecturer,
    ).toMatchObject({
      reviewCount: 1,
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("accepts only legal moderation moves", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("lecturer"), name: "Lecturer" });
    await db
      .insert(courses)
      .values({ id: CourseId.make("course"), code: "CS", nameId: "Data", nameEn: "Data" });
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
      await db.insert(reviews).values({
        id: reviewId,
        lecturerId: LecturerId.make("lecturer"),
        courseId: CourseId.make("course"),
        termLabel: "2026",
        authorName: "Anonymous",
        clarity: 5,
        support: 5,
        organization: 5,
        body: "Feedback",
        status: from,
      });
      const result = await moderateLecturerReview(db, admin, { reviewId, action });
      const review = resultData(await inspectReview(db, admin, reviewId));
      if (expected === null) {
        expect(result, move).toEqual({
          data: null,
          error: "CONFLICT",
        });
        expect(review?.status, move).toBe(from);
        expect(review?.deletedAt, move).toBeNull();
      } else {
        expect(result.error, move).toBeNull();
        if (expected === "deleted") expect(review?.deletedAt, move).not.toBeNull();
        else expect(review?.status, move).toBe(expected);
      }
    }
  } finally {
    await platform.dispose();
  }
}, 30_000);
