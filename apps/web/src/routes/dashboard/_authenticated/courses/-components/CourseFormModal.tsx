import {
  AdminForm,
  AdminFormField,
  AdminFormRow,
  BilingualFormFields,
  useFormFields,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { CourseFields } from "@/server/courses/schemas";
import { fieldMessages, validateInput } from "@/server/validation";
import type { AdminCourse } from "./AdminCourseRow";

export function CourseForm({
  course,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  course: AdminCourse | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: CourseFields) => void;
}) {
  const form = useFormFields({
    code: course?.code ?? "",
    nameId: course?.nameId ?? "",
    nameEn: course?.nameEn ?? "",
  });
  const editing = course !== null;

  return (
    <AdminForm
      title={editing ? "Edit course" : "Add course"}
      submitLabel={editing ? "Save changes" : "Add course"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const parsed = validateInput(CourseFields, form.values);
        if (!parsed.success) {
          form.setErrors(fieldMessages(parsed.issues, ["code", "nameId", "nameEn"]));
          return false;
        }
        form.setErrors({});
        onSubmit(parsed.value);
      }}
    >
      <AdminFormRow label="Code" htmlFor="course-code">
        <AdminFormField
          id="course-code"
          maxLength={40}
          placeholder="PACS262301"
          readOnly={editing}
          {...form.field("code")}
        />
      </AdminFormRow>
      <AdminFormRow label="Name">
        <BilingualFormFields
          maxLength={200}
          idField={{ id: "course-name-id", placeholder: "Basis Data", ...form.field("nameId") }}
          enField={{ id: "course-name-en", placeholder: "Database", ...form.field("nameEn") }}
        />
      </AdminFormRow>
    </AdminForm>
  );
}
