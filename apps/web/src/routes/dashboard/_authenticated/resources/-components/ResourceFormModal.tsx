import { RiExternalLinkLine } from "@remixicon/react";
import {
  AdminForm,
  AdminFormField,
  AdminFormRow,
  BilingualFormFields,
  useFormFields,
} from "@/routes/dashboard/_authenticated/-components/AdminFormModal";
import { Typography } from "@/ui/typography";
import {
  RESOURCE_FIELD_LIMITS,
  ResourceFieldSchemas,
  ResourceFields,
  ResourceUrl,
} from "@/server/resources/schemas";
import { fieldMessages, validateInput } from "@/server/validation";
import type { AdminResource } from "./AdminResourceRow";
import { ResourceFavicon } from "./ResourceFavicon";
import { resourceHost } from "./resource-host";

const resourceFieldNames = ["titleId", "titleEn", "descriptionId", "descriptionEn", "url"] as const;

export function ResourceForm({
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
  const form = useFormFields({
    titleId: resource?.titleId ?? "",
    titleEn: resource?.titleEn ?? "",
    descriptionId: resource?.descriptionId ?? "",
    descriptionEn: resource?.descriptionEn ?? "",
    url: resource?.url ?? "",
  });

  const editing = resource !== null;

  const validateField = (field: keyof ResourceFields) => {
    const parsed = validateInput(ResourceFieldSchemas[field], form.values[field]);
    if (field === "url" && parsed.success) form.setValue("url", parsed.value);
    form.setError(field, parsed.success ? undefined : parsed.issues[0]?.message);
  };

  const blurField = (field: keyof ResourceFields) => ({
    ...form.field(field),
    onBlur: () => validateField(field),
  });

  const previewUrl = validateInput(ResourceUrl, form.values.url);

  return (
    <AdminForm
      title={editing ? "Edit learning resource" : "Add learning resource"}
      submitLabel={editing ? "Save changes" : "Add resource"}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const parsed = validateInput(ResourceFields, form.values);
        if (!parsed.success) {
          form.setErrors(fieldMessages(parsed.issues, resourceFieldNames));
          return false;
        }
        form.setErrors({});
        onSubmit(parsed.value);
      }}
    >
      <div className="divide-y divide-stroke-soft-200 *:space-y-4 *:py-5 *:first:pt-0 *:last:pb-0">
        <section aria-label="Content">
          <AdminFormRow label="Title">
            <BilingualFormFields
              maxLength={RESOURCE_FIELD_LIMITS.title}
              showCounter
              idField={{
                id: "resource-title-id",
                placeholder: "Arsip ujian HIMAKOM UGM",
                ...blurField("titleId"),
              }}
              enField={{
                id: "resource-title-en",
                placeholder: "HIMAKOM UGM exam archive",
                ...blurField("titleEn"),
              }}
            />
          </AdminFormRow>
          <AdminFormRow label="Description">
            <BilingualFormFields
              maxLength={RESOURCE_FIELD_LIMITS.description}
              showCounter
              multiline
              idField={{
                id: "resource-description-id",
                placeholder: "Jelaskan singkat isi dan manfaat tautan ini.",
                ...blurField("descriptionId"),
              }}
              enField={{
                id: "resource-description-en",
                placeholder: "Briefly describe what this link offers.",
                ...blurField("descriptionEn"),
              }}
            />
          </AdminFormRow>
        </section>
        <section aria-label="Link">
          <AdminFormRow label="Link" htmlFor="resource-url">
            <div className="space-y-3">
              <AdminFormField
                id="resource-url"
                maxLength={RESOURCE_FIELD_LIMITS.url}
                placeholder="https://example.com"
                inputMode="url"
                autoComplete="url"
                {...blurField("url")}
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
