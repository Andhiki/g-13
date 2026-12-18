import type { CourseId } from "@g13/domain/courses";
import {
  courseCategories,
  groupKinds,
  placementSections,
  prerequisiteTimings,
} from "@g13/domain/curricula";
import type {
  AcademicRules,
  CurriculumCourseId,
  CurriculumId,
  Syllabus,
} from "@g13/domain/curricula";
import type { LecturerId } from "@g13/domain/lecturers";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { courses } from "./courses";
import { lecturers } from "./lecturers";

export const curricula = sqliteTable("curricula", {
  id: text("id").$type<CurriculumId>().primaryKey(),
  edition: text("edition").notNull(),
  summary: text("summary").notNull(),
  sourceTitle: text("source_title").notNull(),
  sourceUrl: text("source_url"),
  requiredCredits: integer("required_credits").notNull(),
  totalCredits: integer("total_credits").notNull(),
  readingNotes: text("reading_notes", { mode: "json" }).$type<readonly string[]>().notNull(),
  academicRules: text("academic_rules", { mode: "json" }).$type<AcademicRules>().notNull(),
});

/** A course as one edition lists it, with the code and titles that edition prints. */
export const curriculumCourses = sqliteTable(
  "curriculum_courses",
  {
    curriculumId: text("curriculum_id")
      .$type<CurriculumId>()
      .notNull()
      .references(() => curricula.id),
    id: text("id").$type<CurriculumCourseId>().notNull(),
    /** The edition's listing order, which the curriculum map follows. */
    position: integer("position").notNull(),
    /** Null for elective slots and activities the catalog leaves out. */
    courseId: text("course_id")
      .$type<CourseId>()
      .references(() => courses.id),
    code: text("code").notNull(),
    title: text("title").notNull(),
    englishTitle: text("english_title").notNull(),
    syllabus: text("syllabus", { mode: "json" }).$type<Syllabus>(),
  },
  (table) => [
    primaryKey({ columns: [table.curriculumId, table.id] }),
    index("curriculum_courses_position_idx").on(table.curriculumId, table.position),
    index("curriculum_courses_course_idx").on(table.courseId),
  ],
);

/** Where an edition places a course; one course can sit in several semesters or groups. */
export const coursePlacements = sqliteTable(
  "course_placements",
  {
    curriculumId: text("curriculum_id").$type<CurriculumId>().notNull(),
    curriculumCourseId: text("curriculum_course_id").$type<CurriculumCourseId>().notNull(),
    position: integer("position").notNull(),
    section: text("section", { enum: placementSections }).notNull(),
    label: text("label", { enum: courseCategories }).notNull(),
    groupName: text("group_name").notNull(),
    groupKind: text("group_kind", { enum: groupKinds }).notNull(),
    semester: integer("semester"),
    semesterLabel: text("semester_label").notNull(),
    credits: integer("credits"),
    /** The source's prerequisite text, kept as printed; resolved edges are `curriculum_prerequisites`. */
    prerequisiteRaw: text("prerequisite_raw").notNull(),
    printedPage: integer("printed_page"),
    pdfPage: integer("pdf_page"),
  },
  (table) => [
    primaryKey({ columns: [table.curriculumId, table.curriculumCourseId, table.position] }),
    foreignKey({
      columns: [table.curriculumId, table.curriculumCourseId],
      foreignColumns: [curriculumCourses.curriculumId, curriculumCourses.id],
    }),
  ],
);

/** `prerequisiteId` must be taken before (or with, when concurrent) `curriculumCourseId`. */
export const curriculumPrerequisites = sqliteTable(
  "curriculum_prerequisites",
  {
    curriculumId: text("curriculum_id").$type<CurriculumId>().notNull(),
    curriculumCourseId: text("curriculum_course_id").$type<CurriculumCourseId>().notNull(),
    prerequisiteId: text("prerequisite_id").$type<CurriculumCourseId>().notNull(),
    timing: text("timing", { enum: prerequisiteTimings }).notNull(),
    /** Order among the course's prerequisites, as the source prints them or a moderator lists them. */
    position: integer("position").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.curriculumId, table.curriculumCourseId, table.prerequisiteId] }),
    foreignKey({
      columns: [table.curriculumId, table.curriculumCourseId],
      foreignColumns: [curriculumCourses.curriculumId, curriculumCourses.id],
    }),
    foreignKey({
      columns: [table.curriculumId, table.prerequisiteId],
      foreignColumns: [curriculumCourses.curriculumId, curriculumCourses.id],
    }),
    // Serves "Required by": the courses that list a given course as a prerequisite.
    index("curriculum_prerequisites_prerequisite_idx").on(table.curriculumId, table.prerequisiteId),
    check(
      "curriculum_prerequisites_not_self",
      sql`${table.curriculumCourseId} <> ${table.prerequisiteId}`,
    ),
    check(
      "curriculum_prerequisites_timing_valid",
      sql`${table.timing} in ('before', 'concurrent')`,
    ),
  ],
);

/** Which lecturer teaches which catalog course. */
export const lecturerCourses = sqliteTable(
  "lecturer_courses",
  {
    lecturerId: text("lecturer_id")
      .$type<LecturerId>()
      .notNull()
      .references(() => lecturers.id),
    courseId: text("course_id")
      .$type<CourseId>()
      .notNull()
      .references(() => courses.id),
  },
  (table) => [
    primaryKey({ columns: [table.lecturerId, table.courseId] }),
    index("lecturer_courses_course_idx").on(table.courseId),
  ],
);
