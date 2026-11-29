import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/operation";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
import {
  CreateLecturerInput,
  LecturerDetailInput,
  LecturerLifecycleInput,
  LecturerPageInput,
  UpdateLecturerInput,
} from "./schemas";
import {
  changeLecturerLifecycle,
  createLecturer,
  getLecturerDetail,
  getLecturerDirectory,
  inspectLecturers,
  updateLecturer,
} from "./service";

export const loadLecturerDirectory = createServerFn({ method: "GET" }).handler(() =>
  runHandler(getLecturerDirectory),
);

export const loadLecturerDetail = createServerFn({ method: "GET" })
  .validator(LecturerDetailInput)
  .handler(({ data }) => runHandler(getLecturerDetail(data.lecturerId)));

export const loadAdminLecturers = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(LecturerPageInput)
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectLecturers(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const createAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(CreateLecturerInput)
  .handler(({ data, context: { session } }) => runHandler(createLecturer(session.user, data)));

export const updateAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(UpdateLecturerInput)
  .handler(({ data, context: { session } }) => runHandler(updateLecturer(session.user, data)));

export const changeAdminLecturerLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(LecturerLifecycleInput)
  .handler(({ data, context: { session } }) =>
    runHandler(changeLecturerLifecycle(session.user, data)),
  );
