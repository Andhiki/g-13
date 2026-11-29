import { Schema, SchemaTransformation } from "effect";
import { AdminPageFields } from "../admin/schemas";

export const resourceStatuses = ["active", "deleted"] as const;
export type ResourceStatus = (typeof resourceStatuses)[number];

export const ResourcePageInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...AdminPageFields, status: Schema.Literals(resourceStatuses) }),
);

/** Shared by the admin form `maxLength` props and the schema limits below. */
export const RESOURCE_FIELD_LIMITS = {
  title: 120,
  description: 400,
  url: 500,
} as const;

const localizedText = (label: string, max: number) =>
  Schema.Trim.check(
    Schema.isMinLength(1, { message: `Enter the ${label}.` }),
    Schema.isMaxLength(max, { message: `The ${label} must be ${max} characters or fewer.` }),
  );

/** Only absolute https URLs with a host are accepted, so public links never point at local paths. */
export function isHttpsResourceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Accepts the forms maintainers paste in practice: bare hosts, `http://`, or a trailing slash.
 * Invalid input is returned unchanged so the schema can reject it with a field error.
 */
export function normalizeResourceUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;

  let candidate = trimmed;
  if (candidate.startsWith("//")) {
    candidate = `https:${candidate}`;
  } else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    const schemeLike = candidate.match(/^([a-z][a-z0-9+.-]*):/i);
    if (schemeLike && !schemeLike[1].includes(".")) return candidate;
    candidate = `https://${candidate}`;
  }

  try {
    const url = new URL(candidate);
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:") return candidate;
    const auth = url.username ? `${url.username}${url.password ? `:${url.password}` : ""}@` : "";
    // Strip only the root slash so paths that rely on a trailing slash keep working.
    const path = url.pathname === "/" ? "" : url.pathname;
    return `${url.protocol}//${auth}${url.host}${path}${url.search}${url.hash}`;
  } catch {
    return candidate;
  }
}

const resourceUrl = Schema.String.pipe(
  Schema.decodeTo(
    Schema.String.check(
      Schema.isMinLength(1, { message: "Enter the link." }),
      Schema.isMaxLength(RESOURCE_FIELD_LIMITS.url, {
        message: `The link must be ${RESOURCE_FIELD_LIMITS.url} characters or fewer.`,
      }),
      Schema.makeFilter((url: string) =>
        isHttpsResourceUrl(url) ? undefined : "Enter a full https:// address.",
      ),
    ),
    SchemaTransformation.transform({
      decode: normalizeResourceUrl,
      encode: (url: string) => url,
    }),
  ),
);
export const ResourceUrl = Schema.toStandardSchemaV1(resourceUrl);

const resourceFields = {
  titleId: localizedText("Indonesian title", RESOURCE_FIELD_LIMITS.title),
  titleEn: localizedText("English title", RESOURCE_FIELD_LIMITS.title),
  descriptionId: localizedText("Indonesian description", RESOURCE_FIELD_LIMITS.description),
  descriptionEn: localizedText("English description", RESOURCE_FIELD_LIMITS.description),
  url: resourceUrl,
};

/** Each form field's schema, so the form can validate one field on blur. */
export const ResourceFieldSchemas = {
  titleId: Schema.toStandardSchemaV1(resourceFields.titleId),
  titleEn: Schema.toStandardSchemaV1(resourceFields.titleEn),
  descriptionId: Schema.toStandardSchemaV1(resourceFields.descriptionId),
  descriptionEn: Schema.toStandardSchemaV1(resourceFields.descriptionEn),
  url: ResourceUrl,
};

export const ResourceFields = Schema.toStandardSchemaV1(Schema.Struct(resourceFields));
export type ResourceFields = typeof ResourceFields.Type;

export const CreateResourceInput = ResourceFields;
export type CreateResourceInput = ResourceFields;

const requiredId = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(100));

export const UpdateResourceInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...resourceFields, resourceId: requiredId }),
);
export type UpdateResourceInput = typeof UpdateResourceInput.Type;

export const ResourceLifecycleInput = Schema.toStandardSchemaV1(
  Schema.Struct({ resourceId: requiredId, action: Schema.Literals(["delete", "restore"]) }),
);
export type ResourceLifecycleInput = typeof ResourceLifecycleInput.Type;

/**
 * The client sends the current page in its new visual order. The server permutes the existing
 * sort-order values of exactly those rows, so rows on other pages keep their position.
 */
export const ReorderResourcesInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    movedId: requiredId,
    orderedIds: Schema.Array(requiredId).check(
      Schema.isMinLength(1, { message: "Send at least one resource." }),
      Schema.isMaxLength(100, { message: "Reorder at most 100 resources at once." }),
      Schema.makeFilter((ids: ReadonlyArray<string>) =>
        new Set(ids).size === ids.length ? undefined : "Resource ids must be unique.",
      ),
    ),
  }).check(
    Schema.makeFilter(
      ({ movedId, orderedIds }: { movedId: string; orderedIds: ReadonlyArray<string> }) =>
        orderedIds.includes(movedId)
          ? undefined
          : { path: ["movedId"], issue: "The moved resource must be part of the ordered list." },
    ),
  ),
);
export type ReorderResourcesInput = typeof ReorderResourcesInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const resourceSearchFields = [
  "titleId",
  "titleEn",
  "descriptionId",
  "descriptionEn",
  "url",
] as const;
