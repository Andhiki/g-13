import { createServerFn } from "@tanstack/react-start";
import { authorize } from "../auth/middleware";
import { runHandler, validateRequest } from "../runtime";
import {
  CourseCurriculaInput,
  CourseSyllabusInput,
  CurriculumEditionInput,
  LinkCatalogCourseInput,
  SetPrerequisitesInput,
} from "./schemas";
import {
  getCourseSyllabus,
  getCurriculumCatalog,
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  setPrerequisites,
} from "./service";

/** Every curriculum edition, for the public map and roadmap. */
export const loadCurriculumCatalog = createServerFn({ method: "GET" }).handler(() =>
  runHandler(getCurriculumCatalog),
);

export const loadCourseSyllabus = createServerFn({ method: "GET" })
  .validator(validateRequest(CourseSyllabusInput))
  .handler(({ data }) => runHandler(getCourseSyllabus(data.curriculumId, data.curriculumCourseId)));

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
