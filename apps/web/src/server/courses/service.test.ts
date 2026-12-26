import { CourseId } from "@g13/domain/courses";
import { expect, it } from "bun:test";
import { courses } from "@g13/db/schema/courses";
import {
  errorResult,
  expectForbiddenForRoles,
  nonModeratorRoles,
  testActor,
} from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import { getCoursePickerPage } from "../reviews/repository";
import { changeCourseLifecycle, createCourse, inspectCourses, updateCourse } from "./service";

it(
  "enforces RBAC, CRUD, soft delete, restore, and public visibility for courses",
  () =>
    withTestDatabase(async (_db, { run, result }) => {
      const admin = testActor("admin", "admin");
      const maintainer = testActor("maintainer", "maintainer");

      await expectForbiddenForRoles(
        nonModeratorRoles,
        (actor) => result(inspectCourses(actor)),
        (actor) =>
          result(createCourse(actor, { code: "CS101", nameId: "Dasar", nameEn: "Basics" })),
      );

      const first = await run(
        createCourse(maintainer, {
          code: "PACS262301",
          nameId: "Basis Data",
          nameEn: "Database",
        }),
      );
      const second = await run(
        createCourse(admin, {
          code: "PACS262302",
          nameId: "Basis Data Lanjut",
          nameEn: "Advanced Database",
        }),
      );
      expect(first.id).toBe(CourseId.make("PACS262301"));
      expect(second.id).toBe(CourseId.make("PACS262302"));

      // The code is the identity now, so a duplicate is rejected instead of getting a suffix.
      expect(
        await result(
          createCourse(admin, {
            code: "PACS262301",
            nameId: "Duplikat",
            nameEn: "Duplicate",
          }),
        ),
      ).toEqual(errorResult("CONFLICT"));

      expect((await run(inspectCourses(maintainer, 0, "active"))).hasRows).toEqual({
        active: true,
        deleted: false,
      });
      expect(
        await result(
          updateCourse(maintainer, {
            courseId: first.id,
            nameId: "Basis Data I",
            nameEn: "Database I",
          }),
        ),
      ).toEqual({ data: { courseId: first.id }, error: null });

      // Soft-delete hides the course from the public course picker and moves it to the deleted tab.
      const pickerIds = async () =>
        (await run(getCoursePickerPage({ cursor: null, query: "", language: "id" }))).rows
          .map((row) => row.id)
          .sort();
      expect(
        await result(changeCourseLifecycle(admin, { courseId: first.id, action: "delete" })),
      ).toEqual({ data: { courseId: first.id, action: "delete" }, error: null });
      expect(await pickerIds()).toEqual([second.id]);
      const deletedList = await run(inspectCourses(admin, 0, "deleted"));
      expect(deletedList.rows.map((r) => r.id)).toEqual([first.id]);
      expect(deletedList.hasRows).toEqual({ active: true, deleted: true });

      // Editing or deleting an already-deleted course is rejected.
      expect(
        await result(
          updateCourse(admin, {
            courseId: first.id,
            nameId: "X",
            nameEn: "X",
          }),
        ),
      ).toEqual(errorResult("CONFLICT"));
      expect(
        await result(changeCourseLifecycle(admin, { courseId: first.id, action: "delete" })),
      ).toEqual(errorResult("CONFLICT"));

      // Restore brings it back to active and to the public course picker.
      expect(
        await result(changeCourseLifecycle(maintainer, { courseId: first.id, action: "restore" })),
      ).toEqual({ data: { courseId: first.id, action: "restore" }, error: null });
      expect(await pickerIds()).toEqual([first.id, second.id].sort());
      expect(
        await result(changeCourseLifecycle(maintainer, { courseId: first.id, action: "restore" })),
      ).toEqual(errorResult("CONFLICT"));
    }),
  30_000,
);

it(
  "answers a conflict when two moderators add the same course code at once",
  () =>
    withTestDatabase(async (_db, { result }) => {
      const admin = testActor("admin", "admin");
      const course = { code: "CS101", nameId: "Dasar", nameEn: "Basics" };
      const results = await Promise.all([
        result(createCourse(admin, course)),
        result(createCourse(admin, course)),
      ]);
      expect(new Set(results.map((entry) => entry.error))).toEqual(new Set(["CONFLICT", null]));
    }),
  30_000,
);

it(
  "filters the entire course catalog before paging and keeps status totals",
  () =>
    withTestDatabase(async (db, { run }) => {
      const admin = testActor("admin", "admin");
      const inserts = Array.from({ length: 54 }, (_, index) => {
        const code = `CS${100 + index}`;
        return db.insert(courses).values({
          id: CourseId.make(code),
          code,
          nameId: index > 50 ? "Basis Data 100%" : "Algoritma",
          nameEn: index > 50 ? "Database Systems Édition" : "Algorithms",
          deletedAt: index === 53 ? new Date() : null,
        });
      });
      await db.batch([inserts[0], ...inserts.slice(1)]);
      const firstPage = await run(inspectCourses(admin));
      expect(firstPage.rows.slice(0, 50).some((row) => row.id === "CS151")).toBe(false);
      // 53 active courses: a full page still has more behind it.
      expect(firstPage.hasNext).toBe(true);
      const search = await run(inspectCourses(admin, 0, "active", "BASIS DATA 100%"));
      expect(search.rows.map(({ id }) => id)).toEqual([
        CourseId.make("CS151"),
        CourseId.make("CS152"),
      ]);
      expect(search.hasNext).toBe(false);
      expect(search.hasRows).toEqual({ active: true, deleted: true });
      const pageTwo = await run(inspectCourses(admin, 50, "active", "CS"));
      expect(pageTwo.rows.map(({ id }) => id)).toEqual([
        CourseId.make("CS150"),
        CourseId.make("CS151"),
        CourseId.make("CS152"),
      ]);
      expect(pageTwo.hasNext).toBe(false);
      const deleted = await run(inspectCourses(admin, 0, "deleted", "database systems Édition"));
      expect(deleted.rows.map(({ id }) => id)).toEqual([CourseId.make("CS153")]);
      expect(deleted.hasNext).toBe(false);
      const none = await run(inspectCourses(admin, 0, "active", "_"));
      expect(none.rows).toHaveLength(0);
      expect(none.hasNext).toBe(false);
    }),
  30_000,
);

it(
  "finds a course in the public picker by a name longer than 50 bytes",
  () =>
    withTestDatabase(async (db, { run }) => {
      const nameId = "Perkembangan Terbaru Penelitian Sistem Komputer dan Jaringan";
      await db
        .insert(courses)
        .values({ id: CourseId.make("CS1"), code: "CS1", nameId, nameEn: "100% Research_Trends" });
      const search = async (query: string) =>
        (await run(getCoursePickerPage({ cursor: null, query, language: "id" }))).rows.map(
          (row) => row.id,
        );
      expect(await search(nameId.toUpperCase())).toEqual([CourseId.make("CS1")]);
      // `%` and `_` are ordinary characters in a search.
      expect(await search("100% research_")).toEqual([CourseId.make("CS1")]);
      expect(await search("100_")).toEqual([]);
    }),
  30_000,
);
