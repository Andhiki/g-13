import { lazy } from "react";
import { DeferredContent } from "@/ui/deferred-content";
import { Loading } from "@/ui/loading";
import { Modal } from "@/ui/modal";
import type { SubmittedReview } from "../-client/mutations";
import type { ReviewCourseOption } from "@/server/reviews/course-search";

const ReviewSubmissionForm = lazy(() =>
  import("./ReviewSubmissionForm").then((module) => ({ default: module.ReviewSubmissionForm })),
);

export function ReviewSubmissionDialog({
  initialCourse,
  taughtCourses,
  lecturerId,
  lecturerName,
  courseId,
  browserId,
  open,
  onClose,
  onSubmitted,
}: {
  initialCourse?: ReviewCourseOption;
  taughtCourses: readonly ReviewCourseOption[];
  lecturerId: string;
  lecturerName: string;
  courseId: string;
  browserId: string | null;
  open: boolean;
  onClose: () => void;
  onSubmitted: (result: SubmittedReview) => void;
}) {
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
              initialCourse={initialCourse}
              taughtCourses={taughtCourses}
              lecturerId={lecturerId}
              lecturerName={lecturerName}
              initialCourseId={courseId}
              browserId={browserId}
              onClose={onClose}
              onSubmitted={onSubmitted}
            />
          </DeferredContent>
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
