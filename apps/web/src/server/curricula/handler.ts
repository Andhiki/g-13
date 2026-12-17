import { createServerFn } from "@tanstack/react-start";
import { cache, env } from "cloudflare:workers";
import { Effect, Schema } from "effect";
import { CurriculumEdition } from "@g13/domain/curricula";
import { curriculumCacheTag } from "@/cache-policy";
import { authorize } from "../auth/middleware";
import type { Actor } from "@g13/domain/users";
import type { HttpFailure } from "../http-failure";
import { runHandler, validateRequest } from "../runtime";
import type { AppServices } from "../runtime";
import {
  CourseCurriculaInput,
  CourseSyllabusInput,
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
  getCourseSyllabus,
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  removeCoursePlacement,
  removeCurriculumCourse,
  saveCoursePlacement,
  setPrerequisites,
} from "./service";

const decodeCatalog = Schema.decodeUnknownEffect(Schema.Array(CurriculumEdition));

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
      if (!response.ok) return yield* Effect.die(`/api/curriculum answered ${response.status}`);
      return yield* decodeCatalog(yield* Effect.tryPromise(() => response.json()));
    }).pipe(Effect.orDie),
  ),
);

/** Drops the cached curriculum pages and endpoint everywhere, so the next load shows an edit. */
async function purgeCurriculumCache() {
  if (import.meta.env.DEV || import.meta.env.MODE === "local-e2e") return;
  // The edit is already saved; a failed purge only delays it until the edge entry expires.
  const result = await cache.purge({ tags: [curriculumCacheTag] }).catch((error: unknown) => ({
    success: false,
    errors: [error],
  }));
  if (!result.success) console.error("Curriculum cache purge failed", result.errors);
}

/** Runs a curriculum edit, then purges the cache so the public map shows it. */
async function runAndPurge<A, E extends HttpFailure>(
  program: Effect.Effect<A, E, AppServices>,
  actor: Actor,
) {
  const result = await runHandler(program, actor);
  await purgeCurriculumCache();
  return result;
}

export const loadCourseSyllabus = createServerFn({ method: "GET" })
  .validator(validateRequest(CourseSyllabusInput))
  .handler(({ data }) => runHandler(getCourseSyllabus(data.curriculumId, data.curriculumCourseId)));

export const loadCourseDetails = createServerFn({ method: "GET" })
  .validator(validateRequest(CourseSyllabusInput))
  .handler(({ data }) => runHandler(getCourseDetails(data.curriculumId, data.curriculumCourseId)));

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
    runAndPurge(linkCatalogCourse(session.user, data), session.user),
  );

export const setAdminPrerequisites = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetPrerequisitesInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(setPrerequisites(session.user, data), session.user),
  );

export const createAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateCurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(createCurriculumCourse(session.user, data), session.user),
  );

export const updateAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateCurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(editCurriculumCourse(session.user, data), session.user),
  );

export const deleteAdminCurriculumCourse = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CurriculumCourseInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(removeCurriculumCourse(session.user, data), session.user),
  );

export const saveAdminCoursePlacement = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SavePlacementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(saveCoursePlacement(session.user, data), session.user),
  );

export const deleteAdminCoursePlacement = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(DeletePlacementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(removeCoursePlacement(session.user, data), session.user),
  );
