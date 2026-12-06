import { createServerFn } from "@tanstack/react-start";
import { cache, env } from "cloudflare:workers";
import { Effect, Schema } from "effect";
import { CurriculumEdition } from "@g13/domain/curricula";
import { curriculumCacheTag } from "@/cache-policy";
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
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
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
  const result = await cache.purge({ tags: [curriculumCacheTag] });
  if (!result.success) console.error("Curriculum cache purge failed", result.errors);
}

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
  .handler(async ({ data, context: { session } }) => {
    const result = await runHandler(linkCatalogCourse(session.user, data), session.user);
    await purgeCurriculumCache();
    return result;
  });

export const setAdminPrerequisites = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(SetPrerequisitesInput))
  .handler(async ({ data, context: { session } }) => {
    const result = await runHandler(setPrerequisites(session.user, data), session.user);
    await purgeCurriculumCache();
    return result;
  });
