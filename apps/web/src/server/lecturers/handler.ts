import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { Effect, Schema } from "effect";
import { lecturersCacheTag } from "@/cache-policy";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { runAdminPage, runHandler, validateRequest } from "../runtime";
import {
  CreateLecturerInput,
  LecturerDetailInput,
  LecturerDirectory,
  LecturerLifecycleInput,
  LecturerPageInput,
  UpdateLecturerInput,
} from "./schemas";
import {
  changeLecturerLifecycle,
  createLecturer,
  getLecturerDetail,
  inspectLecturers,
  listLecturerOptions,
  updateLecturer,
} from "./service";

const decodeDirectory = Schema.decodeUnknownEffect(LecturerDirectory);

/**
 * Every active lecturer with ratings, for the public directory. It is read through /api/lecturers,
 * so SSR and client navigation share that Workers Cache entry and most loads skip D1.
 */
export const loadLecturerDirectory = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    Effect.gen(function* () {
      const response = yield* Effect.tryPromise(() =>
        env.SELF.fetch("https://self.internal/api/lecturers"),
      );
      if (!response.ok) return yield* Effect.die(`/api/lecturers answered ${response.status}`);
      return yield* decodeDirectory(yield* Effect.tryPromise(() => response.json()));
    }).pipe(Effect.orDie),
  ),
);

export const loadLecturerDetail = createServerFn({ method: "GET" })
  .validator(validateRequest(LecturerDetailInput))
  .handler(({ data }) => runHandler(getLecturerDetail(data.lecturerId)));

export const loadAdminLecturers = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LecturerPageInput))
  .handler(({ data, context: { session } }) =>
    runAdminPage(
      inspectLecturers(session.user, data.offset, data.status, data.query),
      session.user,
    ),
  );

export const createAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateLecturerInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(lecturersCacheTag, createLecturer(session.user, data), session.user),
  );

export const updateAdminLecturer = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateLecturerInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(lecturersCacheTag, updateLecturer(session.user, data), session.user),
  );

export const changeAdminLecturerLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LecturerLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(lecturersCacheTag, changeLecturerLifecycle(session.user, data), session.user),
  );

export const loadAdminLecturerOptions = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .handler(({ context: { session } }) =>
    runHandler(listLecturerOptions(session.user), session.user),
  );
