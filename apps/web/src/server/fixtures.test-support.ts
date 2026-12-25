import type { authUser } from "@g13/db/schema/auth";
import type { reviews } from "@g13/db/schema/lecturer-reviews";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { UserId } from "@g13/domain/users";
import type { UserRole } from "@g13/domain/users";

type AuthUserInsert = typeof authUser.$inferInsert;
type ReviewInsert = typeof reviews.$inferInsert;

/** Builds an `auth_user` insert row with sensible defaults. */
export function makeAuthUser(
  id: string,
  overrides: Omit<Partial<AuthUserInsert>, "id" | "role"> & { role?: UserRole } = {},
): AuthUserInsert {
  const now = overrides.createdAt ?? new Date(0);
  return {
    id: UserId.make(id),
    name: id,
    email: `${id}@example.test`,
    role: "user",
    createdAt: now,
    updatedAt: overrides.updatedAt ?? now,
    ...overrides,
  };
}

/** Builds a `reviews` insert row with sensible defaults. */
export function makeReviewRow(
  overrides: Omit<Partial<ReviewInsert>, "id" | "lecturerId" | "courseId"> & {
    id: string;
    lecturerId: string;
    courseId: string;
  },
): ReviewInsert {
  const { id, lecturerId, courseId, ...rest } = overrides;
  return {
    id: ReviewId.make(id),
    lecturerId: LecturerId.make(lecturerId),
    courseId: CourseId.make(courseId),
    termLabel: "2025/2026 Ganjil",
    authorName: "Anonymous",
    clarity: 4,
    support: 4,
    organization: 4,
    body: "A sufficiently long review body for the fixture.",
    status: "published",
    ...rest,
  };
}
