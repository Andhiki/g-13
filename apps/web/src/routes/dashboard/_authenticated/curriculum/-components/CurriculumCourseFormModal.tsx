import { useState } from "react";
import { CurriculumCourseId } from "@g13/domain/curricula";
import type { Placement } from "@g13/domain/curricula";
import {
  AdminForm,
  AdminFormField,
  AdminFormModal,
  AdminFormRow,
  BilingualFormFields,
  useFormFields,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { CurriculumCourseDetails } from "@/server/curricula/schemas";
import { fieldMessages, validateInput } from "@/server/validation";
import type { AdminCurriculumCourse } from "../-client/curriculum-course";
import { emptyPlacement, placementFromDraft } from "../-client/placement-draft";
import type { PlacementErrors } from "../-client/placement-draft";
import { PlacementFields } from "./PlacementFields";

export type CurriculumCourseFormValues = Omit<CurriculumCourseDetails, "id"> & {
  id: CurriculumCourseId;
  placement: Placement | null;
};

type CurriculumCourseFormProps = {
  course: AdminCurriculumCourse | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: CurriculumCourseFormValues) => void;
};

/** Adds a course with its first placement, or edits an existing course's code and titles. */
export function CurriculumCourseFormModal({
  open,
  ...props
}: CurriculumCourseFormProps & { open: boolean }) {
  return (
    <AdminFormModal
      open={open}
      pending={props.pending}
      formKey={props.course?.id ?? "new"}
      contentClassName="max-w-[640px]"
      onClose={props.onClose}
    >
      <CurriculumCourseFormBody {...props} />
    </AdminFormModal>
  );
}

function CurriculumCourseFormBody({
  course,
  pending,
  error,
  onClose,
  onSubmit,
}: CurriculumCourseFormProps) {
  const editing = course !== null;
  const form = useFormFields({
    id: course?.id ?? "",
    code: course?.code ?? "",
    title: course?.title ?? "",
    englishTitle: course?.englishTitle ?? "",
  });
  const [placement, setPlacement] = useState(emptyPlacement);
  const [placementErrors, setPlacementErrors] = useState<PlacementErrors>({});

  return (
    <AdminForm
      title={editing ? "Edit course" : "Add course"}
      submitLabel={editing ? "Save changes" : "Add course"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const parsed = validateInput(CurriculumCourseDetails, form.values);
        const listed = editing ? null : placementFromDraft(placement);
        if (!parsed.success) {
          form.setErrors(fieldMessages(parsed.issues, ["id", "code", "title", "englishTitle"]));
        }
        if (listed && "errors" in listed) setPlacementErrors(listed.errors);
        if (!parsed.success || (listed && "errors" in listed)) return false;
        onSubmit({
          ...parsed.value,
          id: CurriculumCourseId.make(parsed.value.id),
          placement: listed ? listed.placement : null,
        });
      }}
    >
      <AdminFormRow label="ID" htmlFor="curriculum-course-id">
        <AdminFormField
          id="curriculum-course-id"
          maxLength={128}
          placeholder="PACS262301"
          readOnly={editing}
          {...form.field("id")}
        />
      </AdminFormRow>
      <AdminFormRow label="Code" htmlFor="curriculum-course-code" optional>
        <AdminFormField
          id="curriculum-course-code"
          maxLength={40}
          placeholder="PACS262301"
          {...form.field("code")}
        />
      </AdminFormRow>
      <AdminFormRow label="Title">
        <BilingualFormFields
          maxLength={200}
          idField={{
            id: "curriculum-course-title",
            placeholder: "Basis Data",
            ...form.field("title"),
          }}
          enField={{
            id: "curriculum-course-english-title",
            placeholder: "Database",
            ...form.field("englishTitle"),
          }}
        />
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
