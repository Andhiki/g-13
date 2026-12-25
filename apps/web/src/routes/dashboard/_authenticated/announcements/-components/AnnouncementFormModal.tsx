import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { announcementVariants } from "@g13/domain/announcements";
import type { AnnouncementVariant } from "@g13/domain/announcements";
import {
  AdminForm,
  AdminFormField,
  AdminFormModal,
  AdminFormRow,
  BilingualFormFields,
  useFormFields,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import {
  AnnouncementFields,
  announcementFieldNames,
  ANNOUNCEMENT_BODY_MAX_LENGTH,
  ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH,
  ANNOUNCEMENT_CTA_LINK_MAX_LENGTH,
  ANNOUNCEMENT_TITLE_MAX_LENGTH,
} from "@/server/announcements/schemas";
import { fieldMessages, validateInput } from "@/server/validation";
import { announcementSurfaces } from "@/ui/announcement-copy";
import { DateTimeField } from "@/ui/date-time-field";
import type { DateTimeFieldHandle } from "@/ui/date-time-field";
import {
  dateTimePartsToTimestamp,
  EMPTY_DATE_TIME_PARTS,
  hasPartialDateTime,
  timestampToDateTimeParts,
} from "@/ui/date-time-value";
import type { DateTimeControlIssue, DateTimeParts } from "@/ui/date-time-value";
import { SegmentedControl } from "@/ui/segmented-control";
import { Switch } from "@/ui/switch";
import { Typography } from "@/ui/typography";
import type { AdminAnnouncement } from "./AdminAnnouncementRow";
import { AnnouncementPreview } from "./AnnouncementPreview";

const variantLabels = { primary: "Primary", error: "Error", neutral: "Neutral" } satisfies Record<
  AnnouncementVariant,
  string
>;

const scheduleFields = ["startsAt", "endsAt", "countdownAt"] as const;
type ScheduleField = (typeof scheduleFields)[number];
type FieldErrors = Partial<Record<keyof AnnouncementFields, string>>;
type DateTimeErrorParts = Partial<Record<ScheduleField, "date" | "time" | "both">>;

export type AnnouncementDraft = {
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
  ctaHref: string;
  ctaOpenInNewTab: boolean;
  ctaLabelId: string;
  ctaLabelEn: string;
  startsAt: DateTimeParts;
  endsAt: DateTimeParts;
  countdownAt: DateTimeParts;
  variant: AnnouncementVariant;
  enabled: boolean;
};

type AnnouncementFormProps = {
  announcement: AdminAnnouncement | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: AnnouncementFields) => void;
};

function createAnnouncementDraft(announcement: AdminAnnouncement | null): AnnouncementDraft {
  return {
    titleId: announcement?.titleId ?? "",
    titleEn: announcement?.titleEn ?? "",
    bodyId: announcement?.bodyId ?? "",
    bodyEn: announcement?.bodyEn ?? "",
    ctaHref: announcement?.ctaHref ?? "",
    ctaOpenInNewTab: announcement?.ctaOpenInNewTab ?? false,
    ctaLabelId: announcement?.ctaLabelId ?? "",
    ctaLabelEn: announcement?.ctaLabelEn ?? "",
    startsAt: timestampToDateTimeParts(announcement ? announcement.startsAt.getTime() : Date.now()),
    endsAt: announcement?.endsAt
      ? timestampToDateTimeParts(announcement.endsAt.getTime())
      : EMPTY_DATE_TIME_PARTS,
    countdownAt: announcement?.countdownAt
      ? timestampToDateTimeParts(announcement.countdownAt.getTime())
      : EMPTY_DATE_TIME_PARTS,
    variant: announcement?.variant ?? "primary",
    enabled: announcement?.enabled ?? true,
  };
}

function parseAnnouncementDraft(
  draft: AnnouncementDraft,
  issues: Record<ScheduleField, DateTimeControlIssue | null>,
) {
  const errors: FieldErrors = {};
  const errorParts: DateTimeErrorParts = {};
  const timestamps = {
    startsAt: dateTimePartsToTimestamp(draft.startsAt),
    endsAt: dateTimePartsToTimestamp(draft.endsAt),
    countdownAt: dateTimePartsToTimestamp(draft.countdownAt),
  };

  for (const field of scheduleFields) {
    const issue = issues[field];
    if (issue) {
      errors[field] = issue.message;
      errorParts[field] = issue.part;
    } else if (field !== "startsAt" && hasPartialDateTime(draft[field])) {
      errors[field] = "Pick a date or clear the time.";
      errorParts[field] = "both";
    } else if (
      field === "countdownAt" &&
      draft.countdownAt.date !== null &&
      timestamps.countdownAt === null
    ) {
      errors.countdownAt = "The countdown target must be after Jan 1, 1970.";
      errorParts.countdownAt = "both";
    }
  }

  const parsed = validateInput(AnnouncementFields, {
    ...draft,
    startsAt: timestamps.startsAt ?? 0,
    endsAt: timestamps.endsAt,
    countdownAt: timestamps.countdownAt,
  });
  if (!parsed.success) {
    Object.assign(errors, { ...fieldMessages(parsed.issues, announcementFieldNames), ...errors });
  }
  if (Object.keys(errors).length > 0 || !parsed.success) {
    return { ok: false as const, errors, errorParts };
  }
  return { ok: true as const, data: parsed.value };
}

export function AnnouncementFormModal({
  open,
  children,
  ...props
}: AnnouncementFormProps & { open: boolean; children?: ReactNode }) {
  return (
    <AdminFormModal
      open={open}
      pending={props.pending}
      formKey={props.announcement?.id ?? "new"}
      contentClassName="max-w-[760px]"
      onClose={props.onClose}
    >
      <AnnouncementFormBody {...props} />
      {children}
    </AdminFormModal>
  );
}

function AnnouncementVariantField({
  value,
  disabled,
  onChange,
}: {
  value: AnnouncementVariant;
  disabled: boolean;
  onChange: (value: AnnouncementVariant) => void;
}) {
  return (
    <AdminFormRow label="Variant" centered>
      <SegmentedControl.Root
        aria-label="Variant"
        name="variant"
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const option = announcementVariants.find((candidate) => candidate === next);
          if (option) onChange(option);
        }}
        className="w-fit"
      >
        <SegmentedControl.Indicator />
        {announcementVariants.map((option) => (
          <SegmentedControl.Item key={option} value={option}>
            <span
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-full ${announcementSurfaces[option]}`}
            />
            {variantLabels[option]}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl.Root>
    </AdminFormRow>
  );
}

function AnnouncementFormBody({
  announcement,
  pending,
  error,
  onClose,
  onSubmit,
}: AnnouncementFormProps) {
  const form = useFormFields(() => createAnnouncementDraft(announcement));
  const [errorParts, setErrorParts] = useState<DateTimeErrorParts>({});
  const startsAtRef = useRef<DateTimeFieldHandle>(null);
  const endsAtRef = useRef<DateTimeFieldHandle>(null);
  const countdownAtRef = useRef<DateTimeFieldHandle>(null);
  const editing = announcement !== null;

  const clearScheduleError = (field: ScheduleField) => {
    form.clearError(field);
    setErrorParts((current) => ({ ...current, [field]: undefined }));
  };

  const scheduleField = (field: ScheduleField, id: string, label: string, required = false) => ({
    id,
    name: field,
    label,
    value: form.values[field],
    required,
    optional: !required,
    disabled: pending,
    error: form.errors[field],
    errorPart: errorParts[field],
    onChange: (value: DateTimeParts) => {
      form.setValue(field, value);
      setErrorParts((current) => ({ ...current, [field]: undefined }));
    },
    onInputActivity: () => clearScheduleError(field),
  });

  return (
    <AdminForm
      title={editing ? "Edit announcement" : "Add announcement"}
      submitLabel={editing ? "Save changes" : "Add announcement"}
      pending={pending}
      error={error}
      beforeFields={<AnnouncementPreview draft={form.values} />}
      onClose={onClose}
      onSubmit={() => {
        const result = parseAnnouncementDraft(form.values, {
          startsAt: startsAtRef.current?.getIssue() ?? null,
          endsAt: endsAtRef.current?.getIssue() ?? null,
          countdownAt: countdownAtRef.current?.getIssue() ?? null,
        });
        if (!result.ok) {
          form.setErrors(result.errors);
          setErrorParts(result.errorParts);
          return false;
        }
        form.setErrors({});
        setErrorParts({});
        onSubmit(result.data);
      }}
    >
      <div className="divide-y divide-stroke-soft-200 *:space-y-4 *:py-5 *:first:pt-0 *:last:pb-0">
        <section aria-label="Content">
          <AnnouncementVariantField
            value={form.values.variant}
            disabled={pending}
            onChange={(value) => form.setValue("variant", value)}
          />
          <AdminFormRow label="Title">
            <BilingualFormFields
              maxLength={ANNOUNCEMENT_TITLE_MAX_LENGTH}
              idField={{
                id: "announcement-title-id",
                placeholder: "Jadwal UTS",
                ...form.field("titleId"),
              }}
              enField={{
                id: "announcement-title-en",
                placeholder: "Midterm schedule",
                ...form.field("titleEn"),
              }}
            />
          </AdminFormRow>
          <AdminFormRow label="Message">
            <BilingualFormFields
              maxLength={ANNOUNCEMENT_BODY_MAX_LENGTH}
              multiline
              rows={2}
              showCounter
              idField={{
                id: "announcement-body-id",
                placeholder: "Jadwal UTS sudah terbit, cek arsip ujian.",
                ...form.field("bodyId"),
              }}
              enField={{
                id: "announcement-body-en",
                placeholder: "Midterm schedule is out, check the exam archive.",
                ...form.field("bodyEn"),
              }}
            />
          </AdminFormRow>
        </section>

        <section aria-label="Call-to-action button">
          <AdminFormRow label="Button" optional>
            <div className="space-y-3">
              <AdminFormField
                id="announcement-cta-href"
                label="Link"
                maxLength={ANNOUNCEMENT_CTA_LINK_MAX_LENGTH}
                placeholder="https://example.com or /exam"
                {...form.field("ctaHref")}
                onChange={(value) => {
                  form.setValue("ctaHref", value);
                  if (!value.trim()) form.setValue("ctaOpenInNewTab", false);
                }}
              />
              <BilingualFormFields
                maxLength={ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH}
                idField={{
                  id: "announcement-cta-label-id",
                  placeholder: "Learn more",
                  ...form.field("ctaLabelId"),
                }}
                enField={{
                  id: "announcement-cta-label-en",
                  placeholder: "Learn more",
                  ...form.field("ctaLabelEn"),
                }}
              />
              {form.values.ctaHref.trim() && (
                <div className="flex items-center justify-between gap-2">
                  <Typography as="label" htmlFor="announcement-cta-new-tab" variant="labelSmall">
                    Open in new tab
                  </Typography>
                  <Switch.Root
                    id="announcement-cta-new-tab"
                    checked={form.values.ctaOpenInNewTab}
                    onCheckedChange={(checked) => form.setValue("ctaOpenInNewTab", checked)}
                  />
                </div>
              )}
            </div>
          </AdminFormRow>
        </section>

        <section aria-label="Schedule">
          <AdminFormRow label="Schedule">
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <DateTimeField
                  ref={startsAtRef}
                  {...scheduleField("startsAt", "announcement-starts-at", "Starts", true)}
                />
                <DateTimeField
                  ref={endsAtRef}
                  {...scheduleField("endsAt", "announcement-ends-at", "Ends (optional)")}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                <DateTimeField
                  ref={countdownAtRef}
                  {...scheduleField(
                    "countdownAt",
                    "announcement-countdown-at",
                    "Count down to (optional)",
                  )}
                />
                <div className="flex h-8 items-center justify-between gap-2 rounded-10 border border-stroke-soft-200 px-3">
                  <Typography as="label" htmlFor="announcement-enabled" variant="labelSmall">
                    Enabled
                  </Typography>
                  <Switch.Root
                    id="announcement-enabled"
                    name="enabled"
                    checked={form.values.enabled}
                    onCheckedChange={(checked) => form.setValue("enabled", checked)}
                  />
                </div>
              </div>
            </div>
          </AdminFormRow>
        </section>
      </div>
    </AdminForm>
  );
}
