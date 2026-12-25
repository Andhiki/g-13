import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { asc } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { expect, it } from "bun:test";
import { canModerate } from "@g13/auth";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { nonModeratorRoles } from "../actor.test-support";
import { adminCourseSearchColumns, selectAdminCourseRows } from "../courses/repository";
import { withTestDatabase } from "../database.test-support";
import type { TestDatabase } from "../database.test-support";
import { makeReviewRow } from "../fixtures.test-support";
import { ADMIN_PAGE_SIZE } from "./pagination";
import { hasTableRows, loadAdminList, softDeleteCondition, softDeleteStatuses } from "./list";

type Page = { offset: number; status: "active" | "deleted"; query?: string };
type Actor = { role?: string | null };

/** A spec whose queries stay unexecuted, the way a feature hands them over. */
function courseList() {
  return {
    canView: canModerate,
    statuses: softDeleteStatuses,
    statusCondition: softDeleteCondition(courses.deletedAt),
    searchColumns: [courses.code, courses.nameEn],
    rows: (db: TestDatabase, where: SQL | undefined, page: { limit: number; offset: number }) =>
      db
        .select({ id: courses.id })
        .from(courses)
        .where(where)
        .orderBy(asc(courses.id))
        .limit(page.limit)
        .offset(page.offset),
    hasRows: (db: TestDatabase, where: SQL | undefined) =>
      db.select({ present: courses.id }).from(courses).where(where).limit(1),
  };
}

it(
  "pages by one extra row, dots the non-empty tabs, and never counts",
  () =>
    withTestDatabase(async (db, { run, result }) => {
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
      const load = (page: Page, actor: Actor = admin) => run(loadAdminList(list, actor, page));

      const first = await load({ offset: 0, status: "active" });
      expect(first.rows).toHaveLength(ADMIN_PAGE_SIZE);
      // Both tabs hold rows; the dot does not say how many.
      expect(first.hasRows).toEqual({ active: true, deleted: true });
      // A full page means there is another one behind it.
      expect(first.hasNext).toBe(true);

      const second = await load({ offset: ADMIN_PAGE_SIZE, status: "active" });
      expect(second.rows.map(({ id }) => id)).toEqual(
        active.slice(ADMIN_PAGE_SIZE).map(({ id }) => id),
      );
      expect(second.hasNext).toBe(false);

      // Tab dots ignore the search; the rows and paging follow it.
      const searched = await load({ offset: 0, status: "active", query: " algebra " });
      expect(searched.hasRows).toEqual({ active: true, deleted: true });
      expect(searched.rows.every(({ id }) => Number(id.slice(1)) % 2 === 1)).toBe(true);
      expect(searched.hasNext).toBe(false);

      const deleted = await load({ offset: 0, status: "deleted", query: "algebra" });
      expect(deleted.rows.map(({ id }) => id)).toEqual([CourseId.make("D1")]);
      expect(deleted.hasNext).toBe(false);

      const none = await load({ offset: 0, status: "active", query: "zz" });
      expect(none).toMatchObject({ rows: [], hasNext: false });

      for (const role of nonModeratorRoles) {
        expect(
          await result(loadAdminList(list, { role }, { offset: 0, status: "active" })),
        ).toMatchObject({ error: "FORBIDDEN" });
      }
    }),
  30_000,
);

it(
  "a tab with nothing in it gets no dot",
  () =>
    withTestDatabase(async (db, { run }) => {
      await db.insert(courses).values({
        id: CourseId.make("A1"),
        code: "A1",
        nameId: "Aljabar",
        nameEn: "Algebra",
      });

      const page = await run(
        loadAdminList(courseList(), { role: "admin" }, { offset: 0, status: "active" }),
      );
      // Active holds the course; deleted holds nothing at all.
      expect(page.hasRows).toEqual({ active: true, deleted: false });
    }),
  30_000,
);

it(
  "keeps a row's review count correct when the page shares a batch with probes",
  () =>
    // The real courses spec selects `count(reviews.id)` beside plain columns.
    // That aggregate column had no coverage, and it now travels in the same batch
    // as the tab probes, so this pins its value.
    withTestDatabase(async (db, { run }) => {
      await db.insert(courses).values({
        id: CourseId.make("C1"),
        code: "IF1",
        nameId: "Satu",
        nameEn: "One",
      });
      await db.insert(lecturers).values({ id: LecturerId.make("L1"), name: "Lec" });
      await db.insert(reviews).values([
        makeReviewRow({
          id: "R1",
          lecturerId: "L1",
          courseId: "C1",
          termLabel: "2024/2025 Ganjil",
          authorName: "Anon",
        }),
      ]);

      const page = await run(
        loadAdminList(
          {
            canView: canModerate,
            statuses: softDeleteStatuses,
            statusCondition: softDeleteCondition(courses.deletedAt),
            searchColumns: adminCourseSearchColumns,
            rows: selectAdminCourseRows,
            hasRows: hasTableRows(courses),
          },
          { role: "admin" },
          { offset: 0, status: "active" },
        ),
      );

      expect(page.rows).toHaveLength(1);
      expect(page.rows[0]).toMatchObject({ id: CourseId.make("C1"), reviewCount: 1 });
      expect(page.hasRows).toEqual({ active: true, deleted: false });
      expect(page.hasNext).toBe(false);
    }),
  30_000,
);
