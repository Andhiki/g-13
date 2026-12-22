import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { asc } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { expect, it } from "bun:test";
import { canModerate } from "@g13/auth";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { createTestPlatformProxy } from "@/test/database";
import {
  adminCourseSearchColumns,
  hasAdminCourseRows,
  selectAdminCourseRows,
} from "../courses/repository";
import { runDatabase } from "../database.test-support";
import { ADMIN_PAGE_SIZE } from "./pagination";
import { loadAdminList, softDeleteCondition, softDeleteStatuses } from "./list";

type Database = ReturnType<typeof createDatabase>;
type Page = { offset: number; status: "active" | "deleted"; query?: string };
type Actor = { role?: string | null };

/** A spec whose queries stay unexecuted, the way a feature hands them over. */
function courseList() {
  return {
    canView: canModerate,
    statuses: softDeleteStatuses,
    statusCondition: softDeleteCondition(courses.deletedAt),
    searchColumns: [courses.code, courses.nameEn],
    rows: (db: Database, where: SQL | undefined, page: { limit: number; offset: number }) =>
      db
        .select({ id: courses.id })
        .from(courses)
        .where(where)
        .orderBy(asc(courses.id))
        .limit(page.limit)
        .offset(page.offset),
    hasRows: (db: Database, where: SQL | undefined) =>
      db.select({ present: courses.id }).from(courses).where(where).limit(1),
  };
}

it("pages by one extra row, dots the non-empty tabs, and never counts", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const active = Array.from({ length: ADMIN_PAGE_SIZE + 2 }, (_, index) => ({
      id: CourseId.make(`A${String(index).padStart(3, "0")}`),
      code: `A${String(index).padStart(3, "0")}`,
      nameId: "Aljabar",
      nameEn: index % 2 ? "Algebra" : "Geometry",
    }));
    // D1 caps bound parameters per statement, so insert in chunks.
    for (let index = 0; index < active.length; index += 20) {
      await db.insert(courses).values(active.slice(index, index + 20));
    }
    await db.insert(courses).values({
      id: CourseId.make("D1"),
      code: "D1",
      nameId: "Lama",
      nameEn: "Algebra",
      deletedAt: new Date(),
    });
    const admin: Actor = { role: "admin" };
    const list = courseList();
    const load = (page: Page, actor: Actor = admin) =>
      runDatabase(db, loadAdminList(list, actor, page));

    const first = await load({ offset: 0, status: "active" });
    expect(first?.rows).toHaveLength(ADMIN_PAGE_SIZE);
    // Both tabs hold rows; the dot does not say how many.
    expect(first?.hasRows).toEqual({ active: true, deleted: true });
    // A full page means there is another one behind it.
    expect(first?.hasNext).toBe(true);

    const second = await load({ offset: ADMIN_PAGE_SIZE, status: "active" });
    expect(second?.rows.map(({ id }) => id)).toEqual(
      active.slice(ADMIN_PAGE_SIZE).map(({ id }) => id),
    );
    expect(second?.hasNext).toBe(false);

    // Tab dots ignore the search; the rows and paging follow it.
    const searched = await load({ offset: 0, status: "active", query: " algebra " });
    expect(searched?.hasRows).toEqual({ active: true, deleted: true });
    expect(searched?.rows.every(({ id }) => Number(id.slice(1)) % 2 === 1)).toBe(true);
    expect(searched?.hasNext).toBe(false);

    const deleted = await load({ offset: 0, status: "deleted", query: "algebra" });
    expect(deleted?.rows.map(({ id }) => id)).toEqual([CourseId.make("D1")]);
    expect(deleted?.hasNext).toBe(false);

    const none = await load({ offset: 0, status: "active", query: "zz" });
    expect(none).toMatchObject({ rows: [], hasNext: false });

    for (const role of [undefined, null, "user"]) {
      expect(await load({ offset: 0, status: "active" }, { role })).toBeNull();
    }
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("a tab with nothing in it gets no dot", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(courses).values({
      id: CourseId.make("A1"),
      code: "A1",
      nameId: "Aljabar",
      nameEn: "Algebra",
    });
    const list = courseList();

    const page = await runDatabase(
      db,
      loadAdminList(list, { role: "admin" }, { offset: 0, status: "active" }),
    );
    // Active holds the course; deleted holds nothing at all.
    expect(page?.hasRows).toEqual({ active: true, deleted: false });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("keeps a row's review count correct when the page shares a batch with probes", async () => {
  // The real courses spec selects `count(reviews.id)` beside plain columns.
  // That aggregate column had no coverage, and it now travels in the same batch
  // as the tab probes, so this pins its value.
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(courses).values({
      id: CourseId.make("C1"),
      code: "IF1",
      nameId: "Satu",
      nameEn: "One",
    });
    await db.insert(lecturers).values({ id: LecturerId.make("L1"), name: "Lec" });
    await db.insert(reviews).values([
      {
        id: ReviewId.make("R1"),
        lecturerId: LecturerId.make("L1"),
        courseId: CourseId.make("C1"),
        termLabel: "2024/2025 Ganjil",
        authorName: "Anon",
        clarity: 4,
        support: 4,
        organization: 4,
        body: "A sufficiently long review body for the fixture.",
        status: "published",
      },
    ]);

    const page = await runDatabase(
      db,
      loadAdminList(
        {
          canView: canModerate,
          statuses: softDeleteStatuses,
          statusCondition: softDeleteCondition(courses.deletedAt),
          searchColumns: adminCourseSearchColumns,
          rows: selectAdminCourseRows,
          hasRows: hasAdminCourseRows,
        },
        { role: "admin" },
        { offset: 0, status: "active" },
      ),
    );

    expect(page?.rows).toHaveLength(1);
    expect(page?.rows[0]).toMatchObject({ id: CourseId.make("C1"), reviewCount: 1 });
    expect(page?.hasRows).toEqual({ active: true, deleted: false });
    expect(page?.hasNext).toBe(false);
  } finally {
    await platform.dispose();
  }
}, 30_000);
