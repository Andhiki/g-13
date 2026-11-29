import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { runDatabase } from "../database.test-support";
import { getLecturerDetail, getLecturerDirectory } from "../lecturers/service";
import { getLecturerReviewsPage as getLecturerReviewsPageEffect } from "./read.service";
import { createTestPlatformProxy } from "@/test/database";
import * as moderation from "./moderation.service";
import type { TestResult } from "../database.test-support";
import { runReviewProgram } from "./review.test-support";

type Database = ReturnType<typeof createDatabase>;

const inspectReviews = (db: Database, ...args: Parameters<typeof moderation.inspectReviews>) =>
  runReviewProgram(db, moderation.inspectReviews(...args));
const inspectReview = (db: Database, ...args: Parameters<typeof moderation.inspectReview>) =>
  runReviewProgram(db, moderation.inspectReview(...args));
const moderateLecturerReview = (
  db: Database,
  ...args: Parameters<typeof moderation.moderateLecturerReview>
) => runReviewProgram(db, moderation.moderateLecturerReview(...args));

async function getLecturerReviewsPage(
  db: Database,
  input: Parameters<typeof getLecturerReviewsPageEffect>[0],
) {
  return resultData(await runReviewProgram(db, getLecturerReviewsPageEffect(input)));
}

const firstReviewPage = {
  lecturerId: "lecturer",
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
    await db.insert(lecturers).values({ id: "lecturer", name: "Lecturer" });
    await db.insert(courses).values({ id: "course", code: "CS", nameId: "Data", nameEn: "Data" });
    await db.insert(reviews).values({
      id: "review",
      lecturerId: "lecturer",
      courseId: "course",
      termLabel: "2026",
      authorName: "Anonymous",
      clarity: 5,
      support: 3,
      organization: 1,
      body: "Feedback",
    });
    const admin = { id: "admin", role: "admin" };
    const maintainer = { id: "maintainer", role: "maintainer" };

    for (const role of [undefined, null, "user", "moderator", "admin,user"]) {
      const actor = { id: "user", role };
      expect(await inspectReviews(db, actor)).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await moderateLecturerReview(db, actor, { reviewId: "review", action: "hide" }),
      ).toEqual({ data: null, error: "FORBIDDEN" });
    }

    expect(resultData(await inspectReview(db, admin, "review"))).toMatchObject({
      id: "review",
      lecturerName: "Lecturer",
      courseCode: "CS",
    });
    expect(resultData(await inspectReviews(db, maintainer)).counts).toEqual({
      all: 1,
      pending: 0,
      published: 1,
      hidden: 0,
      deleted: 0,
    });

    expect(resultData(await inspectReviews(db, admin, 0, "published", "CS Data")).total).toBe(1);
    expect(resultData(await inspectReviews(db, admin, 0, "pending", "Feedback")).total).toBe(0);

    // Hide removes review from public detail and directory aggregates.
    expect(
      await moderateLecturerReview(db, maintainer, { reviewId: "review", action: "hide" }),
    ).toEqual({ data: { reviewId: "review", action: "hide" }, error: null });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect((await runDatabase(db, getLecturerDirectory)).lecturers[0]).toMatchObject({
      reviewCount: 0,
      overallAverage: null,
      courses: [],
    });
    expect(resultData(await inspectReviews(db, admin)).counts).toEqual({
      all: 1,
      pending: 0,
      published: 0,
      hidden: 1,
      deleted: 0,
    });

    // Restore brings it back.
    expect(
      await moderateLecturerReview(db, admin, { reviewId: "review", action: "restore" }),
    ).toEqual({ data: { reviewId: "review", action: "restore" }, error: null });
    expect((await runDatabase(db, getLecturerDetail("lecturer")))?.lecturer).toMatchObject({
      reviewCount: 1,
      overallAverage: 3,
    });

    for (const status of ["all", "published"] as const) {
      const { rows } = resultData(await inspectReviews(db, admin, 0, status));
      expect(rows.map(({ id }) => id)).toEqual(["review"]);
    }
    expect(resultData(await inspectReviews(db, admin, 0, "hidden")).rows).toEqual([]);

    // Soft-delete is permanent and rejects subsequent actions.
    expect(
      await moderateLecturerReview(db, admin, { reviewId: "review", action: "delete" }),
    ).toEqual({ data: { reviewId: "review", action: "delete" }, error: null });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect(resultData(await inspectReviews(db, admin)).counts).toEqual({
      all: 1,
      pending: 0,
      published: 0,
      hidden: 0,
      deleted: 1,
    });
    for (const action of ["restore", "hide", "delete"] as const) {
      expect(await moderateLecturerReview(db, admin, { reviewId: "review", action })).toEqual({
        data: null,
        error: "REVIEW_ACTION_UNAVAILABLE",
      });
    }
    expect(
      await moderateLecturerReview(db, admin, { reviewId: "missing-review", action: "hide" }),
    ).toEqual({ data: null, error: "REVIEW_ACTION_UNAVAILABLE" });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("holds pending reviews out of public reads until an admin approves or hides them", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: "lecturer", name: "Lecturer" });
    await db.insert(courses).values({ id: "course", code: "CS", nameId: "Data", nameEn: "Data" });
    await db.insert(reviews).values([
      {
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
      },
      {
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
      },
    ]);
    const admin = { id: "admin", role: "admin" };

    expect(resultData(await inspectReviews(db, admin)).counts).toEqual({
      all: 2,
      pending: 2,
      published: 0,
      hidden: 0,
      deleted: 0,
    });
    expect(
      resultData(await inspectReviews(db, admin, 0, "pending"))
        .rows.map(({ id }) => id)
        .sort(),
    ).toEqual(["to-approve", "to-hide"]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    expect((await runDatabase(db, getLecturerDirectory)).lecturers[0]).toMatchObject({
      reviewCount: 0,
      overallAverage: null,
      courses: [],
    });

    expect(
      await moderateLecturerReview(db, admin, { reviewId: "to-approve", action: "approve" }),
    ).toEqual({ data: { reviewId: "to-approve", action: "approve" }, error: null });
    expect((await runDatabase(db, getLecturerDetail("lecturer")))?.lecturer).toMatchObject({
      reviewCount: 1,
    });
    expect(resultData(await inspectReviews(db, admin)).counts).toEqual({
      all: 2,
      pending: 1,
      published: 1,
      hidden: 0,
      deleted: 0,
    });

    expect(
      await moderateLecturerReview(db, admin, { reviewId: "to-hide", action: "hide" }),
    ).toEqual({ data: { reviewId: "to-hide", action: "hide" }, error: null });
    expect(resultData(await inspectReviews(db, admin)).counts).toEqual({
      all: 2,
      pending: 0,
      published: 1,
      hidden: 1,
      deleted: 0,
    });
    expect((await runDatabase(db, getLecturerDetail("lecturer")))?.lecturer).toMatchObject({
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
    await db.insert(lecturers).values({ id: "lecturer", name: "Lecturer" });
    await db.insert(courses).values({ id: "course", code: "CS", nameId: "Data", nameEn: "Data" });
    const admin = { id: "admin", role: "admin" };
    const states = ["pending", "published", "hidden"] as const;
    const legal: Record<string, (typeof states)[number] | "deleted" | null> = {
      "pending:approve": "published",
      "pending:hide": "hidden",
      "pending:restore": null,
      "pending:delete": "deleted",
      "published:approve": null,
      "published:hide": "hidden",
      "published:restore": null,
      "published:delete": "deleted",
      "hidden:approve": null,
      "hidden:hide": null,
      "hidden:restore": "published",
      "hidden:delete": "deleted",
    };
    for (const [move, expected] of Object.entries(legal)) {
      const [from, action] = move.split(":") as [
        (typeof states)[number],
        "approve" | "hide" | "restore" | "delete",
      ];
      const reviewId = `review-${move}`;
      await db.insert(reviews).values({
        id: reviewId,
        lecturerId: "lecturer",
        courseId: "course",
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
          error: "REVIEW_ACTION_UNAVAILABLE",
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
