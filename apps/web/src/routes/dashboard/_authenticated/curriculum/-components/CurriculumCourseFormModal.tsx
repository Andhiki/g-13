import { useState } from "react";
import type { Placement } from "@g13/domain/curricula";
import {
  AdminForm,
  AdminFormField,
  AdminFormModal,
  AdminFormRow,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { CurriculumCourseDetails } from "@/server/curricula/schemas";
import { fieldMessages, validateInput } from "@/server/validation";
import type { AdminCurriculumCourse } from "../-client/curriculum-course";
import { emptyPlacement, placementFromDraft } from "../-client/placement-draft";
import type { PlacementErrors } from "../-client/placement-draft";
import { PlacementFields } from "./PlacementFields";

type DetailErrors = Partial<Record<keyof CurriculumCourseDetails, string>>;

export type CurriculumCourseFormValues = CurriculumCourseDetails & { placement: Placement | null };

/** Adds a course with its first placement, or edits an existing course's code and titles. */
export function CurriculumCourseFormModal({
  open,
  course,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  course: AdminCurriculumCourse | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: CurriculumCourseFormValues) => void;
}) {
  return (
    <AdminFormModal
      open={open}
      pending={pending}
      contentClassName="max-w-[640px]"
      onClose={onClose}
    >
      <CourseFormBody
        key={course?.id ?? "new"}
        course={course}
        pending={pending}
        error={error}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </AdminFormModal>
  );
}

function CourseFormBody({
  course,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  course: AdminCurriculumCourse | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: CurriculumCourseFormValues) => void;
}) {
  const editing = course !== null;
  const [details, setDetails] = useState({
    id: course?.id ?? "",
    code: course?.code ?? "",
    title: course?.title ?? "",
    englishTitle: course?.englishTitle ?? "",
  });
  const [placement, setPlacement] = useState(emptyPlacement);
  const [errors, setErrors] = useState<DetailErrors>({});
  const [placementErrors, setPlacementErrors] = useState<PlacementErrors>({});
  const field = (name: keyof CurriculumCourseDetails) => ({
    value: details[name],
    error: errors[name],
    onChange: (value: string) => {
      setDetails((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  return (
    <AdminForm
      title={editing ? "Edit course" : "Add course"}
      submitLabel={editing ? "Save changes" : "Add course"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const parsed = validateInput(CurriculumCourseDetails, details);
        const listed = editing ? null : placementFromDraft(placement);
        if (!parsed.success) {
          setErrors(fieldMessages(parsed.issues, ["id", "code", "title", "englishTitle"]));
        }
        if (listed && "errors" in listed) setPlacementErrors(listed.errors);
        if (!parsed.success || (listed && "errors" in listed)) return false;
        onSubmit({ ...parsed.value, placement: listed ? listed.placement : null });
      }}
    >
      <AdminFormRow label="ID" htmlFor="curriculum-course-id">
        <AdminFormField
          id="curriculum-course-id"
          name="id"
          maxLength={128}
          placeholder="PACS262301"
          readOnly={editing}
          {...field("id")}
        />
      </AdminFormRow>
      <AdminFormRow label="Code" htmlFor="curriculum-course-code" optional>
        <AdminFormField
          id="curriculum-course-code"
          name="code"
          maxLength={40}
          placeholder="PACS262301"
          {...field("code")}
        />
      </AdminFormRow>
      <AdminFormRow label="Title">
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminFormField
            id="curriculum-course-title"
            name="title"
            label="Indonesian"
            maxLength={200}
            placeholder="Basis Data"
            {...field("title")}
          />
          <AdminFormField
            id="curriculum-course-english-title"
            name="englishTitle"
            label="English"
            maxLength={200}
            placeholder="Database"
            {...field("englishTitle")}
          />
        </div>
      </AdminFormRow>
      {!editing && (
        <PlacementFields
          draft={placement}
          errors={placementErrors}
          onChange={(next) => {
            setPlacement(next);
            setPlacementErrors({});
          }}
        />
      )}
    </AdminForm>
  );
}
