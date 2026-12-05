import { Schema } from "effect";
import { CourseId } from "./courses";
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

const AcademicOption = { value: Schema.String, label: Schema.String, detail: Schema.String };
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
      options: Schema.Array(Schema.Struct({ ...AcademicOption, fullSemester: Schema.Boolean })),
    }),
    Schema.Struct({
      ...internshipNotes,
      kind: Schema.Literal("credited"),
      options: Schema.Array(
        Schema.Struct({ ...AcademicOption, fullSemester: Schema.Boolean, courseId: Schema.String }),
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
  }),
});
export type AcademicRules = typeof AcademicRules.Type;

export const Curriculum = Schema.Struct({
  id: CurriculumId,
  edition: Schema.String,
  summary: Schema.String,
  sourceTitle: Schema.String,
  sourceUrl: Schema.NullOr(Schema.String),
  requiredCredits: Schema.Int,
  totalCredits: Schema.Int,
  readingNotes: Schema.Array(Schema.String),
  academicRules: AcademicRules,
});
export type Curriculum = typeof Curriculum.Type;

export const CurriculumCourse = Schema.Struct({
  curriculumId: CurriculumId,
  id: CurriculumCourseId,
  position: Schema.Int,
  /** The catalog course lecturers and reviews use; null for slots and activities outside it. */
  courseId: Schema.NullOr(CourseId),
  code: Schema.String,
  title: Schema.String,
  englishTitle: Schema.String,
  syllabus: Schema.NullOr(Syllabus),
});
export type CurriculumCourse = typeof CurriculumCourse.Type;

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
