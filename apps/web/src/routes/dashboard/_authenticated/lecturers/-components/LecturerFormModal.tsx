import {
  AdminForm,
  AdminFormField,
  useFormFields,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { LecturerFields } from "@/server/lecturers/schemas";
import { validateInput } from "@/server/validation";
import type { AdminLecturer } from "./AdminLecturerRow";

export function LecturerForm({
  lecturer,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  lecturer: AdminLecturer | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: LecturerFields) => void;
}) {
  const form = useFormFields({ name: lecturer?.name ?? "" });
  const editing = lecturer !== null;

  return (
    <AdminForm
      title={editing ? "Edit lecturer" : "Add lecturer"}
      submitLabel={editing ? "Save changes" : "Add lecturer"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const parsed = validateInput(LecturerFields, form.values);
        if (!parsed.success) {
          form.setError("name", parsed.issues[0]?.message);
          return false;
        }
        form.setErrors({});
        onSubmit(parsed.value);
      }}
    >
      <AdminFormField
        id="lecturer-name"
        label="Full name"
        maxLength={120}
        placeholder="e.g. Ahmad Ashari"
        {...form.field("name")}
      />
    </AdminForm>
  );
}
