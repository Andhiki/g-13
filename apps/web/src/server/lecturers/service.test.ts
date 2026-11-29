import { LecturerId } from "@g13/domain/lecturers";
import { testActor } from "../actor.test-support";
import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { createTestPlatformProxy } from "@/test/database";
import { databaseRunners } from "../database.test-support";
import {
  changeLecturerLifecycle,
  createLecturer,
  inspectLecturers,
  updateLecturer,
  getLecturerDetail,
  getLecturerDirectory,
} from "./service";

it("enforces RBAC, CRUD, soft delete, restore, and public visibility for lecturers", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const { run, result } = databaseRunners(createDatabase(platform.env.DB));
    const admin = testActor("admin", "admin");
    const maintainer = testActor("maintainer", "maintainer");

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await result(inspectLecturers(actor))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(await result(createLecturer(actor, { name: "Ahmad Ashari" }))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
    }

    const first = await run(createLecturer(maintainer, { name: "Ahmad Ashari" }));
    const duplicate = await run(createLecturer(admin, { name: "Ahmad Ashari" }));
    expect(first.id).toBe(LecturerId.make("ahmad-ashari"));
    expect(duplicate.id).toBe(LecturerId.make("ahmad-ashari-2"));

    expect((await run(inspectLecturers(maintainer, 0, "active"))).counts).toEqual({
      active: 2,
      deleted: 0,
    });
    expect(
      await result(
        updateLecturer(maintainer, {
          lecturerId: first.id,
          name: "Prof. Ahmad Ashari",
        }),
      ),
    ).toEqual({ data: { lecturerId: first.id }, error: null });

    // Soft-delete hides lecturer from public directory and detail page.
    expect(
      await result(changeLecturerLifecycle(admin, { lecturerId: first.id, action: "delete" })),
    ).toEqual({ data: { lecturerId: first.id, action: "delete" }, error: null });
    expect((await run(getLecturerDirectory)).lecturers.map((row) => row.id)).toEqual([
      duplicate.id,
    ]);
    expect(await run(getLecturerDetail(first.id))).toBeNull();
    const deletedList = await run(inspectLecturers(admin, 0, "deleted"));
    expect(deletedList.rows.map((r) => r.id)).toEqual([first.id]);
    expect(deletedList.counts).toEqual({ active: 1, deleted: 1 });

    const match = await run(inspectLecturers(admin, 0, "active", "ashari-2"));
    expect(match.rows.map(({ id }) => id)).toEqual([duplicate.id]);
    expect(match.total).toBe(1);
    expect((await run(inspectLecturers(admin, 0, "deleted", "ashari-2"))).total).toBe(0);

    // Editing or deleting an already-deleted lecturer is rejected.
    expect(await result(updateLecturer(admin, { lecturerId: first.id, name: "Edited" }))).toEqual({
      data: null,
      error: "LECTURER_ACTION_UNAVAILABLE",
    });
    expect(
      await result(changeLecturerLifecycle(admin, { lecturerId: first.id, action: "delete" })),
    ).toEqual({ data: null, error: "LECTURER_ACTION_UNAVAILABLE" });

    // Restore brings lecturer back to public views.
    expect(
      await result(
        changeLecturerLifecycle(maintainer, { lecturerId: first.id, action: "restore" }),
      ),
    ).toEqual({ data: { lecturerId: first.id, action: "restore" }, error: null });
    expect((await run(getLecturerDetail(first.id)))?.lecturer).toMatchObject({
      id: first.id,
      name: "Prof. Ahmad Ashari",
    });
    expect(
      await result(
        changeLecturerLifecycle(maintainer, { lecturerId: first.id, action: "restore" }),
      ),
    ).toEqual({ data: null, error: "LECTURER_ACTION_UNAVAILABLE" });
  } finally {
    await platform.dispose();
  }
}, 30_000);
