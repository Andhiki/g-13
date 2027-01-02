import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { courses } from "@g13/db/schema/courses";
import {
  coursePlacements,
  curricula,
  curriculumCourses,
  curriculumPrerequisites,
  lecturerCourses,
} from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import type { CourseId } from "@g13/domain/courses";
import type {
  CurriculumCourseId,
  CurriculumId,
  Placement,
  PrerequisiteTiming,
} from "@g13/domain/curricula";
import { Database, listTable, listValues } from "../database";
import type { DrizzleDatabase } from "../database";
import { lecturerRatingColumns } from "../lecturers/repository";
import { visibleReview } from "../reviews/repository";
import type { SetPrerequisitesInput } from "./schemas";

const placementColumns = {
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
};

const courseKey = (curriculumId: CurriculumId, curriculumCourseId: CurriculumCourseId) =>
  and(
    eq(curriculumCourses.curriculumId, curriculumId),
    eq(curriculumCourses.id, curriculumCourseId),
  );

const placementKey = (curriculumId: CurriculumId, curriculumCourseId: CurriculumCourseId) =>
  and(
    eq(coursePlacements.curriculumId, curriculumId),
    eq(coursePlacements.curriculumCourseId, curriculumCourseId),
  );

function placementRow(placement: Placement) {
  const { group, ...rest } = placement;
  return { ...rest, groupName: group };
}

function nextPosition(table: SQLiteTable, column: SQLWrapper, where: SQL | undefined) {
  return sql<number>`(select coalesce(max(${column}), -1) + 1 from ${table} where ${where})`;
}

function selectPrerequisites(db: DrizzleDatabase, curriculumId: CurriculumId | SQL<CurriculumId>) {
  return db
    .select({
      curriculumCourseId: curriculumPrerequisites.curriculumCourseId,
      prerequisiteId: curriculumPrerequisites.prerequisiteId,
      timing: curriculumPrerequisites.timing,
    })
    .from(curriculumPrerequisites)
    .where(eq(curriculumPrerequisites.curriculumId, curriculumId))
    .orderBy(asc(curriculumPrerequisites.position), asc(curriculumPrerequisites.timing));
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
          position: coursePlacements.position,
          placement: placementColumns,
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
      .where(courseKey(curriculumId, curriculumCourseId))
      .limit(1);
    return row !== undefined;
  });
}

/**
 * Whether adding `prerequisiteIds` as the course's prerequisites of `timing` would need the course
 * before itself: some chain of courses leads from it to one of them, with a `before` edge on the
 * way round. The chain leaves out edges into the course itself, so changing those does not
 * change the answer and every statement of one batch can ask it.
 */
function closesCycle(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  timing: PrerequisiteTiming,
  prerequisiteIds: readonly CurriculumCourseId[],
): SQL {
  const edge = curriculumPrerequisites;
  return sql`exists (
    with recursive later (id, strict) as (
      select ${curriculumCourseId}, ${timing} = 'before'
      union
      select ${edge.curriculumCourseId}, max(later.strict, ${edge.timing} = 'before')
      from later
      inner join ${edge} on ${edge.curriculumId} = ${curriculumId}
        and ${edge.prerequisiteId} = later.id
        and ${edge.curriculumCourseId} <> ${curriculumCourseId}
    )
    select 1 from later where later.strict and later.id in ${listValues(prerequisiteIds)}
  )`;
}

/**
 * Adds and removes prerequisites of `timing` in one D1 batch, leaving the course's others alone so
 * two moderators can edit them at once. Added ones are listed after `after`, first when it is null,
 * or last when the course no longer has it. A course that was a prerequisite of the other timing
 * moves to this one, since a pair has one timing. Returns false, changing nothing, when the course
 * would then be needed before itself: the write itself decides, so two moderators saving at once
 * cannot close a cycle together.
 */
export function changePrerequisites({
  curriculumId,
  curriculumCourseId,
  timing,
  add,
  after,
  remove,
}: SetPrerequisitesInput) {
  return Database.query(async (db) => {
    const ofCourse = and(
      eq(curriculumPrerequisites.curriculumId, curriculumId),
      eq(curriculumPrerequisites.curriculumCourseId, curriculumCourseId),
    );
    const removed = and(
      ofCourse,
      eq(curriculumPrerequisites.timing, timing),
      inArray(curriculumPrerequisites.prerequisiteId, listValues(remove)),
    );
    if (add.length === 0) {
      // Dropping prerequisites never closes a cycle.
      await db.delete(curriculumPrerequisites).where(removed);
      return true;
    }
    const allowed = sql`not ${closesCycle(curriculumId, curriculumCourseId, timing, add)}`;
    const { position, prerequisiteId } = curriculumPrerequisites;
    const start =
      after === null
        ? sql`0`
        : sql`coalesce(
            (select ${position} + 1 from ${curriculumPrerequisites} where ${ofCourse} and ${prerequisiteId} = ${after}),
            (select max(${position}) + 1 from ${curriculumPrerequisites} where ${ofCourse}),
            0
          )`;
    const [, saved] = await db.batch([
      db.delete(curriculumPrerequisites).where(and(removed, allowed)),
      db
        .insert(curriculumPrerequisites)
        // The `where` also keeps SQLite from reading the upsert's ON as a join condition.
        .select(
          sql`select ${curriculumId}, ${curriculumCourseId}, value, ${timing}, ${start} + key from ${listTable(add)} where ${allowed}`,
        )
        .onConflictDoUpdate({
          target: [
            curriculumPrerequisites.curriculumId,
            curriculumPrerequisites.curriculumCourseId,
            curriculumPrerequisites.prerequisiteId,
          ],
          set: { timing, position: sql`excluded.${sql.identifier("position")}` },
        })
        .returning({ prerequisiteId: curriculumPrerequisites.prerequisiteId }),
    ]);
    return saved.length > 0;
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
        placement: placementColumns,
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
      .orderBy(asc(curriculumPrerequisites.position), asc(curriculumPrerequisites.timing)),
  ]);
  return { editions, entries, placements, prerequisites };
});

/** The syllabus of every course that has one, in each edition's listing order. */
export const getSyllabusRows = Database.query((db) =>
  db
    .select({
      curriculumId: curriculumCourses.curriculumId,
      courseId: curriculumCourses.id,
      syllabus: curriculumCourses.syllabus,
    })
    .from(curriculumCourses)
    .where(isNotNull(curriculumCourses.syllabus))
    .orderBy(asc(curriculumCourses.curriculumId), asc(curriculumCourses.position)),
);

/**
 * A curriculum course's syllabus and the active lecturers relevant to its linked catalog course
 * (assigned in `lecturer_courses` or with published reviews for it), rated on their reviews for
 * that course alone, in one D1 round trip.
 */
export function getCurriculumCourseDetails(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  return Database.query(async (db) => {
    const courseIdSubquery = sql`(
      select ${courses.id}
      from ${curriculumCourses}
      inner join ${courses}
        on ${courses.id} = ${curriculumCourses.courseId}
        and ${isNull(courses.deletedAt)}
      where ${courseKey(curriculumId, curriculumCourseId)}
      limit 1
    )`;
    const [courseRows, lecturerRows] = await db.batch([
      db
        .select({
          courseId: curriculumCourses.courseId,
          syllabus: curriculumCourses.syllabus,
        })
        .from(curriculumCourses)
        .where(courseKey(curriculumId, curriculumCourseId))
        .limit(1),
      db
        .select(lecturerRatingColumns)
        .from(lecturers)
        .leftJoin(
          reviews,
          and(
            eq(reviews.lecturerId, lecturers.id),
            eq(reviews.courseId, courseIdSubquery),
            visibleReview,
          ),
        )
        .where(
          and(
            isNull(lecturers.deletedAt),
            sql`${lecturers.id} in (
              select ${lecturerCourses.lecturerId}
              from ${lecturerCourses}
              where ${lecturerCourses.courseId} = ${courseIdSubquery}
              union
              select ${reviews.lecturerId}
              from ${reviews}
              where ${reviews.courseId} = ${courseIdSubquery}
                and ${visibleReview}
            )`,
          ),
        )
        .groupBy(lecturers.id)
        .orderBy(sql`count(${reviews.id}) desc`, asc(lecturers.name), asc(lecturers.id)),
    ]);
    return {
      courseId: courseRows[0]?.courseId ?? null,
      syllabus: courseRows[0]?.syllabus ?? null,
      lecturers: lecturerRows,
    };
  });
}

/** The edition's planning rules, or null when the edition does not exist. */
export function getAcademicRules(curriculumId: CurriculumId) {
  return Database.query(async (db) => {
    const [row] = await db
      .select({ rules: curricula.academicRules })
      .from(curricula)
      .where(eq(curricula.id, curriculumId))
      .limit(1);
    return row?.rules ?? null;
  });
}

/**
 * Adds the course last in its edition's listing, with its first placement, in one D1 batch.
 * Returns false, changing nothing, when the edition already lists the ID.
 */
export function insertCurriculumCourse(
  curriculumId: CurriculumId,
  course: { id: CurriculumCourseId; code: string; title: string; englishTitle: string },
  placement: Placement,
) {
  return Database.query(async (db) => {
    const [inserted] = await db.batch([
      db
        .insert(curriculumCourses)
        .values({
          curriculumId,
          ...course,
          position: nextPosition(
            curriculumCourses,
            curriculumCourses.position,
            eq(curriculumCourses.curriculumId, curriculumId),
          ),
        })
        .onConflictDoNothing()
        .returning({ id: curriculumCourses.id }),
      db
        .insert(coursePlacements)
        .values({
          curriculumId,
          curriculumCourseId: course.id,
          position: 0,
          ...placementRow(placement),
        })
        .onConflictDoNothing(),
    ]);
    return inserted.length > 0;
  });
}

export function updateCurriculumCourse(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  details: {
    code?: string;
    title?: string;
    englishTitle?: string;
    courseId?: CourseId | null;
  },
) {
  return Database.query((db) =>
    db.update(curriculumCourses).set(details).where(courseKey(curriculumId, curriculumCourseId)),
  );
}

/** Removes the course with its placements and every prerequisite edge it is part of. */
export function deleteCurriculumCourse(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  return Database.query((db) =>
    db.batch([
      db
        .delete(curriculumPrerequisites)
        .where(
          and(
            eq(curriculumPrerequisites.curriculumId, curriculumId),
            or(
              eq(curriculumPrerequisites.curriculumCourseId, curriculumCourseId),
              eq(curriculumPrerequisites.prerequisiteId, curriculumCourseId),
            ),
          ),
        ),
      db.delete(coursePlacements).where(placementKey(curriculumId, curriculumCourseId)),
      db.delete(curriculumCourses).where(courseKey(curriculumId, curriculumCourseId)),
    ]),
  );
}

/** The positions of the course's placements, in listing order. */
export function getPlacementPositions(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  return Database.query(async (db) => {
    const rows = await db
      .select({ position: coursePlacements.position })
      .from(coursePlacements)
      .where(placementKey(curriculumId, curriculumCourseId))
      .orderBy(asc(coursePlacements.position));
    return rows.map((row) => row.position);
  });
}

/** Adds the placement after the course's others. */
export function insertPlacement(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  placement: Placement,
) {
  return Database.query((db) =>
    db.insert(coursePlacements).values({
      curriculumId,
      curriculumCourseId,
      position: nextPosition(
        coursePlacements,
        coursePlacements.position,
        placementKey(curriculumId, curriculumCourseId),
      ),
      ...placementRow(placement),
    }),
  );
}

export function updatePlacement(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  position: number,
  placement: Placement,
) {
  return Database.query((db) =>
    db
      .update(coursePlacements)
      .set(placementRow(placement))
      .where(
        and(
          placementKey(curriculumId, curriculumCourseId),
          eq(coursePlacements.position, position),
        ),
      ),
  );
}

/**
 * Removes the placement unless it is the course's last. The check and the delete are one
 * statement, so two moderators removing different placements cannot leave the course with none.
 * Returns whether a placement was removed.
 */
export function deletePlacement(
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
  position: number,
) {
  return Database.query(async (db) => {
    const placements = db
      .select({ count: sql<number>`count(*)` })
      .from(coursePlacements)
      .where(placementKey(curriculumId, curriculumCourseId));
    const deleted = await db
      .delete(coursePlacements)
      .where(
        and(
          placementKey(curriculumId, curriculumCourseId),
          eq(coursePlacements.position, position),
          sql`(${placements}) > 1`,
        ),
      )
      .returning({ position: coursePlacements.position });
    return deleted.length > 0;
  });
}
