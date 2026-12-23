import { expect, it } from "bun:test";
import { sql } from "drizzle-orm";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { createTestPlatformProxy } from "@/test/database";
import { testActor } from "../actor.test-support";
import { listTable } from "../database";
import { databaseRunners } from "../database.test-support";
import { getLecturerDetail } from "../lecturers/service";
import {
  inspectCourseLecturers,
  inspectLecturerCourses,
  setCourseLecturers,
  setLecturerCourses,
} from "./service";

it("links lecturers and courses from either side and keeps links to deleted records", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const ana = LecturerId.make("ana");
    const budi = LecturerId.make("budi");
    const gone = LecturerId.make("gone");
    const database = CourseId.make("DB");
    const networks = CourseId.make("NET");
    const retired = CourseId.make("OLD");
    await db.batch([
      db.insert(lecturers).values([
        { id: ana, name: "Ana" },
        { id: budi, name: "Budi" },
        { id: gone, name: "Gone", deletedAt: new Date(0) },
      ]),
      db.insert(courses).values([
        { id: database, code: "DB", nameId: "Basis Data", nameEn: "Database" },
        { id: networks, code: "NET", nameId: "Jaringan", nameEn: "Networks" },
        { id: retired, code: "OLD", nameId: "Lama", nameEn: "Old", deletedAt: new Date(0) },
      ]),
      db.insert(lecturerCourses).values([
        { lecturerId: gone, courseId: database },
        { lecturerId: ana, courseId: retired },
      ]),
    ]);
    const { run, result } = databaseRunners(db);
    const moderator = testActor("maintainer", "maintainer");

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await result(inspectCourseLecturers(actor, database))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await result(setCourseLecturers(actor, { courseId: database, lecturerIds: [] })),
      ).toEqual({ data: null, error: "FORBIDDEN" });
    }

    await run(setCourseLecturers(moderator, { courseId: database, lecturerIds: [budi, ana, ana] }));
    expect(await run(inspectCourseLecturers(moderator, database))).toEqual([
      { id: ana, name: "Ana" },
      { id: budi, name: "Budi" },
    ]);

    // The other side sees and edits the same relation.
    await run(setLecturerCourses(moderator, { lecturerId: ana, courseIds: [networks] }));
    expect(await run(inspectLecturerCourses(moderator, ana))).toEqual([
      { id: networks, code: "NET", nameId: "Jaringan" },
    ]);
    expect(await run(inspectCourseLecturers(moderator, database))).toEqual([
      { id: budi, name: "Budi" },
    ]);

    // The lecturer's public page lists what moderators linked, not what reviews mention, and
    // hides deleted courses.
    expect((await run(getLecturerDetail(ana)))?.lecturer.taughtCourses).toEqual([
      { id: networks, code: "NET", nameId: "Jaringan", nameEn: "Networks" },
    ]);

    await run(setCourseLecturers(moderator, { courseId: database, lecturerIds: [] }));
    expect(await run(inspectCourseLecturers(moderator, database))).toEqual([]);

    // Hidden links to deleted records survive edits, so a restore brings them back.
    expect(
      (await db.select().from(lecturerCourses))
        .map((link) => `${link.lecturerId}/${link.courseId}`)
        .sort(),
    ).toEqual(["ana/NET", "ana/OLD", "gone/DB"]);

    // Deleted or unknown records cannot be linked or edited.
    const conflict = { data: null, error: "CONFLICT" };
    expect(
      await result(setCourseLecturers(moderator, { courseId: database, lecturerIds: [gone] })),
    ).toEqual(conflict);
    expect(
      await result(setCourseLecturers(moderator, { courseId: retired, lecturerIds: [ana] })),
    ).toEqual(conflict);
    expect(
      await result(
        setLecturerCourses(moderator, { lecturerId: ana, courseIds: [CourseId.make("MISSING")] }),
      ),
    ).toEqual(conflict);
    expect(
      await result(setLecturerCourses(moderator, { lecturerId: gone, courseIds: [] })),
    ).toEqual(conflict);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("saves as many links as the input allows, past D1's 100-parameter limit", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const lecturerIds = Array.from({ length: 200 }, (_, index) => LecturerId.make(`l-${index}`));
    const courseIds = Array.from({ length: 500 }, (_, index) => CourseId.make(`c-${index}`));
    await db.batch([
      db.insert(lecturers).select(sql`select value, value, null from ${listTable(lecturerIds)}`),
      db
        .insert(courses)
        .select(sql`select value, value, value, value, null from ${listTable(courseIds)}`),
    ]);
    const { run } = databaseRunners(db);
    const moderator = testActor("maintainer", "maintainer");
    const [lecturerId] = lecturerIds;
    const [courseId] = courseIds;

    await run(setCourseLecturers(moderator, { courseId, lecturerIds }));
    expect(await run(inspectCourseLecturers(moderator, courseId))).toHaveLength(200);
    await run(setLecturerCourses(moderator, { lecturerId, courseIds }));
    expect(await run(inspectLecturerCourses(moderator, lecturerId))).toHaveLength(500);

    // Replacing the set still drops what is no longer listed.
    await run(setLecturerCourses(moderator, { lecturerId, courseIds: courseIds.slice(0, 120) }));
    expect(await run(inspectLecturerCourses(moderator, lecturerId))).toHaveLength(120);
  } finally {
    await platform.dispose();
  }
}, 30_000);
