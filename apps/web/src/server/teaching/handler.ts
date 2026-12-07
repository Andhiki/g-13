import { createServerFn } from "@tanstack/react-start";
import { authorize } from "../auth/middleware";
import { runHandler, validateRequest } from "../runtime";
import {
  CourseTeachingInput,
  LecturerTeachingInput,
  SetCourseLecturersInput,
  SetLecturerCoursesInput,
} from "./schemas";
import {
  inspectCourseLecturers,
  inspectLecturerCourses,
  setCourseLecturers,
  setLecturerCourses,
} from "./service";

export const loadAdminCourseLecturers = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CourseTeachingInput))
  .handler(({ data, context: { session } }) =>
    runHandler(inspectCourseLecturers(session.user, data.courseId), session.user),
  );

export const loadAdminLecturerCourses = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LecturerTeachingInput))
  .handler(({ data, context: { session } }) =>
    runHandler(inspectLecturerCourses(session.user, data.lecturerId), session.user),
  );

export const setAdminCourseLecturers = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetCourseLecturersInput))
  .handler(({ data, context: { session } }) =>
    runHandler(setCourseLecturers(session.user, data), session.user),
  );

export const setAdminLecturerCourses = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetLecturerCoursesInput))
  .handler(({ data, context: { session } }) =>
    runHandler(setLecturerCourses(session.user, data), session.user),
  );
