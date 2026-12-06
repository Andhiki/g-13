import {
  courseCategories,
  groupKinds,
  placementSections,
  type Placement,
} from "@g13/domain/curricula";
import {
  AdminFormField,
  AdminFormRow,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { Select } from "@/ui/select";
import { Typography } from "@/ui/typography";

/** A placement as the form edits it: numbers stay text until the form is submitted. */
export type PlacementDraft = Omit<Placement, "semester" | "credits" | "printedPage" | "pdfPage"> & {
  semester: string;
  credits: string;
  printedPage: string;
  pdfPage: string;
};

type NumberField = "semester" | "credits" | "printedPage" | "pdfPage";
export type PlacementErrors = Partial<Record<NumberField | "group" | "semesterLabel", string>>;

export const emptyPlacement: PlacementDraft = {
  section: "core",
  label: "Wajib",
  group: "Wajib",
  groupKind: "none",
  semester: "",
  semesterLabel: "",
  credits: "",
  prerequisiteRaw: "-",
  printedPage: "",
  pdfPage: "",
};

export function placementDraft(placement: Placement): PlacementDraft {
  const text = (value: number | null) => (value === null ? "" : String(value));
  return {
    ...placement,
    semester: text(placement.semester),
    credits: text(placement.credits),
    printedPage: text(placement.printedPage),
    pdfPage: text(placement.pdfPage),
  };
}

/** The placement the draft describes, or the fields to fix. Empty numbers are unknown. */
export function placementFromDraft(
  draft: PlacementDraft,
): { placement: Placement } | { errors: PlacementErrors } {
  const errors: PlacementErrors = {};
  const number = (field: NumberField, min: number) => {
    const value = draft[field].trim();
    if (value === "") return null;
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= min) return parsed;
    errors[field] = `Enter a whole number of at least ${min}, or leave it empty.`;
    return null;
  };
  const placement = {
    ...draft,
    group: draft.group.trim(),
    semesterLabel: draft.semesterLabel.trim(),
    prerequisiteRaw: draft.prerequisiteRaw.trim(),
    semester: number("semester", 1),
    credits: number("credits", 0),
    printedPage: number("printedPage", 1),
    pdfPage: number("pdfPage", 1),
  };
  if (placement.group === "") errors.group = "Enter the group the document lists it under.";
  if (placement.semester !== null && placement.semesterLabel === "")
    placement.semesterLabel = String(placement.semester);
  return Object.keys(errors).length > 0 ? { errors } : { placement };
}

const sectionLabels: Record<Placement["section"], string> = {
  core: "Core",
  interest: "Interest",
  elective: "Elective",
};

const groupKindLabels: Record<Placement["groupKind"], string> = {
  interest: "Interest",
  elective: "Elective",
  activity: "Activity",
  other: "Other",
  none: "None",
};

function Choice<T extends string>({
  id,
  value,
  options,
  labelOf,
  onChange,
}: {
  id: string;
  value: T;
  options: readonly T[];
  labelOf: (option: T) => string;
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
        <Select.Value />
      </Select.Trigger>
      <Select.Content>
        {options.map((option) => (
          <Select.Item key={option} value={option}>
            {labelOf(option)}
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
          labelOf={(option) => sectionLabels[option]}
          onChange={(value) => set("section", value)}
        />
      </AdminFormRow>
      <AdminFormRow label="Category" htmlFor="placement-category">
        <Choice
          id="placement-category"
          value={draft.label}
          options={courseCategories}
          labelOf={(option) => option}
          onChange={(value) => set("label", value)}
        />
      </AdminFormRow>
      <AdminFormRow label="Group">
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminFormField
            id="placement-group"
            name="group"
            label="Name"
            maxLength={120}
            placeholder="Pilihan bebas"
            value={draft.group}
            error={errors.group}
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
              labelOf={(option) => groupKindLabels[option]}
              onChange={(value) => set("groupKind", value)}
            />
          </div>
        </div>
      </AdminFormRow>
      <AdminFormRow label="Semester" optional>
        <div className="grid gap-3 sm:grid-cols-3">
          <AdminFormField
            id="placement-semester"
            name="semester"
            label="Number"
            type="number"
            inputMode="numeric"
            maxLength={2}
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
            error={errors.semesterLabel}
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
