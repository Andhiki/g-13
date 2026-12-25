import { LecturerId } from "@g13/domain/lecturers";
import { expect, it } from "bun:test";
import {
  errorResult,
  expectForbiddenForRoles,
  nonModeratorRoles,
  testActor,
} from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import {
  changeLecturerLifecycle,
  createLecturer,
  inspectLecturers,
  updateLecturer,
  getLecturerDetail,
  getLecturerDirectory,
} from "./service";

it(
  "enforces RBAC, CRUD, soft delete, restore, and public visibility for lecturers",
  () =>
    withTestDatabase(async (_db, { run, result }) => {
      const admin = testActor("admin", "admin");
      const maintainer = testActor("maintainer", "maintainer");

      await expectForbiddenForRoles(
        nonModeratorRoles,
        (actor) => result(inspectLecturers(actor)),
        (actor) => result(createLecturer(actor, { name: "Ahmad Ashari" })),
      );

      const first = await run(createLecturer(maintainer, { name: "Ahmad Ashari" }));
      const duplicate = await run(createLecturer(admin, { name: "Ahmad Ashari" }));
      expect(first.id).toBe(LecturerId.make("ahmad-ashari"));
      expect(duplicate.id).toBe(LecturerId.make("ahmad-ashari-2"));

      expect((await run(inspectLecturers(maintainer, 0, "active"))).hasRows).toEqual({
        active: true,
        deleted: false,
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
      expect(deletedList.hasRows).toEqual({ active: true, deleted: true });

      const match = await run(inspectLecturers(admin, 0, "active", "ashari-2"));
      expect(match.rows.map(({ id }) => id)).toEqual([duplicate.id]);
      expect(match.hasNext).toBe(false);
      expect((await run(inspectLecturers(admin, 0, "deleted", "ashari-2"))).rows).toEqual([]);

      // Editing or deleting an already-deleted lecturer is rejected.
      expect(await result(updateLecturer(admin, { lecturerId: first.id, name: "Edited" }))).toEqual(
        errorResult("CONFLICT"),
      );
      expect(
        await result(changeLecturerLifecycle(admin, { lecturerId: first.id, action: "delete" })),
      ).toEqual(errorResult("CONFLICT"));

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
      ).toEqual(errorResult("CONFLICT"));
    }),
  30_000,
);

it(
  "creates lecturers whose names run past D1's 50-byte LIKE pattern limit",
  () =>
    withTestDatabase(async (_db, { run }) => {
      const admin = testActor("admin", "admin");
      const name = "Prof. Dr. Ir. Raden Bagus Aji Wicaksono Kusumo, S.Si., M.Kom., Ph.D.";
      const id = "prof-dr-ir-raden-bagus-aji-wicaksono-kusumo-s-si-m-kom-ph-d";
      expect((await run(createLecturer(admin, { name }))).id).toBe(LecturerId.make(id));
      expect((await run(createLecturer(admin, { name }))).id).toBe(LecturerId.make(`${id}-2`));
    }),
  30_000,
);
