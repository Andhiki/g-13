export type ExamPaper = {
  id: string;
  name: string;
  exam: "UTS" | "UAS" | null;
  mimeType: string;
  createdAt: string | null;
  sourceFolderId: string;
};

export type ExamYear = { name: string; createdAt: string | null; papers: ExamPaper[] };

/** What the archive root needs to list and search a course. */
export type ExamCourseSummary = { id: string; name: string };

/** Paper metadata for one course, kept in its own module so it loads on demand. */
export type ExamCourseDetail = { sourceFolderId: string; years: ExamYear[] };

export type ExamCourse = ExamCourseSummary & ExamCourseDetail;

export type ExamCourseEntry = ExamCourseSummary & {
  load: () => Promise<{ default: ExamCourseDetail }>;
};

/** The archive root or one course. A course lists its papers from every year on one page. */
export type ArchiveLocation = [] | [courseId: string];
