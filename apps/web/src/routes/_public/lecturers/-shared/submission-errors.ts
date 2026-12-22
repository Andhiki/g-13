import { isSubmissionField, ReviewSubmission } from "@/server/reviews/schemas";
import type { ReviewSubmissionInput, SubmissionField } from "@/server/reviews/schemas";

export type SubmissionErrors = Partial<Record<SubmissionField, string>>;

const messages: Record<SubmissionField, string> = {
  lecturerId: "Select a lecturer.",
  courseId: "Select a course from the results.",
  termLabel: "Enter a term using 1–60 characters.",
  anonymous: "Choose how your name is displayed.",
  authorName: "Enter a display name using 1–80 characters.",
  clarity: "Choose a rating from 1 to 5.",
  support: "Choose a rating from 1 to 5.",
  organization: "Choose a rating from 1 to 5.",
  body: "Describe your experience using 20–1,000 characters.",
};

export function getSubmissionErrors(value: ReviewSubmissionInput): SubmissionErrors {
  const errors: SubmissionErrors = {};
  const result = ReviewSubmission["~standard"].validate(value);
  if (result instanceof Promise || !result.issues) return errors;
  for (const issue of result.issues) {
    const segment = issue.path?.[0];
    const field = typeof segment === "object" ? segment.key : segment;
    if (isSubmissionField(field)) errors[field] = messages[field];
  }
  return errors;
}
