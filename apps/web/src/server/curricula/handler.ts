import { createServerFn } from "@tanstack/react-start";
import { authorize } from "../auth/middleware";
import { runHandler, validateRequest } from "../runtime";
import {
  CourseCurriculaInput,
  CurriculumEditionInput,
  LinkCatalogCourseInput,
  SetPrerequisitesInput,
} from "./schemas";
import {
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  setPrerequisites,
} from "./service";

export const loadAdminCurriculum = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CurriculumEditionInput))
  .handler(({ data, context: { session } }) =>
    runHandler(inspectCurriculum(session.user, data), session.user),
  );

export const loadAdminCourseCurricula = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CourseCurriculaInput))
  .handler(({ data, context: { session } }) =>
    runHandler(inspectCourseCurricula(session.user, data.courseId), session.user),
  );

export const linkAdminCatalogCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(LinkCatalogCourseInput))
  .handler(({ data, context: { session } }) =>
    runHandler(linkCatalogCourse(session.user, data), session.user),
  );

export const setAdminPrerequisites = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetPrerequisitesInput))
  .handler(({ data, context: { session } }) =>
    runHandler(setPrerequisites(session.user, data), session.user),
  );
