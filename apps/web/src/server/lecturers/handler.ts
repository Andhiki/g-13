import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { createDatabase } from "@g13/db/client";
import { authorize } from "../auth/middleware";
import { loadAdminPage, runAdminOperation } from "../admin/operation";
import { runServerOperation } from "../server-function-error";
import { LECTURER_ADMIN_ERRORS, type LecturerAdminError } from "./errors";
import {
  createLecturerSchema,
  lecturerDetailInputSchema,
  lecturerLifecycleSchema,
  lecturerPageSchema,
  updateLecturerSchema,
} from "./schemas";
import {
  changeLecturerLifecycle,
  createLecturer,
  getLecturerDetail,
  getLecturerDirectory,
  inspectLecturers,
  updateLecturer,
} from "./service";

export const loadLecturerDirectory = createServerFn({ method: "GET" }).handler(async () =>
  runServerOperation(() => getLecturerDirectory(createDatabase(env.DB))),
);

export const loadLecturerDetail = createServerFn({ method: "GET" })
  .validator(lecturerDetailInputSchema)
  .handler(async ({ data }) =>
    runServerOperation(() => getLecturerDetail(createDatabase(env.DB), data.lecturerId)),
  );

const lecturerErrorStatuses = {
  [LECTURER_ADMIN_ERRORS.FORBIDDEN]: 403,
  [LECTURER_ADMIN_ERRORS.LECTURER_ACTION_UNAVAILABLE]: 409,
} satisfies Record<LecturerAdminError, number>;

export const loadAdminLecturers = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(lecturerPageSchema)
  .handler(({ data, context: { session } }) =>
    loadAdminPage(session.user, lecturerErrorStatuses, (db) =>
      inspectLecturers(db, session.user, data.offset, data.status, data.query),
    ),
  );

export const createAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(createLecturerSchema)
  .handler(({ data, context: { session } }) =>
    runAdminOperation(lecturerErrorStatuses, (db) => createLecturer(db, session.user, data)),
  );

export const updateAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(updateLecturerSchema)
  .handler(({ data, context: { session } }) =>
    runAdminOperation(lecturerErrorStatuses, (db) => updateLecturer(db, session.user, data)),
  );

export const changeAdminLecturerLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(lecturerLifecycleSchema)
  .handler(({ data, context: { session } }) =>
    runAdminOperation(lecturerErrorStatuses, (db) =>
      changeLecturerLifecycle(db, session.user, data),
    ),
  );
