import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { UserId } from "@g13/domain/users";
import type { UserRole } from "@g13/domain/users";
import { expect, it } from "bun:test";
import { Effect } from "effect";
import { createDatabase } from "@g13/db/client";
import { authUser } from "@g13/db/schema/auth";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { createTestPlatformProxy } from "@/test/database";
import { runDatabase } from "../database.test-support";
import { inspectDashboardHome } from "./service";

const now = Date.UTC(2026, 10, 28);

function review(id: string, status: "pending" | "published", createdAt: number) {
  return {
    id: ReviewId.make(id),
    lecturerId: LecturerId.make("lecturer"),
    courseId: CourseId.make("course"),
    termLabel: "2026",
    authorName: "Anonymous",
    clarity: 4,
    support: 4,
    organization: 4,
    body: `Review ${id}`,
    status,
    createdAt: new Date(createdAt),
  };
}

function user(id: string, role: UserRole, createdAt: number, name = id) {
  return {
    id: UserId.make(id),
    name,
    email: `${id}@example.com`,
    role,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
  };
}

it("lists the newest pending reviews and shows access requests only to admins", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(lecturers).values({ id: LecturerId.make("lecturer"), name: "Lecturer" });
    await db
      .insert(courses)
      .values({ id: CourseId.make("course"), code: "CS", nameId: "Data", nameEn: "Data" });
    await db
      .insert(reviews)
      .values([
        ...Array.from({ length: 6 }, (_, index) =>
          review(`pending-${index}`, "pending", now - index),
        ),
        review("published", "published", now),
        { ...review("deleted", "pending", now + 1), deletedAt: new Date(now) },
      ]);
    await db
      .insert(authUser)
      .values([
        user("admin", "admin", now + 10),
        user("maintainer", "maintainer", now + 10),
        ...Array.from({ length: 6 }, (_, index) =>
          user(`applicant-${index}`, "user", now - index, `Applicant ${5 - index}`),
        ),
      ]);

    const inspect = (role: string | null | undefined) =>
      runDatabase(
        db,
        inspectDashboardHome({ role }).pipe(
          Effect.catchTag("Forbidden", () => Effect.succeed(null)),
        ),
      );
    for (const role of [undefined, null, "user", "moderator"]) {
      expect(await inspect(role)).toBeNull();
    }

    const maintainerHome = await inspect("maintainer");
    expect(maintainerHome?.pendingReviews.total).toBe(6);
    expect(maintainerHome?.pendingReviews.rows.map((row) => row.id)).toEqual([
      ReviewId.make("pending-0"),
      ReviewId.make("pending-1"),
      ReviewId.make("pending-2"),
      ReviewId.make("pending-3"),
      ReviewId.make("pending-4"),
    ]);
    expect(maintainerHome?.accessRequests).toBeNull();

    const adminHome = await inspect("admin");
    expect(adminHome?.accessRequests?.total).toBe(6);
    expect(adminHome?.accessRequests?.rows.map((row) => row.id)).toEqual([
      UserId.make("applicant-0"),
      UserId.make("applicant-1"),
      UserId.make("applicant-2"),
      UserId.make("applicant-3"),
      UserId.make("applicant-4"),
    ]);
  } finally {
    await platform.dispose();
  }
});
