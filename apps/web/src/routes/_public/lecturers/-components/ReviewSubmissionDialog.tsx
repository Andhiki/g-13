import { lazy, useState } from "react";
import { DeferredContent } from "@/ui/deferred-content";
import { Loading } from "@/ui/loading";
import { Modal } from "@/ui/modal";
import type { SubmittedReview } from "../-client/mutations";
import { emptyReviewDraft } from "../-shared/review-draft";
import type { ReviewDraft } from "../-shared/review-draft";
import type { ReviewCourseOption } from "@/server/reviews/course-search";

const ReviewSubmissionForm = lazy(() =>
  import("./ReviewSubmissionForm").then((module) => ({ default: module.ReviewSubmissionForm })),
);

export function ReviewSubmissionDialog({
  initialCourse,
  taughtCourses,
  lecturerId,
  lecturerName,
  browserId,
  open,
  onClose,
  onSubmitted,
}: {
  initialCourse?: ReviewCourseOption;
  taughtCourses: readonly ReviewCourseOption[];
  lecturerId: string;
  lecturerName: string;
  browserId: string | null;
  open: boolean;
  onClose: () => void;
  onSubmitted: (result: SubmittedReview) => void;
}) {
  // Kept here, outside the closing dialog, so a stray click does not lose what was written.
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  return (
    <Modal.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <Modal.Content aria-describedby={undefined} className="max-w-[760px]">
        {open && (
          <DeferredContent fallback={<Loading />}>
            <ReviewSubmissionForm
              draft={draft ?? emptyReviewDraft(initialCourse ?? null)}
              onDraftChange={setDraft}
              taughtCourses={taughtCourses}
              lecturerId={lecturerId}
              lecturerName={lecturerName}
              browserId={browserId}
              onClose={onClose}
              onSubmitted={(result) => {
                setDraft(null);
                onSubmitted(result);
              }}
            />
          </DeferredContent>
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
