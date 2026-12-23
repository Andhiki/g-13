import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { UserId } from "@g13/domain/users";
import { testActor } from "../actor.test-support";
import { eq } from "drizzle-orm";
import { expect, it, mock } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { authUser } from "@g13/db/schema/auth";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { notificationEvents } from "@g13/db/schema/notifications";
import { Effect, Exit, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { stubFetch } from "@/test/http";
import type { FetchStub } from "@/test/http";
import { moderateLecturerReview as moderateLecturerReviewEffect } from "./moderation.service";
import { createTestPlatformProxy } from "@/test/database";
import { reviewTerms } from "@/routes/_public/lecturers/-client/review-terms";
import { searchLecturers } from "@/routes/_public/lecturers/-shared/lecturer-search";
import { REVIEW_BODY_MIN_LENGTH, ReviewSubmission } from "./schemas";
import { setReviewLike as setReviewLikeEffect } from "./likes.service";
import { getLecturerDetail, getLecturerDirectory } from "../lecturers/service";
import { getLecturerReviewsPage as getLecturerReviewsPageEffect } from "./read.service";
import { getBrowserReviewLikes, getCoursePickerPage, getOwnPendingReviews } from "./repository";
import type { CoursePickerPage } from "./repository";
import { LecturerReviewsInput, reviewOrders } from "./schemas";
import type { CoursePickerCursor } from "./schemas";
import { submitReview as submitReviewEffect } from "./submission.service";
import { runDatabase, runDatabaseResult } from "../database.test-support";
import { ClientIp } from "../request-identity";
import { ReviewContextualScreening } from "./contextual";
import { ModerationTracing } from "./langfuse";
import type { LangfuseConfig, OtlpExportTraceServiceRequest } from "./langfuse";
import { ReviewRateLimit } from "./rate-limit";
import { OmniModeration } from "./screening";
import { Captcha } from "./turnstile";
import { runReviewProgram } from "./review.test-support";
import type { ReviewTestContext } from "./review.test-support";

type Database = ReturnType<typeof createDatabase>;
type SubmissionContext = ReviewTestContext & { browserId?: string | null };

const decodeSubmission = Schema.decodeUnknownSync(ReviewSubmission);
const acceptsSubmission = (input: unknown) =>
  Exit.isSuccess(Schema.decodeUnknownExit(ReviewSubmission)(input));

/** Submits with a passing captcha unless the test supplies its own verifier. */
function submitReview(db: Database, review: ReviewSubmission, context: SubmissionContext) {
  const { browserId, ...rest } = context;
  return runReviewProgram(
    db,
    submitReviewEffect(review, { turnstileToken: "test-token", browserId }),
    rest,
  );
}

function setReviewLike(
  db: Database,
  input: Parameters<typeof setReviewLikeEffect>[0],
  context: ReviewTestContext,
) {
  return runReviewProgram(db, setReviewLikeEffect(input), context);
}

async function getLecturerReviewsPage(db: Database, input: LecturerReviewsInput) {
  const result = await runReviewProgram(db, getLecturerReviewsPageEffect(input));
  if (result.error !== null) throw new Error(result.error);
  return result.data;
}

function moderateLecturerReview(
  db: Database,
  ...args: Parameters<typeof moderateLecturerReviewEffect>
) {
  return runReviewProgram(db, moderateLecturerReviewEffect(...args));
}

const firstReviewPage = Schema.decodeSync(LecturerReviewsInput)({ lecturerId: "p" });

const clearScreening: Pick<ReviewTestContext, "provider"> = {
  provider: async () => "clear",
};

const rawInput = {
  lecturerId: LecturerId.make("p"),
  courseId: CourseId.make("c"),
  termLabel: "2026/2027 Ganjil",
  anonymous: false,
  authorName: " Student ",
  clarity: 5,
  support: 4,
  organization: 3,
  body: " Helpful examples and clear slides ",
};

it("rejects review bodies shorter than the minimum after trimming", () => {
  const minimum = "A".repeat(REVIEW_BODY_MIN_LENGTH);
  expect(acceptsSubmission({ ...rawInput, body: minimum })).toBe(true);
  expect(acceptsSubmission({ ...rawInput, body: "A".repeat(REVIEW_BODY_MIN_LENGTH - 1) })).toBe(
    false,
  );
  expect(acceptsSubmission({ ...rawInput, body: ` ${minimum.slice(1)} ` })).toBe(false);
});

it("accepts only the academic terms the form offers", () => {
  for (const termLabel of [...reviewTerms(new Date("2026-12-23")), " 2026/2027 Genap "]) {
    expect(acceptsSubmission({ ...rawInput, termLabel })).toBe(true);
  }
  for (const termLabel of [
    "",
    "2026",
    "2026/2028 Ganjil",
    "2026/2027 Pendek",
    "not a term",
    "2026/2027 Ganjil extra",
    "2026/2027 Ganjil\nextra",
  ]) {
    expect(acceptsSubmission({ ...rawInput, termLabel })).toBe(false);
  }
});

it("returns only requested, live pending reviews for the matching lecturer", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values([
      { id: LecturerId.make("p"), name: "Lecturer" },
      { id: LecturerId.make("other"), name: "Other Lecturer" },
    ]);
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });
    const input = decodeSubmission({ ...rawInput, body: "Ask me at student@example.com." });
    const result = await submitReview(db, input, {
      ip: "192.0.2.1",
      secret: "test-secret-".repeat(4),
      ...clearScreening,
    });
    if (!result.data) throw new Error("Expected a pending review");
    const { reviewId } = result.data;
    const unknownId = ReviewId.make(crypto.randomUUID());
    expect(await runDatabase(db, getOwnPendingReviews(LecturerId.make("p"), []))).toEqual([]);
    expect(await runDatabase(db, getOwnPendingReviews(LecturerId.make("p"), [unknownId]))).toEqual(
      [],
    );
    expect(
      await runDatabase(db, getOwnPendingReviews(LecturerId.make("other"), [reviewId])),
    ).toEqual([]);
    expect(
      await runDatabase(db, getOwnPendingReviews(LecturerId.make("p"), [reviewId, unknownId])),
    ).toEqual([expect.objectContaining({ id: reviewId, body: input.body, code: "CS101" })]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);

    for (const status of ["published", "hidden"] as const) {
      await db.update(reviews).set({ status }).where(eq(reviews.id, reviewId));
      expect(await runDatabase(db, getOwnPendingReviews(LecturerId.make("p"), [reviewId]))).toEqual(
        [],
      );
      expect(
        (await getLecturerReviewsPage(db, firstReviewPage)).reviews.map(({ id }) => id),
      ).toEqual(status === "published" ? [reviewId] : []);
    }
    await db
      .update(reviews)
      .set({ status: "pending", deletedAt: new Date() })
      .where(eq(reviews.id, reviewId));
    expect(await runDatabase(db, getOwnPendingReviews(LecturerId.make("p"), [reviewId]))).toEqual(
      [],
    );
  } finally {
    await platform.dispose();
  }
});

/** Active and soft-deleted lecturers and courses, plus an admin to notify. */
async function seedPublicMetricsCatalog(db: Database, deletedAt: Date) {
  await db.insert(lecturers).values([
    { id: LecturerId.make("p"), name: "Lecturer" },
    { id: LecturerId.make("empty"), name: "No Reviews" },
    { id: LecturerId.make("deleted-lecturer"), name: "Deleted Lecturer", deletedAt },
  ]);
  await db.insert(courses).values([
    {
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    },
    {
      id: CourseId.make("deleted-course"),
      code: "CS102",
      nameId: "Dihapus",
      nameEn: "Deleted",
      deletedAt,
    },
  ]);
  await db.insert(authUser).values({
    id: UserId.make("admin"),
    name: "Admin",
    email: "admin@example.com",
    role: "admin",
    createdAt: deletedAt,
    updatedAt: deletedAt,
  });
}

it("publishes reviews, excludes hidden/deleted entries from public metrics, and atomically limits submissions without a browser per IP", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const deletedAt = new Date("2026-11-01T00:00:00Z");
    await seedPublicMetricsCatalog(db, deletedAt);

    const input = decodeSubmission(rawInput);
    let classifierCalls = 0;
    const context = {
      ip: "192.0.2.1",
      secret: "test-secret-".repeat(4),
      now: 3_600_000,
      provider: async (): Promise<"clear"> => {
        classifierCalls += 1;
        return "clear";
      },
    };

    expect(await submitReview(db, input, { ...context, ip: null })).toEqual({
      data: null,
      error: "UNAVAILABLE",
    });
    for (const invalid of [
      { courseId: CourseId.make("missing") },
      { courseId: CourseId.make("deleted-course") },
      { lecturerId: LecturerId.make("missing") },
      { lecturerId: LecturerId.make("deleted-lecturer") },
    ]) {
      expect(await submitReview(db, { ...input, ...invalid }, context)).toEqual({
        data: null,
        error: "NOT_FOUND",
      });
    }
    expect(classifierCalls).toBe(0);

    expect(await submitReview(db, input, context)).toMatchObject({
      data: { reviewId: expect.any(String), status: "published" },
      error: null,
    });
    expect(
      await submitReview(db, decodeSubmission({ ...rawInput, anonymous: true }), context),
    ).toMatchObject({ data: { reviewId: expect.any(String), status: "published" }, error: null });
    expect(classifierCalls).toBe(2);
    expect(await db.select().from(notificationEvents)).toEqual([]);

    // A held review waits for moderation and never reaches public reads.
    const pendingInput = decodeSubmission({
      ...rawInput,
      body: "Pending feedback, ask me at student@example.com",
    });
    const pendingSubmission = await submitReview(db, pendingInput, {
      ...context,
      ip: "192.0.2.9",
    });
    const pendingReviewId = pendingSubmission.data?.reviewId ?? "";
    expect(pendingSubmission).toMatchObject({
      data: { reviewId: expect.any(String), status: "pending" },
      error: null,
    });
    const storedPending = (await db.select().from(reviews)).find(
      (row) => row.id === pendingReviewId,
    );
    expect(storedPending?.status).toBe("pending");
    expect(
      (await getLecturerReviewsPage(db, firstReviewPage)).reviews.some(
        (row) => row.body === "Pending feedback",
      ),
    ).toBe(false);
    const notifications = await db.select().from(notificationEvents);
    expect(notifications.map((event) => event.resourceId)).toEqual([pendingReviewId]);
    // Contact details hold a review before the classifier runs.
    expect(classifierCalls).toBe(2);

    // Hidden/deleted reviews and soft-deleted lecturers must not affect public reads or aggregates,
    // while existing published reviews for soft-deleted courses remain visible on active lecturers.
    await db.insert(reviews).values([
      {
        id: ReviewId.make("hidden-review"),
        lecturerId: LecturerId.make("p"),
        courseId: CourseId.make("c"),
        termLabel: "2026/2027 Ganjil",
        authorName: "Student",
        clarity: 1,
        support: 1,
        organization: 1,
        body: "Hidden feedback",
        status: "hidden",
      },
      {
        id: ReviewId.make("deleted-review"),
        lecturerId: LecturerId.make("p"),
        courseId: CourseId.make("c"),
        termLabel: "2026/2027 Ganjil",
        authorName: "Student",
        clarity: 1,
        support: 1,
        organization: 1,
        body: "Deleted feedback",
        deletedAt,
      },
      {
        id: ReviewId.make("deleted-lecturer-review"),
        lecturerId: LecturerId.make("deleted-lecturer"),
        courseId: CourseId.make("c"),
        termLabel: "2026/2027 Ganjil",
        authorName: "Student",
        clarity: 5,
        support: 5,
        organization: 5,
        body: "Hidden with lecturer",
      },
      {
        id: ReviewId.make("deleted-course-review"),
        lecturerId: LecturerId.make("p"),
        courseId: CourseId.make("deleted-course"),
        termLabel: "2026/2027 Ganjil",
        authorName: "Student",
        clarity: 3,
        support: 3,
        organization: 3,
        body: "Historical feedback",
      },
    ]);

    const directory = await runDatabase(db, getLecturerDirectory);
    expect(directory.lecturers.map((row) => row.id)).toEqual([
      LecturerId.make("p"),
      LecturerId.make("empty"),
    ]);
    // Search covers every course shown on a lecturer's card, including deleted ones.
    expect(searchLecturers(directory.lecturers, "CS102").map((row) => row.id)).toEqual([
      LecturerId.make("p"),
    ]);
    const visibleLecturer = directory.lecturers.find((row) => row.id === "p");
    expect(visibleLecturer).toMatchObject({
      reviewCount: 3,
      overallAverage: (4 + 4 + 3) / 3,
      courses: [
        { courseId: CourseId.make("c"), code: "CS101", overallAverage: 4 },
        { courseId: CourseId.make("deleted-course"), code: "CS102", overallAverage: 3 },
      ],
    });
    expect(JSON.stringify(visibleLecturer)).not.toContain("Helpful examples");
    expect(directory.lecturers.find((row) => row.id === "empty")).toMatchObject({
      reviewCount: 0,
      overallAverage: null,
      courses: [],
    });

    const detail = await runDatabase(db, getLecturerDetail(LecturerId.make("p")));
    expect(detail?.lecturer.courses.map((row) => row.id).sort()).toEqual([
      CourseId.make("c"),
      CourseId.make("deleted-course"),
    ]);
    const page = await getLecturerReviewsPage(db, firstReviewPage);
    expect(page.reviews.map((row) => row.authorName).sort()).toEqual([
      "Anonymous",
      "Student",
      "Student",
    ]);
    expect(page.reviews.some((row) => row.courseId === "deleted-course")).toBe(true);
    expect(
      await runDatabase(db, getLecturerDetail(LecturerId.make("deleted-lecturer"))),
    ).toBeNull();
    expect(await runDatabase(db, getLecturerDetail(LecturerId.make("missing")))).toBeNull();

    // Concurrent requests share the hourly IP limit (3 total: 2 above + 1 here).
    const attempts = await Promise.all(
      Array.from({ length: 5 }, () => submitReview(db, input, context)),
    );
    expect(attempts.filter((result) => result.error === null)).toHaveLength(1);
    expect(attempts.filter((result) => result.error === "RATE_LIMITED")).toHaveLength(4);
    expect(classifierCalls).toBe(3);
    expect(await submitReview(db, input, { ...context, ip: "192.0.2.2" })).toMatchObject({
      error: null,
    });
    expect(classifierCalls).toBe(4);
    expect(await submitReview(db, input, { ...context, now: 7_200_000 })).toMatchObject({
      error: null,
    });
    expect(classifierCalls).toBe(5);
    const limits = await db.$client.prepare("SELECT * FROM review_submission_limits").all();
    expect(JSON.stringify(limits)).not.toContain("192.0.2");
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("holds Indonesian and English profanity after Omni clears it", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });

    const screened = mock(async (): Promise<"clear"> => "clear");
    const contextual = mock(async (): Promise<"clear"> => "clear");
    const context = {
      ip: "192.0.2.31",
      secret: "test-secret-".repeat(4),
      provider: screened,
      contextualProvider: contextual,
    };
    const reviews = [
      { body: "Tes anjing ＢＡＮＧＳＡＴ! Contoh ulasan." },
      { body: "This lecture was FUCKING confusing." },
      { authorName: "Asshole!" },
    ];
    for (const [index, review] of reviews.entries()) {
      const result = await submitReview(db, decodeSubmission({ ...rawInput, ...review }), {
        ...context,
        ip: `192.0.2.${31 + index}`,
      });
      expect(result.data?.status).toBe("pending");
    }
    expect(screened).toHaveBeenCalledTimes(reviews.length);
    expect(screened).toHaveBeenCalledWith({
      body: "This lecture was FUCKING confusing.",
      displayName: "Student",
    });
    expect(screened).toHaveBeenCalledWith({ body: rawInput.body.trim(), displayName: "Asshole!" });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);

    const body = "Kelas membahas anjing dan sex determination. The class moved too fast.";
    const result = await submitReview(db, decodeSubmission({ ...rawInput, body }), {
      ...context,
      ip: "192.0.2.34",
    });
    expect(result.data?.status).toBe("published");
    expect(screened).toHaveBeenCalledWith({ body, displayName: "Student" });
    // Only the lone clear review reached contextual moderation.
    expect(contextual).toHaveBeenCalledTimes(1);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("screens valid review text and sends flagged or unscorable reviews to Pending", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });

    const screened: { body: string; displayName?: string }[] = [];
    const outcomes = ["clear", "flagged", "unscorable", "clear", "clear"] as const;
    let outcomeIndex = 0;
    const contextual = mock(async (): Promise<"clear"> => "clear");
    const context = (ip: string) => ({
      ip,
      secret: "test-secret-".repeat(4),
      provider: async (value: { body: string; displayName?: string }) => {
        screened.push(value);
        return outcomes[outcomeIndex++] ?? "clear";
      },
      contextualProvider: contextual,
    });
    const input = decodeSubmission({
      ...rawInput,
      body: "The lecturer ignored questions. I would not recommend the class.",
    });

    const published = await submitReview(db, input, context("192.0.2.31"));
    expect(published.data?.status).toBe("published");
    expect(screened[0]).toEqual({ body: input.body, displayName: "Student" });

    const flagged = await submitReview(db, input, context("192.0.2.32"));
    expect(flagged.data?.status).toBe("pending");
    expect(
      (await getLecturerReviewsPage(db, firstReviewPage)).reviews.some(
        (review) => review.id === flagged.data?.reviewId,
      ),
    ).toBe(false);

    const unscorable = await submitReview(db, input, context("192.0.2.33"));
    expect(unscorable.data?.status).toBe("pending");

    // A low rating is not a reason to hold: a critical review publishes once it is screened.
    const lowRated = await submitReview(db, { ...input, organization: 1 }, context("192.0.2.34"));
    expect(lowRated.data?.status).toBe("published");

    const anonymous = await submitReview(
      db,
      decodeSubmission({ ...input, anonymous: true, authorName: "" }),
      context("192.0.2.35"),
    );
    expect(anonymous.data?.status).toBe("published");
    expect(screened.at(-1)).toEqual({ body: input.body });

    // Each held review records why, so moderators can see it.
    const reasonsOf = async (reviewId: ReviewId | undefined) =>
      reviewId === undefined
        ? undefined
        : (
            await db
              .select({ pendingReasons: reviews.pendingReasons })
              .from(reviews)
              .where(eq(reviews.id, reviewId))
          )[0]?.pendingReasons;
    expect(await reasonsOf(published.data?.reviewId)).toBeNull();
    expect(await reasonsOf(flagged.data?.reviewId)).toEqual(["moderation"]);
    expect(await reasonsOf(unscorable.data?.reviewId)).toEqual(["unscorable"]);
    expect(await reasonsOf(lowRated.data?.reviewId)).toBeNull();
    // Held reviews never reached the contextual model; the low-rated one did.
    expect(contextual).toHaveBeenCalledTimes(3);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("holds reviews that contextual screening flags or cannot score", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });

    const input = decodeSubmission({
      ...rawInput,
      body: "Penjelasan materi runtut, tetapi jadwal kelas sering berubah.",
    });
    const outcomes = ["contextual", "unscorable", "clear"] as const;
    let index = 0;
    const context = (ip: string) => ({
      ip,
      secret: "test-secret-".repeat(4),
      contextualProvider: async () => outcomes[index++] ?? "clear",
    });

    const flagged = await submitReview(db, input, context("192.0.2.41"));
    expect(flagged.data?.status).toBe("pending");

    const unscorable = await submitReview(db, input, context("192.0.2.42"));
    expect(unscorable.data?.status).toBe("pending");

    const published = await submitReview(db, input, context("192.0.2.43"));
    expect(published.data?.status).toBe("published");

    const reasonsOf = async (reviewId: ReviewId | undefined) =>
      reviewId === undefined
        ? undefined
        : (
            await db
              .select({ pendingReasons: reviews.pendingReasons })
              .from(reviews)
              .where(eq(reviews.id, reviewId))
          )[0]?.pendingReasons;
    expect(await reasonsOf(flagged.data?.reviewId)).toEqual(["contextual"]);
    expect(await reasonsOf(unscorable.data?.reviewId)).toEqual(["unscorable"]);
    expect(await reasonsOf(published.data?.reviewId)).toBeNull();
    expect(
      (await getLecturerReviewsPage(db, firstReviewPage)).reviews.map((review) => review.id),
    ).toEqual(published.data ? [published.data.reviewId] : []);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("holds the reported five-star campaign and lets moderators approve a legitimate link", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });

    const campaign = `Guys, gue kaget banget hari ini!
Cobain spin gratis iseng-iseng, taunya dapet Rp900.000 — dan udah berhasil gue tarik ke rekening!
Mahjong Ways hari ini lagi gacor-gacornya, sumpah!
Nih gue kasih kode gratisnya: EY5T999
https://example.test/#/wheelspinevent?invitationCode=example
Oh iya, follow channel Telegram kami juga ya! Ada kode bonus GRATIS tiap hari, sayang kalau dilewatin!
https://t.me/example`;
    const courseFeedback = "The course guide at https://example.edu/course helped me prepare.";
    const ratings = { clarity: 5, support: 5, organization: 5 };
    const omni = mock(async (): Promise<"clear"> => "clear");
    const contextual = mock(async (): Promise<"clear"> => "clear");
    const context = {
      ip: "192.0.2.36",
      secret: "test-secret-".repeat(4),
      provider: omni,
      contextualProvider: contextual,
    };
    const heldReviewIds = [];
    for (const body of [campaign, courseFeedback]) {
      const result = await submitReview(
        db,
        decodeSubmission({ ...rawInput, ...ratings, body }),
        context,
      );
      if (result.error !== null) throw new Error(result.error);
      expect(result.data.status).toBe("pending");
      heldReviewIds.push(result.data.reviewId);
    }
    expect(omni).not.toHaveBeenCalled();
    expect(contextual).not.toHaveBeenCalled();

    expect(await db.select({ status: reviews.status }).from(reviews)).toEqual([
      { status: "pending" },
      { status: "pending" },
    ]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toEqual([]);
    const directory = await runDatabase(db, getLecturerDirectory);
    expect(directory.lecturers[0]).toMatchObject({ reviewCount: 0, overallAverage: null });
    expect(searchLecturers(directory.lecturers, "CS101")).toEqual([]);

    const [, courseReviewId] = heldReviewIds;
    if (!courseReviewId) throw new Error("Expected the course-link review to be stored");
    const approval = await moderateLecturerReview(db, testActor("admin", "admin"), {
      action: "approve",
      reviewId: courseReviewId,
    });
    expect(approval.error).toBeNull();
    expect(await runDatabase(db, getLecturerDetail(LecturerId.make("p")))).toMatchObject({
      lecturer: { reviewCount: 1, overallAverage: 5 },
    });
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews).toMatchObject([
      { id: courseReviewId, body: courseFeedback },
    ]);
    const updatedDirectory = await runDatabase(db, getLecturerDirectory);
    expect(searchLecturers(updatedDirectory.lecturers, "CS101")).toEqual([
      expect.objectContaining({ id: "p", reviewCount: 1, overallAverage: 5 }),
    ]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("a failed captcha stops before screening, rate limits and storage", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });
    const input = decodeSubmission(rawInput);
    const context = {
      ip: "198.51.100.40",
      browserId: crypto.randomUUID(),
      secret: "test-secret-".repeat(4),
      now: 3_600_000,
    };
    let classifierCalls = 0;
    const provider = async (): Promise<"clear"> => {
      classifierCalls += 1;
      return "clear";
    };
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(
        await submitReview(db, input, { ...context, provider, verifyCaptcha: async () => false }),
      ).toEqual({ data: null, error: "CAPTCHA_REJECTED" });
    }
    expect(classifierCalls).toBe(0);
    expect(await db.select().from(reviews)).toEqual([]);
    // Rejected captchas used none of the browser's three hourly submissions.
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await submitReview(db, input, { ...context, provider })).error).toBeNull();
    }
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("limits submissions per browser and keeps an IP ceiling", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values({
      id: CourseId.make("c"),
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });
    const input = decodeSubmission(rawInput);
    const secret = "test-secret-".repeat(4);
    const now = 7_200_000;
    const ip = "198.51.100.23";
    let classifierCalls = 0;
    const screening = {
      provider: async (): Promise<"clear"> => {
        classifierCalls += 1;
        return "clear";
      },
    };
    const browserA = crypto.randomUUID();
    const browserB = crypto.randomUUID();

    // Two browsers behind the same shared IP each get their own hourly quota.
    for (const browserId of [browserA, browserB]) {
      for (let i = 0; i < 3; i++) {
        expect(
          await submitReview(db, input, { ip, browserId, secret, now, ...screening }),
        ).toMatchObject({
          error: null,
        });
      }
      expect(await submitReview(db, input, { ip, browserId, secret, now, ...screening })).toEqual({
        data: null,
        error: "RATE_LIMITED",
        resetAt: 10_800_000,
      });
    }

    // The quota follows the browser, not the network.
    expect(
      await submitReview(db, input, {
        ip: "198.51.100.24",
        browserId: browserA,
        secret,
        now,
        ...screening,
      }),
    ).toEqual({ data: null, error: "RATE_LIMITED", resetAt: 10_800_000 });

    // The IP backstop allows 14 more of the 21 rotated-browser attempts (6 used above).
    let allowed = 0;
    let rejected = 0;
    for (let browser = 0; browser < 7; browser++) {
      const browserId = crypto.randomUUID();
      for (let attempt = 0; attempt < 3; attempt++) {
        const result = await submitReview(db, input, {
          ip,
          browserId,
          secret,
          now,
          ...screening,
        });
        if (result.error === null) allowed++;
        else if (result.error === "RATE_LIMITED") rejected++;
      }
    }
    expect(allowed).toBe(14);
    expect(rejected).toBe(7);
    expect(classifierCalls).toBe(20);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("uses the rate-limit cleanup and browser like lookup indexes", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const cleanup = await db.$client
      .prepare("EXPLAIN QUERY PLAN DELETE FROM review_submission_limits WHERE expires_at <= 0")
      .all();
    const browserLikes = await db.$client
      .prepare("EXPLAIN QUERY PLAN SELECT review_id FROM review_likes WHERE browser_id = 'browser'")
      .all();
    expect(JSON.stringify(cleanup)).toContain("review_submission_limits_expires_at_idx");
    expect(JSON.stringify(browserLikes)).toContain("review_likes_browser_id_idx");
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("pages the review course picker by keyset, orders by the active language, and searches code and names", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const deletedAt = new Date("2026-11-01T00:00:00Z");
    await db.insert(courses).values([
      ...Array.from({ length: 21 }, (_, index) => {
        const n = String(index + 1).padStart(2, "0");
        return {
          id: CourseId.make(`c${n}`),
          code: `PAC${n}`,
          nameId: `Kuliah ${n}`,
          nameEn: `Course ${String(22 - index - 1).padStart(2, "0")}`,
        };
      }),
      { id: CourseId.make("pacs"), code: "PACS262", nameId: "Basis Data", nameEn: "Databases" },
      {
        id: CourseId.make("lanjut"),
        code: "PACS270",
        nameId: "Basis Data Lanjut",
        nameEn: "Advanced Databases",
      },
      {
        id: CourseId.make("deleted"),
        code: "PACS999",
        nameId: "Dihapus",
        nameEn: "Deleted",
        deletedAt,
      },
    ]);

    // Sorted by the active language's display name then id; only active courses page through.
    const inIndonesian = await runDatabase(
      db,
      getCoursePickerPage({ cursor: null, query: "", language: "id" }),
    );
    expect(inIndonesian.rows.map((row) => row.id)).toEqual([
      CourseId.make("pacs"),
      CourseId.make("lanjut"),
      ...Array.from({ length: 18 }, (_, index) =>
        CourseId.make(`c${String(index + 1).padStart(2, "0")}`),
      ),
    ]);
    expect(inIndonesian.nextCursor).toEqual({ name: "Kuliah 18", id: CourseId.make("c18") });

    const walkedIndonesian: string[] = [];
    let cursor: CoursePickerCursor | null = null;
    do {
      const page: CoursePickerPage = await runDatabase(
        db,
        getCoursePickerPage({ cursor, query: "", language: "id" }),
      );
      walkedIndonesian.push(...page.rows.map((row) => row.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(walkedIndonesian).toEqual([
      "pacs",
      "lanjut",
      ...Array.from({ length: 21 }, (_, index) => `c${String(index + 1).padStart(2, "0")}`),
    ]);
    expect(walkedIndonesian).toHaveLength(23);
    expect(new Set(walkedIndonesian).size).toBe(walkedIndonesian.length);

    const walkedEnglish: string[] = [];
    cursor = null;
    do {
      const page: CoursePickerPage = await runDatabase(
        db,
        getCoursePickerPage({ cursor, query: "", language: "en" }),
      );
      walkedEnglish.push(...page.rows.map((row) => row.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(walkedEnglish).toEqual([
      "lanjut",
      ...Array.from({ length: 21 }, (_, index) => `c${String(21 - index).padStart(2, "0")}`),
      "pacs",
    ]);

    // Search matches code, nameId, and nameEn case-insensitively; LIKE wildcards stay literal.
    expect(
      await runDatabase(
        db,
        getCoursePickerPage({ cursor: null, query: "pacs262", language: "id" }),
      ),
    ).toEqual({
      rows: [
        { id: CourseId.make("pacs"), code: "PACS262", nameId: "Basis Data", nameEn: "Databases" },
      ],
      nextCursor: null,
    });
    expect(
      (
        await runDatabase(
          db,
          getCoursePickerPage({ cursor: null, query: "BASIS DATA", language: "id" }),
        )
      ).rows.map((row) => row.id),
    ).toEqual([CourseId.make("pacs"), CourseId.make("lanjut")]);
    expect(
      await runDatabase(db, getCoursePickerPage({ cursor: null, query: "%", language: "en" })),
    ).toEqual({
      rows: [],
      nextCursor: null,
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("likes and unlikes visible reviews idempotently and enforces rate limits", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values([
      { id: LecturerId.make("p"), name: "Lecturer" },
      {
        id: LecturerId.make("deleted-lecturer"),
        name: "Deleted",
        deletedAt: new Date("2026-11-01T00:00:00Z"),
      },
    ]);
    await db
      .insert(courses)
      .values({ id: CourseId.make("c"), code: "CS", nameId: "Data", nameEn: "Data" });
    await db.insert(reviews).values([
      {
        id: ReviewId.make("r"),
        lecturerId: LecturerId.make("p"),
        courseId: CourseId.make("c"),
        termLabel: "2026",
        authorName: "Anonymous",
        clarity: 5,
        support: 5,
        organization: 5,
        body: "Helpful",
      },
      {
        id: ReviewId.make("hidden"),
        lecturerId: LecturerId.make("p"),
        courseId: CourseId.make("c"),
        termLabel: "2026",
        authorName: "Anonymous",
        clarity: 5,
        support: 5,
        organization: 5,
        body: "Hidden",
        status: "hidden",
      },
      {
        id: ReviewId.make("deleted-lecturer-review"),
        lecturerId: LecturerId.make("deleted-lecturer"),
        courseId: CourseId.make("c"),
        termLabel: "2026",
        authorName: "Anonymous",
        clarity: 5,
        support: 5,
        organization: 5,
        body: "Deleted lecturer",
      },
    ]);

    const browserId = crypto.randomUUID();
    const input = { reviewId: ReviewId.make("r"), browserId, liked: true };
    const context = {
      ip: "192.0.2.1",
      secret: "test-secret-".repeat(4),
      now: 3_600_000,
      ...clearScreening,
    };

    for (const reviewId of [ReviewId.make("hidden"), ReviewId.make("deleted-lecturer-review")]) {
      expect(await setReviewLike(db, { ...input, reviewId }, context)).toEqual({
        data: null,
        error: "NOT_FOUND",
      });
    }
    expect(await setReviewLike(db, input, { ...context, ip: null })).toEqual({
      data: null,
      error: "UNAVAILABLE",
    });

    expect(await setReviewLike(db, input, context)).toEqual({
      data: { reviewId: ReviewId.make("r"), liked: true, likeCount: 1 },
      error: null,
    });
    expect(await setReviewLike(db, input, context)).toEqual({
      data: { reviewId: ReviewId.make("r"), liked: true, likeCount: 1 },
      error: null,
    });
    expect(await runDatabase(db, getBrowserReviewLikes(browserId))).toEqual([ReviewId.make("r")]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews[0]?.likeCount).toBe(1);

    await db.$client.prepare("UPDATE reviews SET status = 'hidden' WHERE id = 'r'").run();
    expect(await runDatabase(db, getBrowserReviewLikes(browserId))).toEqual([]);
    await db.$client.prepare("UPDATE reviews SET status = 'published' WHERE id = 'r'").run();

    await db.$client
      .prepare("UPDATE lecturers SET deleted_at = 1793491200000 WHERE id = 'p'")
      .run();
    expect(await runDatabase(db, getBrowserReviewLikes(browserId))).toEqual([]);
    await db.$client.prepare("UPDATE lecturers SET deleted_at = NULL WHERE id = 'p'").run();

    expect(await setReviewLike(db, { ...input, liked: false }, context)).toEqual({
      data: { reviewId: ReviewId.make("r"), liked: false, likeCount: 0 },
      error: null,
    });
    expect(await runDatabase(db, getBrowserReviewLikes(browserId))).toEqual([]);
    expect((await getLecturerReviewsPage(db, firstReviewPage)).reviews[0]?.likeCount).toBe(0);

    for (let i = 0; i < 57; i++) {
      expect((await setReviewLike(db, input, context)).error).toBeNull();
    }
    expect(await setReviewLike(db, input, context)).toEqual({
      data: null,
      error: "RATE_LIMITED",
      resetAt: 7_200_000,
    });

    // Likes use a separate bucket; exhausting them must not consume submissions.
    expect(await submitReview(db, decodeSubmission(rawInput), context)).toMatchObject({
      data: { reviewId: expect.any(String) },
      error: null,
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("paginates only published lecturer reviews in every sort order and course filter", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("p"), name: "Lecturer" });
    await db.insert(courses).values([
      { id: CourseId.make("c"), code: "CS101", nameId: "Dasar", nameEn: "Basics" },
      { id: CourseId.make("other"), code: "CS102", nameId: "Next", nameEn: "Advanced" },
    ]);
    const published = Array.from({ length: 44 }, (_, index) => ({
      id: ReviewId.make(`review-${String(index).padStart(2, "0")}`),
      lecturerId: LecturerId.make("p"),
      courseId: CourseId.make(index < 41 ? "c" : "other"),
      termLabel: "Term",
      authorName: "Student",
      clarity: 2 + (index % 3),
      support: 4,
      organization: 5,
      body: "Example review body",
      createdAt: new Date(1000 * (index % 2)),
    }));
    const [first, ...remaining] = published;
    await db.batch([
      db.insert(reviews).values(first),
      ...remaining.map((review) => db.insert(reviews).values(review)),
      db.insert(reviews).values({ ...first, id: ReviewId.make("pending"), status: "pending" }),
      db.insert(reviews).values({ ...first, id: ReviewId.make("deleted"), deletedAt: new Date() }),
    ]);

    const summary = await runDatabase(db, getLecturerDetail(LecturerId.make("p")));
    expect(summary?.lecturer.reviewCount).toBe(published.length);
    expect(summary?.lecturer.overallAverage).toBeCloseTo(
      published.reduce((sum, row) => sum + row.clarity + row.support + row.organization, 0) /
        (3 * published.length),
    );
    expect(summary?.lecturer.courses.map(({ id }) => id)).toEqual([
      CourseId.make("c"),
      CourseId.make("other"),
    ]);

    for (const order of reviewOrders) {
      for (const courseId of [null, CourseId.make("c")]) {
        const expected = published
          .filter((review) => courseId === null || review.courseId === courseId)
          .sort((left, right) => {
            const rating = left.clarity - right.clarity;
            const youngest = right.createdAt.getTime() - left.createdAt.getTime();
            const difference = order === "highest" ? -rating : order === "lowest" ? rating : 0;
            return (
              difference ||
              (order === "oldest" ? -youngest : youngest) ||
              left.id.localeCompare(right.id)
            );
          })
          .map(({ id }) => id);
        const input = { ...firstReviewPage, order, courseId };
        const first = await getLecturerReviewsPage(db, input);
        expect(first.reviews).toHaveLength(20);
        expect(first.nextCursor).not.toBeNull();
        const second = await getLecturerReviewsPage(db, { ...input, cursor: first.nextCursor });
        expect(second.reviews).toHaveLength(20);
        expect(second.nextCursor).not.toBeNull();
        const last = await getLecturerReviewsPage(db, { ...input, cursor: second.nextCursor });
        expect(last.nextCursor).toBeNull();
        expect([...first.reviews, ...second.reviews, ...last.reviews].map(({ id }) => id)).toEqual(
          expected,
        );
      }
    }
    await db.update(lecturers).set({ deletedAt: new Date() });
    expect(await getLecturerReviewsPage(db, firstReviewPage)).toEqual({
      reviews: [],
      nextCursor: null,
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

type TracedSubmissionOptions = {
  ip?: string | null;
  browserId?: string | null;
  verifyCaptcha?: boolean;
  langfuseConfig?: LangfuseConfig;
  schedule?: (promise: Promise<unknown>) => void;
  stub: FetchStub;
};

function submitReviewWithLiveTracing(
  db: Database,
  review: ReviewSubmission,
  options: TracedSubmissionOptions,
) {
  const scheduled: Promise<unknown>[] = [];
  const fetchLayer = FetchHttpClient.layer.pipe(
    Layer.provide(Layer.succeed(FetchHttpClient.Fetch, stubFetch(options.stub))),
  );
  const integrationsLayer = Layer.mergeAll(
    OmniModeration.layer(() => "openai-test-secret"),
    ReviewContextualScreening.layer(() => "groq-test-secret"),
    ModerationTracing.layer(
      () => options.langfuseConfig,
      options.schedule ??
        ((promise) => {
          scheduled.push(promise);
        }),
    ),
  ).pipe(Layer.provide(fetchLayer));
  const reviewLayer = Layer.mergeAll(
    Layer.succeed(
      Captcha,
      Captcha.of({ verify: () => Effect.succeed(options.verifyCaptcha ?? true) }),
    ),
    ReviewRateLimit.layer(() => "test-secret-".repeat(4)),
    integrationsLayer,
  );
  return runDatabaseResult(
    db,
    submitReviewEffect(review, {
      turnstileToken: "turnstile-secret-token",
      browserId: options.browserId,
    }).pipe(Effect.provideService(ClientIp, options.ip ?? null), Effect.provide(reviewLayer)),
  ).then(async (result) => {
    await Promise.all(scheduled);
    return result;
  });
}

function liveModerationStub(
  langfusePayloads: OtlpExportTraceServiceRequest[],
  langfuseResponse: () => Response | Promise<Response> = () => new Response("{}", { status: 200 }),
): FetchStub {
  return async (request) => {
    if (request.url.startsWith("https://api.openai.com/")) {
      const body = await request.json<{ input: string[] }>();
      return new Response(
        JSON.stringify({
          model: "omni-moderation-latest",
          results: body.input.map(() => ({
            flagged: false,
            categories: {
              harassment: false,
              "harassment/threatening": false,
              hate: false,
              "hate/threatening": false,
            },
            category_scores: { harassment: 0.001, hate: 0.0005 },
          })),
        }),
        { status: 200 },
      );
    }
    if (request.url.startsWith("https://api.groq.com/")) {
      return new Response(
        JSON.stringify({
          model: "qwen/qwen3.8-27b",
          choices: [{ message: { content: '{"review":"clear","chosen_name":"clear"}' } }],
          usage: { prompt_tokens: 140, completion_tokens: 10, total_tokens: 150 },
        }),
        { status: 200 },
      );
    }
    if (request.url.endsWith("/api/public/otel/v1/traces")) {
      langfusePayloads.push(await request.json<OtlpExportTraceServiceRequest>());
      return langfuseResponse();
    }
    throw new Error(`Unexpected URL in test: ${request.url}`);
  };
}

it("emits Langfuse traces only after pre-checks pass, excludes PII/IDs, and fails open", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const secretLecturerId = LecturerId.make("lecturer-secret-id");
    const secretCourseId = CourseId.make("course-secret-id");
    await db.insert(lecturers).values({ id: secretLecturerId, name: "Lecturer" });
    await db.insert(courses).values({
      id: secretCourseId,
      code: "CS101",
      nameId: "Dasar Komputer",
      nameEn: "Computer Basics",
    });

    const langfuseConfig: LangfuseConfig = {
      publicKey: "pk-lf-integration",
      secretKey: "sk-lf-integration",
      baseUrl: "https://cloud.langfuse.com",
      environment: "staging",
    };
    const payloads: OtlpExportTraceServiceRequest[] = [];
    const input = decodeSubmission({
      ...rawInput,
      lecturerId: secretLecturerId,
      courseId: secretCourseId,
    });

    // Failed pre-checks (captcha, IP, missing references, rate limit) emit zero traces.
    expect(
      await submitReviewWithLiveTracing(db, input, {
        ip: "198.51.100.42",
        browserId: "browser-secret-id",
        verifyCaptcha: false,
        langfuseConfig,
        stub: liveModerationStub(payloads),
      }),
    ).toEqual({ data: null, error: "CAPTCHA_REJECTED" });
    expect(
      await submitReviewWithLiveTracing(db, input, {
        ip: null,
        langfuseConfig,
        stub: liveModerationStub(payloads),
      }),
    ).toEqual({ data: null, error: "UNAVAILABLE" });
    expect(
      await submitReviewWithLiveTracing(
        db,
        { ...input, lecturerId: LecturerId.make("missing") },
        { ip: "198.51.100.42", langfuseConfig, stub: liveModerationStub(payloads) },
      ),
    ).toEqual({ data: null, error: "NOT_FOUND" });
    expect(payloads).toHaveLength(0);

    // Clear submission traces both omni-moderation and qwen without leaking secrets/IDs/IPs.
    const clearResult = await submitReviewWithLiveTracing(db, input, {
      ip: "198.51.100.42",
      browserId: "browser-secret-id",
      langfuseConfig,
      stub: liveModerationStub(payloads),
    });
    const clearReviewId = clearResult.data?.reviewId;
    expect(clearResult.error).toBeNull();
    expect(clearResult.data?.status).toBe("published");
    expect(typeof clearReviewId).toBe("string");
    expect(clearReviewId?.length).toBeGreaterThan(0);
    expect(payloads).toHaveLength(1);
    const clearSerialized = JSON.stringify(payloads[0]);
    expect(payloads[0].resourceSpans[0].scopeSpans[0].spans.map((s) => s.name)).toEqual([
      "lecturer-review-moderation",
      "omni-moderation",
      "qwen",
    ]);
    expect(clearSerialized).not.toContain("198.51.100.42");
    expect(clearSerialized).not.toContain("browser-secret-id");
    expect(clearSerialized).not.toContain("turnstile-secret-token");
    expect(clearSerialized).not.toContain("openai-test-secret");
    expect(clearSerialized).not.toContain("groq-test-secret");
    expect(clearSerialized).not.toContain(clearReviewId!);
    expect(clearSerialized).not.toContain(secretLecturerId);
    expect(clearSerialized).not.toContain(secretCourseId);

    // A low-rated submission is screened by both models like any other.
    const lowRatingResult = await submitReviewWithLiveTracing(
      db,
      decodeSubmission({ ...input, clarity: 2 }),
      {
        ip: "198.51.100.42",
        browserId: "browser-secret-id",
        langfuseConfig,
        stub: liveModerationStub(payloads),
      },
    );
    expect(lowRatingResult).toMatchObject({ data: { status: "published" }, error: null });
    expect(payloads).toHaveLength(2);
    expect(payloads[1].resourceSpans[0].scopeSpans[0].spans.map((s) => s.name)).toEqual([
      "lecturer-review-moderation",
      "omni-moderation",
      "qwen",
    ]);

    // Contact-details submission blocks before Omni/Qwen and redacts PII in the root trace.
    const contactResult = await submitReviewWithLiveTracing(
      db,
      decodeSubmission({ ...input, body: "Reach me at leak@example.edu or 081234567890." }),
      {
        ip: "198.51.100.42",
        browserId: "browser-secret-id",
        langfuseConfig,
        stub: liveModerationStub(payloads),
      },
    );
    expect(contactResult).toMatchObject({ data: { status: "pending" }, error: null });
    expect(payloads).toHaveLength(3);
    expect(payloads[2].resourceSpans[0].scopeSpans[0].spans.map((s) => s.name)).toEqual([
      "lecturer-review-moderation",
    ]);
    const contactSerialized = JSON.stringify(payloads[2]);
    expect(contactSerialized).not.toContain("leak@example.edu");
    expect(contactSerialized).not.toContain("081234567890");

    // Rate-limited 4th attempt for the same browser emits no trace.
    expect(
      await submitReviewWithLiveTracing(db, input, {
        ip: "198.51.100.42",
        browserId: "browser-secret-id",
        langfuseConfig,
        stub: liveModerationStub(payloads),
      }),
    ).toMatchObject({ data: null, error: "RATE_LIMITED" });
    expect(payloads).toHaveLength(3);

    // Langfuse HTTP 500 or throwing waitUntil scheduler never fails review submission.
    const failingLangfuseResult = await submitReviewWithLiveTracing(db, input, {
      ip: "198.51.100.99",
      langfuseConfig,
      schedule: () => {
        throw new Error("waitUntil rejected");
      },
      stub: liveModerationStub(payloads, () => new Response("down", { status: 500 })),
    });
    expect(failingLangfuseResult).toMatchObject({
      data: { status: "published" },
      error: null,
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);
