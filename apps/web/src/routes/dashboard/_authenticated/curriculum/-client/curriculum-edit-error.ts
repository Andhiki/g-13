import { actionError } from "@/routes/dashboard/_authenticated/-client/action-error";
import { curriculumEditRejection } from "@/server/curricula/errors";

const rejections = {
  "id-taken": "Another course in this edition has that ID.",
  "in-rules": "The roadmap's planning rules use this course, so it can't be removed.",
  "last-placement": "A course needs at least one placement. Remove the course instead.",
};

/** The message for a failed curriculum edit. */
export function curriculumEditError(error: unknown, fallback: string): string {
  const reason = curriculumEditRejection(error);
  return reason ? rejections[reason] : actionError(error, fallback);
}
