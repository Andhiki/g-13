import { Modal } from "@/ui/modal";
import type { SubmittedReview } from "../-client/mutations";
import type { ReviewCourseOption } from "@/server/reviews/course-search";
import { ReviewSubmissionForm } from "./ReviewSubmissionForm";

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
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
