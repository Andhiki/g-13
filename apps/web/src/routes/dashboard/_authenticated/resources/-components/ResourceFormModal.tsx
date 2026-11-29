import { useState } from "react";
import { RiExternalLinkLine } from "@remixicon/react";
import {
  AdminForm,
  AdminFormField,
  AdminFormModal,
  AdminFormRow,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { Typography } from "@/ui/typography";
import {
  RESOURCE_FIELD_LIMITS,
  ResourceFieldSchemas,
  ResourceFields,
  ResourceUrl,
} from "@/server/resources/schemas";
import { validateInput } from "@/server/validation";
import type { AdminResource } from "./AdminResourceRow";
import { ResourceFavicon, resourceHost } from "./ResourceFavicon";

type FieldErrors = Partial<Record<keyof ResourceFields, string>>;

function isResourceField(field: PropertyKey | undefined): field is keyof ResourceFields {
  return typeof field === "string" && Object.hasOwn(ResourceFieldSchemas, field);
}

export function ResourceFormModal({
  open,
  resource,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  resource: AdminResource | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: ResourceFields) => void;
}) {
  return (
    <AdminFormModal
      open={open}
      pending={pending}
      onClose={onClose}
      contentClassName="max-w-[760px]"
    >
      <ResourceFormBody
        key={resource?.id ?? "new"}
        resource={resource}
        pending={pending}
        error={error}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </AdminFormModal>
  );
}

function ResourceFormBody({
  resource,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  resource: AdminResource | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: ResourceFields) => void;
}) {
  const [titleId, setTitleId] = useState(resource?.titleId ?? "");
  const [titleEn, setTitleEn] = useState(resource?.titleEn ?? "");
  const [descriptionId, setDescriptionId] = useState(resource?.descriptionId ?? "");
  const [descriptionEn, setDescriptionEn] = useState(resource?.descriptionEn ?? "");
  const [url, setUrl] = useState(resource?.url ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const editing = resource !== null;
  const clearFieldError = (field: keyof ResourceFields) =>
    setFieldErrors((current) => ({ ...current, [field]: undefined }));

  const validateField = (field: keyof ResourceFields, value: string) => {
    const parsed = validateInput(ResourceFieldSchemas[field], value);
    if (field === "url" && parsed.success) setUrl(parsed.value);
    setFieldErrors((current) => ({
      ...current,
      [field]: parsed.success ? undefined : parsed.issues[0]?.message,
    }));
  };

  const previewUrl = validateInput(ResourceUrl, url);

  const handleFormSubmit = () => {
    const parsed = validateInput(ResourceFields, {
      titleId,
      titleEn,
      descriptionId,
      descriptionEn,
      url,
    });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const { field, message } of parsed.issues) {
        if (isResourceField(field) && !nextErrors[field]) nextErrors[field] = message;
      }
      setFieldErrors(nextErrors);
      return false;
    }
    setFieldErrors({});
    onSubmit(parsed.value);
  };

  return (
    <AdminForm
      title={editing ? "Edit learning resource" : "Add learning resource"}
      submitLabel={editing ? "Save changes" : "Add resource"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={handleFormSubmit}
    >
      <div className="divide-y divide-stroke-soft-200 *:space-y-4 *:py-5 *:first:pt-0 *:last:pb-0">
        <section aria-label="Content">
          <AdminFormRow label="Title">
            <div className="grid gap-3 sm:grid-cols-2">
              <AdminFormField
                id="resource-title-id"
                name="titleId"
                label="Indonesian"
                maxLength={RESOURCE_FIELD_LIMITS.title}
                showCounter
                placeholder="Arsip ujian HIMAKOM UGM"
                value={titleId}
                error={fieldErrors.titleId}
                onChange={(value) => {
                  setTitleId(value);
                  clearFieldError("titleId");
                }}
                onBlur={() => validateField("titleId", titleId)}
              />
              <AdminFormField
                id="resource-title-en"
                name="titleEn"
                label="English"
                maxLength={RESOURCE_FIELD_LIMITS.title}
                showCounter
                placeholder="HIMAKOM UGM exam archive"
                value={titleEn}
                error={fieldErrors.titleEn}
                onChange={(value) => {
                  setTitleEn(value);
                  clearFieldError("titleEn");
                }}
                onBlur={() => validateField("titleEn", titleEn)}
              />
            </div>
          </AdminFormRow>
          <AdminFormRow label="Description">
            <div className="grid gap-3 sm:grid-cols-2">
              <AdminFormField
                id="resource-description-id"
                name="descriptionId"
                label="Indonesian"
                maxLength={RESOURCE_FIELD_LIMITS.description}
                showCounter
                multiline
                placeholder="Jelaskan singkat isi dan manfaat tautan ini."
                value={descriptionId}
                error={fieldErrors.descriptionId}
                onChange={(value) => {
                  setDescriptionId(value);
                  clearFieldError("descriptionId");
                }}
                onBlur={() => validateField("descriptionId", descriptionId)}
              />
              <AdminFormField
                id="resource-description-en"
                name="descriptionEn"
                label="English"
                maxLength={RESOURCE_FIELD_LIMITS.description}
                showCounter
                multiline
                placeholder="Briefly describe what this link offers."
                value={descriptionEn}
                error={fieldErrors.descriptionEn}
                onChange={(value) => {
                  setDescriptionEn(value);
                  clearFieldError("descriptionEn");
                }}
                onBlur={() => validateField("descriptionEn", descriptionEn)}
              />
            </div>
          </AdminFormRow>
        </section>
        <section aria-label="Link">
          <AdminFormRow label="Link" htmlFor="resource-url">
            <div className="space-y-3">
              <AdminFormField
                id="resource-url"
                name="url"
                maxLength={RESOURCE_FIELD_LIMITS.url}
                placeholder="https://example.com"
                inputMode="url"
                autoComplete="url"
                value={url}
                error={fieldErrors.url}
                onChange={(value) => {
                  setUrl(value);
                  clearFieldError("url");
                }}
                onBlur={() => validateField("url", url)}
              />
              {previewUrl.success && (
                <div className="flex items-center gap-2 rounded-10 border border-stroke-soft-200 bg-bg-weak-50 px-3 py-2">
                  <ResourceFavicon url={previewUrl.value} />
                  <Typography variant="caption" color="strong" className="min-w-0 truncate">
                    {resourceHost(previewUrl.value)}
                  </Typography>
                  <a
                    href={previewUrl.value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto inline-flex shrink-0 items-center gap-1 text-label-xs text-primary-base underline-offset-2 hover:underline"
                  >
                    Open link
                    <RiExternalLinkLine aria-hidden="true" className="size-3.5" />
                  </a>
                </div>
              )}
            </div>
          </AdminFormRow>
        </section>
      </div>
    </AdminForm>
  );
}
