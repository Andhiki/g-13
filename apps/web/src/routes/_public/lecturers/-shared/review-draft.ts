import type { ReviewCourseOption } from "@/server/reviews/course-search";

/** What the visitor has filled in on the review form. */
export type ReviewDraft = {
  course: ReviewCourseOption | null;
  anonymous: boolean;
  authorName: string;
  termLabel: string;
  body: string;
  ratings: { clarity: number; support: number; organization: number };
};

export function emptyReviewDraft(course: ReviewCourseOption | null): ReviewDraft {
  return {
    course,
    anonymous: true,
    authorName: "",
    termLabel: "",
    body: "",
    ratings: { clarity: 0, support: 0, organization: 0 },
  };
}
