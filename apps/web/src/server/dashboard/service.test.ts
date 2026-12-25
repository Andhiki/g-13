import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { UserId } from "@g13/domain/users";
import { expect, it } from "bun:test";
import { Effect } from "effect";
import { authUser } from "@g13/db/schema/auth";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { nonModeratorRoles } from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import { makeAuthUser, makeReviewRow } from "../fixtures.test-support";
import { inspectDashboardHome } from "./service";

const now = Date.UTC(2026, 10, 28);

function review(id: string, status: "pending" | "published", createdAt: number) {
  return makeReviewRow({
    id,
    lecturerId: "lecturer",
    courseId: "course",
    termLabel: "2026",
    body: `Review ${id}`,
    status,
    createdAt: new Date(createdAt),
  });
}

it("lists the newest pending reviews and shows access requests only to admins", () =>
  withTestDatabase(async (db, { run }) => {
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
    await db.insert(authUser).values([
      makeAuthUser("admin", { role: "admin", createdAt: new Date(now + 10) }),
      makeAuthUser("maintainer", { role: "maintainer", createdAt: new Date(now + 10) }),
      ...Array.from({ length: 6 }, (_, index) =>
        makeAuthUser(`applicant-${index}`, {
          name: `Applicant ${5 - index}`,
          createdAt: new Date(now - index),
        }),
      ),
    ]);

    const inspect = (role: string | null | undefined) =>
      run(
        inspectDashboardHome({ role }).pipe(
          Effect.catchTag("Forbidden", () => Effect.succeed(null)),
        ),
      );
    for (const role of [...nonModeratorRoles, "moderator"]) {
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
  }));
