import { Schema } from "effect";
import { IdString } from "./id";

/** A curriculum edition, such as `2026`. */
export const CurriculumId = IdString.pipe(Schema.brand("CurriculumId"));
export type CurriculumId = typeof CurriculumId.Type;

/** A course as one edition lists it; unique within its curriculum, not across editions. */
export const CurriculumCourseId = IdString.pipe(Schema.brand("CurriculumCourseId"));
export type CurriculumCourseId = typeof CurriculumCourseId.Type;

export const placementSections = ["core", "interest", "elective"] as const;
export type PlacementSection = (typeof placementSections)[number];

export const groupKinds = ["interest", "elective", "activity", "other", "none"] as const;
export type GroupKind = (typeof groupKinds)[number];

export const courseCategories = [
  "Wajib",
  "Wajib minat (WM)",
  "Pilihan bebas (P)",
  "Aktivitas di luar program studi",
  "Slot pilihan",
  "Pilihan agama",
  "Pilihan terjadwal (P)",
  "Wajib terjadwal (W)",
  "Mata kuliah pilihan",
] as const;
export type CourseCategory = (typeof courseCategories)[number];

/** `before`: taken in an earlier semester; `concurrent`: may be taken in the same semester. */
export const prerequisiteTimings = ["before", "concurrent"] as const;
export type PrerequisiteTiming = (typeof prerequisiteTimings)[number];

const SyllabusVersion = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  syllabus: Schema.String,
  references: Schema.Array(Schema.String),
  printedPage: Schema.Int,
  pdfPage: Schema.Int,
});

/** A course's syllabus as the edition's source prints it; repeated headings stay as alternatives. */
export const Syllabus = Schema.Struct({
  ...SyllabusVersion.fields,
  alternatives: Schema.optionalKey(Schema.Array(SyllabusVersion)),
});
export type Syllabus = typeof Syllabus.Type;

/** A choice the roadmap quiz offers, with its explanation. */
export const AcademicOption = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  detail: Schema.String,
});
export type AcademicOption = typeof AcademicOption.Type;
const internshipNotes = { note: Schema.String, noInternshipNote: Schema.NullOr(Schema.String) };

/** The edition's planning rules; course references are `CurriculumCourseId`s of the same edition. */
export const AcademicRules = Schema.Struct({
  choiceDetail: Schema.String,
  interestMode: Schema.Literals(["laboratory", "specialization"]),
  doubleDegreeWithoutInterest: Schema.Boolean,
  excludedCoreIds: Schema.Array(Schema.String),
  preferredElectives: Schema.Record(Schema.String, Schema.Array(Schema.String)),
  internship: Schema.Union([
    Schema.Struct({
      ...internshipNotes,
      kind: Schema.Literal("activity"),
      options: Schema.Array(
        Schema.Struct({ ...AcademicOption.fields, fullSemester: Schema.Boolean }),
      ),
    }),
    Schema.Struct({
      ...internshipNotes,
      kind: Schema.Literal("credited"),
      options: Schema.Array(
        Schema.Struct({
          ...AcademicOption.fields,
          fullSemester: Schema.Boolean,
          courseId: Schema.String,
        }),
      ),
    }),
  ]),
  exposure: Schema.Struct({ internshipDetail: Schema.String, doubleDegreeDetail: Schema.String }),
  scheduling: Schema.Struct({
    graduationIds: Schema.Array(Schema.String),
    proposalId: Schema.String,
    proposalAfterRequirements: Schema.Boolean,
    practicalWorkId: Schema.NullOr(Schema.String),
    beforeDoubleDegree: Schema.Array(
      Schema.Struct({ courseId: Schema.String, semester: Schema.Int }),
    ),
    overflowCourseIds: Schema.Array(Schema.String),
    electiveSemesterStep: Schema.Int,
    communityService: Schema.NullOr(
      Schema.Struct({ courseId: Schema.String, companionIds: Schema.Array(Schema.String) }),
    ),
    starredPrerequisitesConcurrent: Schema.Boolean,
    /** The links a course meets once taken, even without a pass: every one, or those listed. */
    takenPrerequisites: Schema.Union([
      Schema.Literal("all"),
      Schema.Array(Schema.Struct({ source: Schema.String, target: Schema.String })),
    ]),
  }),
});
export type AcademicRules = typeof AcademicRules.Type;

/** The degree's last semester; no edition places a course after it. */
export const finalSemester = 8;

export const Placement = Schema.Struct({
  section: Schema.Literals(placementSections),
  label: Schema.Literals(courseCategories),
  group: Schema.String,
  groupKind: Schema.Literals(groupKinds),
  semester: Schema.NullOr(Schema.Int),
  semesterLabel: Schema.String,
  credits: Schema.NullOr(Schema.Int),
  prerequisiteRaw: Schema.String,
  printedPage: Schema.NullOr(Schema.Int),
  pdfPage: Schema.NullOr(Schema.Int),
});
export type Placement = typeof Placement.Type;

/** A course as one edition lists it, with the code and titles that edition prints. */
export const CurriculumCourse = Schema.Struct({
  id: CurriculumCourseId,
  code: Schema.String,
  title: Schema.String,
  englishTitle: Schema.String,
  placements: Schema.Array(Placement),
});
export type CurriculumCourse = typeof CurriculumCourse.Type;

/** An edition's courses: `all` in listing order; `core` and `electives` are subsets of it. */
export const Curriculum = Schema.Struct({
  id: CurriculumId,
  edition: Schema.String,
  all: Schema.Array(CurriculumCourse),
  core: Schema.Array(CurriculumCourse),
  electives: Schema.Array(CurriculumCourse),
  groups: Schema.Array(
    Schema.Struct({ name: Schema.String, count: Schema.Int, kind: Schema.Literals(groupKinds) }),
  ),
  requiredCredits: Schema.Int,
  totalCredits: Schema.Int,
  summary: Schema.String,
  sourceTitle: Schema.String,
  sourceUrl: Schema.NullOr(Schema.String),
  readingNotes: Schema.Array(Schema.String),
});
export type Curriculum = typeof Curriculum.Type;

/** `source` must be taken before `target`, or with it when `concurrent`. */
export const PrerequisiteRelation = Schema.Struct({
  source: CurriculumCourseId,
  target: CurriculumCourseId,
  timing: Schema.Literals(prerequisiteTimings),
});
export type PrerequisiteRelation = typeof PrerequisiteRelation.Type;

/** Everything the map and the roadmap planner need for one edition. */
export const CurriculumEdition = Schema.Struct({
  curriculum: Curriculum,
  rules: AcademicRules,
  relations: Schema.Array(PrerequisiteRelation),
});
export type CurriculumEdition = typeof CurriculumEdition.Type;

/** The separate topics one edition's syllabus lists for a course, in printed order. */
export const CourseTopics = Schema.Struct({
  curriculumId: CurriculumId,
  courseId: CurriculumCourseId,
  topics: Schema.Array(Schema.String),
});
export type CourseTopics = typeof CourseTopics.Type;
