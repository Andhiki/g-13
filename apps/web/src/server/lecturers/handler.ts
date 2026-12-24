import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { sitemapCacheTag } from "@/cache-policy";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { runHandler, validateRequest } from "../runtime";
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
  listLecturerOptions,
  updateLecturer,
} from "./service";

export const loadLecturerDirectory = createServerFn({ method: "GET" }).handler(() =>
  runHandler(getLecturerDirectory),
);

export const loadLecturerDetail = createServerFn({ method: "GET" })
  .validator(validateRequest(LecturerDetailInput))
  .handler(({ data }) => runHandler(getLecturerDetail(data.lecturerId)));

export const loadAdminLecturers = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LecturerPageInput))
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectLecturers(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
      session.user,
    ),
  );

export const createAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateLecturerInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(sitemapCacheTag, createLecturer(session.user, data), session.user),
  );

export const updateAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateLecturerInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(sitemapCacheTag, updateLecturer(session.user, data), session.user),
  );

export const changeAdminLecturerLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LecturerLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(sitemapCacheTag, changeLecturerLifecycle(session.user, data), session.user),
  );

export const loadAdminLecturerOptions = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .handler(({ context: { session } }) =>
    runHandler(listLecturerOptions(session.user), session.user),
  );
