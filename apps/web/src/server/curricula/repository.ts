import { and, asc, eq, isNull, notInArray, sql, type SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import {
  coursePlacements,
  curricula,
  curriculumCourses,
  curriculumPrerequisites,
} from "@g13/db/schema/curricula";
import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumId, PrerequisiteTiming } from "@g13/domain/curricula";
import { Database, type DrizzleDatabase } from "../database";

function selectPrerequisites(db: DrizzleDatabase, curriculumId: CurriculumId | SQL<CurriculumId>) {
  return db
    .select({
      curriculumCourseId: curriculumPrerequisites.curriculumCourseId,
      prerequisiteId: curriculumPrerequisites.prerequisiteId,
      timing: curriculumPrerequisites.timing,
    })
    .from(curriculumPrerequisites)
    .where(eq(curriculumPrerequisites.curriculumId, curriculumId))
    .orderBy(asc(curriculumPrerequisites.position));
}

/**
 * Every edition, plus everything the dashboard shows for one of them, in one D1 round trip.
 * Without an edition, the newest one: edition IDs are years.
 */
export function getCurriculumEditionData(requested: CurriculumId | null) {
  return Database.query(async (db) => {
    const curriculumId =
      requested ?? sql<CurriculumId>`(select max(${curricula.id}) from ${curricula})`;
    const [editions, entries, placements, prerequisites] = await db.batch([
      db
        .select({ id: curricula.id, edition: curricula.edition })
        .from(curricula)
        .orderBy(asc(curricula.id)),
      db
        .select({
          id: curriculumCourses.id,
          code: curriculumCourses.code,
          title: curriculumCourses.title,
          englishTitle: curriculumCourses.englishTitle,
          courseId: curriculumCourses.courseId,
        })
        .from(curriculumCourses)
        .where(eq(curriculumCourses.curriculumId, curriculumId))
        .orderBy(asc(curriculumCourses.position)),
      db
        .select({
          curriculumCourseId: coursePlacements.curriculumCourseId,
          label: coursePlacements.label,
          group: coursePlacements.groupName,
          semester: coursePlacements.semester,
          semesterLabel: coursePlacements.semesterLabel,
          credits: coursePlacements.credits,
          prerequisiteRaw: coursePlacements.prerequisiteRaw,
        })
        .from(coursePlacements)
        .where(eq(coursePlacements.curriculumId, curriculumId))
        .orderBy(asc(coursePlacements.position)),
      selectPrerequisites(db, curriculumId),
    ]);
    return { editions, entries, placements, prerequisites };
  });
}

/** The edition's course IDs and prerequisite edges, for validating a prerequisite change. */
export function getPrerequisiteGraph(curriculumId: CurriculumId) {
  return Database.query(async (db) => {
    const [entries, edges] = await db.batch([
      db
        .select({ id: curriculumCourses.id })
        .from(curriculumCourses)
        .where(eq(curriculumCourses.curriculumId, curriculumId)),
      selectPrerequisites(db, curriculumId),
    ]);
    return { ids: new Set(entries.map((entry) => entry.id)), edges };
  });
}

export function curriculumCourseExists(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  return Database.query(async (db) => {
    const [row] = await db
      .select({ id: curriculumCourses.id })
      .from(curriculumCourses)
      .where(
        and(
          eq(curriculumCourses.curriculumId, curriculumId),
          eq(curriculumCourses.id, curriculumCourseId),
        ),
      )
      .limit(1);
    return row !== undefined;
  });
}

export function activeCatalogCourseExists(courseId: CourseId) {
  return Database.query(async (db) => {
    const [row] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(and(eq(courses.id, courseId), isNull(courses.deletedAt)))
      .limit(1);
    return row !== undefined;
  });
}

export function setCatalogCourseLink(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  courseId: CourseId | null,
) {
  return Database.query((db) =>
    db
      .update(curriculumCourses)
      .set({ courseId })
      .where(
        and(
          eq(curriculumCourses.curriculumId, curriculumId),
          eq(curriculumCourses.id, curriculumCourseId),
        ),
      ),
  );
}

/**
 * Makes `prerequisiteIds` the course's prerequisites of `timing`, in that order, in one D1 batch.
 * A course that was a prerequisite of the other timing moves to this one, since a pair has one
 * timing.
 */
export function replacePrerequisites(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  timing: PrerequisiteTiming,
  prerequisiteIds: readonly CurriculumCourseId[],
) {
  return Database.query(async (db) => {
    const removeDropped = db
      .delete(curriculumPrerequisites)
      .where(
        and(
          eq(curriculumPrerequisites.curriculumId, curriculumId),
          eq(curriculumPrerequisites.curriculumCourseId, curriculumCourseId),
          eq(curriculumPrerequisites.timing, timing),
          notInArray(curriculumPrerequisites.prerequisiteId, [...prerequisiteIds]),
        ),
      );
    if (prerequisiteIds.length === 0) {
      await removeDropped;
      return;
    }
    await db.batch([
      removeDropped,
      db
        .insert(curriculumPrerequisites)
        .values(
          prerequisiteIds.map((prerequisiteId, position) => ({
            curriculumId,
            curriculumCourseId,
            prerequisiteId,
            timing,
            position,
          })),
        )
        .onConflictDoUpdate({
          target: [
            curriculumPrerequisites.curriculumId,
            curriculumPrerequisites.curriculumCourseId,
            curriculumPrerequisites.prerequisiteId,
          ],
          set: { timing, position: sql`excluded.${sql.identifier("position")}` },
        }),
    ]);
  });
}

/** The editions that list a catalog course, one row per placement, for its dashboard inspector. */
export function getCourseCurriculaRows(courseId: CourseId) {
  return Database.query((db) =>
    db
      .select({
        curriculumId: curriculumCourses.curriculumId,
        edition: curricula.edition,
        id: curriculumCourses.id,
        code: curriculumCourses.code,
        title: curriculumCourses.title,
        semesterLabel: coursePlacements.semesterLabel,
      })
      .from(curriculumCourses)
      .innerJoin(curricula, eq(curricula.id, curriculumCourses.curriculumId))
      .innerJoin(
        coursePlacements,
        and(
          eq(coursePlacements.curriculumId, curriculumCourses.curriculumId),
          eq(coursePlacements.curriculumCourseId, curriculumCourses.id),
        ),
      )
      .where(eq(curriculumCourses.courseId, courseId))
      .orderBy(
        asc(curriculumCourses.curriculumId),
        asc(curriculumCourses.position),
        asc(coursePlacements.position),
      ),
  );
}

/** Every edition with its courses, placements and prerequisite edges, in one D1 round trip. */
export const getCurriculumCatalogData = Database.query(async (db) => {
  const [editions, entries, placements, prerequisites] = await db.batch([
    db
      .select({
        id: curricula.id,
        edition: curricula.edition,
        summary: curricula.summary,
        sourceTitle: curricula.sourceTitle,
        sourceUrl: curricula.sourceUrl,
        requiredCredits: curricula.requiredCredits,
        totalCredits: curricula.totalCredits,
        readingNotes: curricula.readingNotes,
        academicRules: curricula.academicRules,
      })
      .from(curricula)
      .orderBy(asc(curricula.id)),
    db
      .select({
        curriculumId: curriculumCourses.curriculumId,
        course: {
          id: curriculumCourses.id,
          code: curriculumCourses.code,
          title: curriculumCourses.title,
          englishTitle: curriculumCourses.englishTitle,
        },
      })
      .from(curriculumCourses)
      .orderBy(asc(curriculumCourses.curriculumId), asc(curriculumCourses.position)),
    db
      .select({
        curriculumId: coursePlacements.curriculumId,
        curriculumCourseId: coursePlacements.curriculumCourseId,
        placement: {
          section: coursePlacements.section,
          label: coursePlacements.label,
          group: coursePlacements.groupName,
          groupKind: coursePlacements.groupKind,
          semester: coursePlacements.semester,
          semesterLabel: coursePlacements.semesterLabel,
          credits: coursePlacements.credits,
          prerequisiteRaw: coursePlacements.prerequisiteRaw,
          printedPage: coursePlacements.printedPage,
          pdfPage: coursePlacements.pdfPage,
        },
      })
      .from(coursePlacements)
      .orderBy(asc(coursePlacements.position)),
    db
      .select({
        curriculumId: curriculumPrerequisites.curriculumId,
        source: curriculumPrerequisites.prerequisiteId,
        target: curriculumPrerequisites.curriculumCourseId,
        timing: curriculumPrerequisites.timing,
      })
      .from(curriculumPrerequisites)
      .orderBy(asc(curriculumPrerequisites.position)),
  ]);
  return { editions, entries, placements, prerequisites };
});

export function getCurriculumCourseSyllabus(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  return Database.query(async (db) => {
    const [row] = await db
      .select({ syllabus: curriculumCourses.syllabus })
      .from(curriculumCourses)
      .where(
        and(
          eq(curriculumCourses.curriculumId, curriculumId),
          eq(curriculumCourses.id, curriculumCourseId),
        ),
      )
      .limit(1);
    return row?.syllabus ?? null;
  });
}
