import { courseCategories, groupKinds, placementSections } from "@g13/domain/curricula";
import {
  AdminFormField,
  AdminFormRow,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { EnumBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import { Select } from "@/ui/select";
import { groupKindAppearance, sectionAppearance } from "../-client/curriculum-enums";
import { categoryAppearance } from "@/curriculum/category-appearance";
import type { EnumAppearance } from "@/curriculum/category-appearance";
import type { PlacementDraft, PlacementErrors } from "../-client/placement-draft";
import { Typography } from "@/ui/typography";

function Choice<T extends string>({
  id,
  value,
  options,
  appearances,
  onChange,
}: {
  id: string;
  value: T;
  options: readonly T[];
  appearances: Record<T, EnumAppearance>;
  onChange: (value: T) => void;
}) {
  return (
    <Select.Root
      value={value}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate === next);
        if (option) onChange(option);
      }}
    >
      <Select.Trigger id={id} className="h-auto min-h-9 py-[7px] sm:pointer-fine:min-h-8">
        <Select.Value>{() => <EnumBadge appearance={appearances[value]} />}</Select.Value>
      </Select.Trigger>
      <Select.Content>
        {options.map((option) => (
          <Select.Item key={option} value={option}>
            <EnumBadge appearance={appearances[option]} />
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

/** The fields of one placement: where the document lists the course and how. */
export function PlacementFields({
  draft,
  errors,
  onChange,
}: {
  draft: PlacementDraft;
  errors: PlacementErrors;
  onChange: (draft: PlacementDraft) => void;
}) {
  const set = <K extends keyof PlacementDraft>(field: K, value: PlacementDraft[K]) =>
    onChange({ ...draft, [field]: value });
  return (
    <>
      <AdminFormRow label="Section" htmlFor="placement-section">
        <Choice
          id="placement-section"
          value={draft.section}
          options={placementSections}
          appearances={sectionAppearance}
          onChange={(value) => set("section", value)}
        />
      </AdminFormRow>
      <AdminFormRow label="Category" htmlFor="placement-category">
        <Choice
          id="placement-category"
          value={draft.label}
          options={courseCategories}
          appearances={categoryAppearance}
          onChange={(value) => set("label", value)}
        />
      </AdminFormRow>
      <AdminFormRow label="Group" optional>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminFormField
            id="placement-group"
            name="group"
            label="Name"
            maxLength={120}
            placeholder="Pilihan bebas"
            value={draft.group}
            onChange={(value) => set("group", value)}
          />
          <div>
            <Typography
              as="label"
              variant="labelSmall"
              color="strong"
              htmlFor="placement-group-kind"
              className="mb-1.5 block"
            >
              Kind
            </Typography>
            <Choice
              id="placement-group-kind"
              value={draft.groupKind}
              options={groupKinds}
              appearances={groupKindAppearance}
              onChange={(value) => set("groupKind", value)}
            />
          </div>
        </div>
      </AdminFormRow>
      <AdminFormRow label="Semester and SKS" optional>
        <div className="grid gap-3 sm:grid-cols-3">
          <AdminFormField
            id="placement-semester"
            name="semester"
            label="Number"
            type="number"
            inputMode="numeric"
            maxLength={1}
            placeholder="3"
            value={draft.semester}
            error={errors.semester}
            onChange={(value) => set("semester", value)}
          />
          <AdminFormField
            id="placement-semester-label"
            name="semesterLabel"
            label="As printed"
            maxLength={40}
            placeholder="3"
            value={draft.semesterLabel}
            onChange={(value) => set("semesterLabel", value)}
          />
          <AdminFormField
            id="placement-credits"
            name="credits"
            label="SKS"
            type="number"
            inputMode="numeric"
            maxLength={2}
            placeholder="3"
            value={draft.credits}
            error={errors.credits}
            onChange={(value) => set("credits", value)}
          />
        </div>
      </AdminFormRow>
      <AdminFormRow label="Printed prerequisites" htmlFor="placement-prerequisites">
        <AdminFormField
          id="placement-prerequisites"
          name="prerequisiteRaw"
          maxLength={500}
          placeholder="Basis Data (3)"
          value={draft.prerequisiteRaw}
          onChange={(value) => set("prerequisiteRaw", value)}
        />
      </AdminFormRow>
      <AdminFormRow label="Source page" optional>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminFormField
            id="placement-printed-page"
            name="printedPage"
            label="Printed"
            type="number"
            inputMode="numeric"
            maxLength={4}
            placeholder="12"
            value={draft.printedPage}
            error={errors.printedPage}
            onChange={(value) => set("printedPage", value)}
          />
          <AdminFormField
            id="placement-pdf-page"
            name="pdfPage"
            label="PDF"
            type="number"
            inputMode="numeric"
            maxLength={4}
            placeholder="27"
            value={draft.pdfPage}
            error={errors.pdfPage}
            onChange={(value) => set("pdfPage", value)}
          />
        </div>
      </AdminFormRow>
    </>
  );
}
