import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/operation";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
import {
  CourseLifecycleInput,
  CoursePageInput,
  CreateCourseInput,
  UpdateCourseInput,
} from "./schemas";
import { changeCourseLifecycle, createCourse, inspectCourses, updateCourse } from "./service";

export const loadAdminCourses = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(CoursePageInput)
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectCourses(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const createAdminCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(CreateCourseInput)
  .handler(({ data, context: { session } }) => runHandler(createCourse(session.user, data)));

export const updateAdminCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(UpdateCourseInput)
  .handler(({ data, context: { session } }) => runHandler(updateCourse(session.user, data)));

export const changeAdminCourseLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(CourseLifecycleInput)
  .handler(({ data, context: { session } }) =>
    runHandler(changeCourseLifecycle(session.user, data)),
  );
