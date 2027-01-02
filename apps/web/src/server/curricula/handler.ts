import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { Effect, Schema } from "effect";
import { CourseTopics, CurriculumEdition } from "@g13/domain/curricula";
import { curriculumCacheTag } from "@/cache-policy";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { selfRequestError } from "../incidents/capture";
import { runAdminPage, runHandler, validateRequest } from "../runtime";
import {
  CourseCurriculaInput,
  CreateCurriculumCourseInput,
  CurriculumCourseInput,
  CurriculumEditionInput,
  DeletePlacementInput,
  LinkCatalogCourseInput,
  SavePlacementInput,
  SetPrerequisitesInput,
  UpdateCurriculumCourseInput,
} from "./schemas";
import {
  createCurriculumCourse,
  editCurriculumCourse,
  getCourseDetails,
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  removeCoursePlacement,
  removeCurriculumCourse,
  saveCoursePlacement,
  setPrerequisites,
} from "./service";

const decodeCatalog = Schema.decodeUnknownEffect(Schema.Array(CurriculumEdition));
const decodeTopics = Schema.decodeUnknownEffect(Schema.Array(CourseTopics));

/**
 * Every curriculum edition, for the public map and roadmap. It is read through /api/curriculum,
 * so SSR and client navigation share that Workers Cache entry and most loads skip D1.
 */
export const loadCurriculumCatalog = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    Effect.gen(function* () {
      const response = yield* Effect.tryPromise(() =>
        env.SELF.fetch("https://self.internal/api/curriculum"),
      );
      if (!response.ok) {
        return yield* Effect.die(selfRequestError("/api/curriculum", response.status));
      }
      return yield* decodeCatalog(yield* Effect.tryPromise(() => response.json()));
    }).pipe(Effect.orDie),
  ),
);

/** What each course teaches, read through /api/syllabus-topics as the catalog is above. */
export const loadSyllabusTopics = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    Effect.gen(function* () {
      const response = yield* Effect.tryPromise(() =>
        env.SELF.fetch("https://self.internal/api/syllabus-topics"),
      );
      if (!response.ok) {
        return yield* Effect.die(`/api/syllabus-topics answered ${response.status}`);
      }
      return yield* decodeTopics(yield* Effect.tryPromise(() => response.json()));
    }).pipe(Effect.orDie),
  ),
);

export const loadCourseDetails = createServerFn({ method: "GET" })
  .validator(validateRequest(CurriculumCourseInput))
  .handler(({ data }) => runHandler(getCourseDetails(data.curriculumId, data.curriculumCourseId)));

export const loadAdminCurriculum = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CurriculumEditionInput))
  .handler(({ data, context: { session } }) =>
    runAdminPage(inspectCurriculum(session.user, data), session.user),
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
    runAndPurge(curriculumCacheTag, linkCatalogCourse(session.user, data), session.user),
  );

export const setAdminPrerequisites = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetPrerequisitesInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, setPrerequisites(session.user, data), session.user),
  );

export const createAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateCurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, createCurriculumCourse(session.user, data), session.user),
  );

export const updateAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateCurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, editCurriculumCourse(session.user, data), session.user),
  );

export const deleteAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, removeCurriculumCourse(session.user, data), session.user),
  );

export const saveAdminCoursePlacement = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SavePlacementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, saveCoursePlacement(session.user, data), session.user),
  );

export const deleteAdminCoursePlacement = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(DeletePlacementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(curriculumCacheTag, removeCoursePlacement(session.user, data), session.user),
  );
