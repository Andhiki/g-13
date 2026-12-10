import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runHandler, validateRequest } from "../runtime";
import {
  CourseLifecycleInput,
  CoursePageInput,
  CreateCourseInput,
  UpdateCourseInput,
} from "./schemas";
import {
  changeCourseLifecycle,
  createCourse,
  inspectCourses,
  listCourseOptions,
  updateCourse,
} from "./service";

export const loadAdminCourses = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CoursePageInput))
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectCourses(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
      session.user,
    ),
  );

export const createAdminCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateCourseInput))
  .handler(({ data, context: { session } }) =>
    runHandler(createCourse(session.user, data), session.user),
  );

export const updateAdminCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateCourseInput))
  .handler(({ data, context: { session } }) =>
    runHandler(updateCourse(session.user, data), session.user),
  );

export const changeAdminCourseLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CourseLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runHandler(changeCourseLifecycle(session.user, data), session.user),
  );

export const loadAdminCourseOptions = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .handler(({ context: { session } }) => runHandler(listCourseOptions(session.user), session.user));
