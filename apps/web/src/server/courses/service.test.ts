import { CourseId } from "@g13/domain/courses";
import { testActor } from "../actor.test-support";
import { expect, it } from "bun:test";
import { runDatabase, runDatabaseResult } from "../database.test-support";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { getCoursePickerPage } from "../reviews/repository";
import { createTestPlatformProxy } from "@/test/database";
import { changeCourseLifecycle, createCourse, inspectCourses, updateCourse } from "./service";

it("enforces RBAC, CRUD, soft delete, restore, and public visibility for courses", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const admin = testActor("admin", "admin");
    const maintainer = testActor("maintainer", "maintainer");

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await runDatabaseResult(db, inspectCourses(actor))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await runDatabaseResult(
          db,
          createCourse(actor, { code: "CS101", nameId: "Dasar", nameEn: "Basics" }),
        ),
      ).toEqual({ data: null, error: "FORBIDDEN" });
    }

    const first = await runDatabase(
      db,
      createCourse(maintainer, {
        code: "PACS262301",
        nameId: "Basis Data",
        nameEn: "Database",
      }),
    );
    const second = await runDatabase(
      db,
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
      await runDatabaseResult(
        db,
        createCourse(admin, {
          code: "PACS262301",
          nameId: "Duplikat",
          nameEn: "Duplicate",
        }),
      ),
    ).toEqual({ data: null, error: "CONFLICT" });

    expect((await runDatabase(db, inspectCourses(maintainer, 0, "active"))).hasRows).toEqual({
      active: true,
      deleted: false,
    });
    expect(
      await runDatabaseResult(
        db,
        updateCourse(maintainer, {
          courseId: first.id,
          nameId: "Basis Data I",
          nameEn: "Database I",
        }),
      ),
    ).toEqual({ data: { courseId: first.id }, error: null });

    // Soft-delete hides the course from the public course picker and moves it to the deleted tab.
    const pickerIds = async () =>
      (await runDatabase(db, getCoursePickerPage({ cursor: null, query: "", language: "id" }))).rows
        .map((row) => row.id)
        .sort();
    expect(
      await runDatabaseResult(
        db,
        changeCourseLifecycle(admin, { courseId: first.id, action: "delete" }),
      ),
    ).toEqual({ data: { courseId: first.id, action: "delete" }, error: null });
    expect(await pickerIds()).toEqual([second.id]);
    const deletedList = await runDatabase(db, inspectCourses(admin, 0, "deleted"));
    expect(deletedList.rows.map((r) => r.id)).toEqual([first.id]);
    expect(deletedList.hasRows).toEqual({ active: true, deleted: true });

    // Editing or deleting an already-deleted course is rejected.
    expect(
      await runDatabaseResult(
        db,
        updateCourse(admin, {
          courseId: first.id,
          nameId: "X",
          nameEn: "X",
        }),
      ),
    ).toEqual({ data: null, error: "CONFLICT" });
    expect(
      await runDatabaseResult(
        db,
        changeCourseLifecycle(admin, { courseId: first.id, action: "delete" }),
      ),
    ).toEqual({ data: null, error: "CONFLICT" });

    // Restore brings it back to active and to the public course picker.
    expect(
      await runDatabaseResult(
        db,
        changeCourseLifecycle(maintainer, { courseId: first.id, action: "restore" }),
      ),
    ).toEqual({ data: { courseId: first.id, action: "restore" }, error: null });
    expect(await pickerIds()).toEqual([first.id, second.id].sort());
    expect(
      await runDatabaseResult(
        db,
        changeCourseLifecycle(maintainer, { courseId: first.id, action: "restore" }),
      ),
    ).toEqual({ data: null, error: "CONFLICT" });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("answers a conflict when two moderators add the same course code at once", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const admin = testActor("admin", "admin");
    const course = { code: "CS101", nameId: "Dasar", nameEn: "Basics" };
    const results = await Promise.all([
      runDatabaseResult(db, createCourse(admin, course)),
      runDatabaseResult(db, createCourse(admin, course)),
    ]);
    expect(new Set(results.map((result) => result.error))).toEqual(new Set(["CONFLICT", null]));
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("filters the entire course catalog before paging and keeps status totals", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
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
    const firstPage = await runDatabase(db, inspectCourses(admin));
    expect(firstPage.rows.slice(0, 50).some((row) => row.id === "CS151")).toBe(false);
    // 53 active courses: a full page still has more behind it.
    expect(firstPage.hasNext).toBe(true);
    const search = await runDatabase(db, inspectCourses(admin, 0, "active", "BASIS DATA 100%"));
    expect(search.rows.map(({ id }) => id)).toEqual([
      CourseId.make("CS151"),
      CourseId.make("CS152"),
    ]);
    expect(search.hasNext).toBe(false);
    expect(search.hasRows).toEqual({ active: true, deleted: true });
    const pageTwo = await runDatabase(db, inspectCourses(admin, 50, "active", "CS"));
    expect(pageTwo.rows.map(({ id }) => id)).toEqual([
      CourseId.make("CS150"),
      CourseId.make("CS151"),
      CourseId.make("CS152"),
    ]);
    expect(pageTwo.hasNext).toBe(false);
    const deleted = await runDatabase(
      db,
      inspectCourses(admin, 0, "deleted", "database systems Édition"),
    );
    expect(deleted.rows.map(({ id }) => id)).toEqual([CourseId.make("CS153")]);
    expect(deleted.hasNext).toBe(false);
    const none = await runDatabase(db, inspectCourses(admin, 0, "active", "_"));
    expect(none.rows).toHaveLength(0);
    expect(none.hasNext).toBe(false);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("finds a course in the public picker by a name longer than 50 bytes", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const nameId = "Perkembangan Terbaru Penelitian Sistem Komputer dan Jaringan";
    await db
      .insert(courses)
      .values({ id: CourseId.make("CS1"), code: "CS1", nameId, nameEn: "100% Research_Trends" });
    const search = async (query: string) =>
      (
        await runDatabase(db, getCoursePickerPage({ cursor: null, query, language: "id" }))
      ).rows.map((row) => row.id);
    expect(await search(nameId.toUpperCase())).toEqual([CourseId.make("CS1")]);
    // `%` and `_` are ordinary characters in a search.
    expect(await search("100% research_")).toEqual([CourseId.make("CS1")]);
    expect(await search("100_")).toEqual([]);
  } finally {
    await platform.dispose();
  }
}, 30_000);
