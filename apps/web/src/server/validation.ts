import type { StandardSchema } from "effect";

export type InputIssue = { field: PropertyKey | undefined; message: string };

export type InputValidation<A> =
  { success: true; value: A } | { success: false; issues: InputIssue[] };

/** The first message for each of the given form fields. */
export function fieldMessages<K extends string>(
  issues: InputIssue[],
  fields: readonly K[],
): Partial<Record<K, string>> {
  const messages: Partial<Record<K, string>> = {};
  const fieldsByName = new Map<PropertyKey, K>(fields.map((name) => [name, name]));
  for (const { field, message } of issues) {
    const key = field === undefined ? undefined : fieldsByName.get(field);
    if (key !== undefined && messages[key] === undefined) messages[key] = message;
  }
  return messages;
}

/** Validates form or request input, keeping each issue's top-level field and message. */
export function validateInput<I, O>(
  schema: StandardSchema.StandardSchemaV1<I, O>,
  input: unknown,
): InputValidation<O> {
  const result = schema["~standard"].validate(input);
  if (result instanceof Promise) throw new Error("Input schemas must validate synchronously");
  if (!result.issues) return { success: true, value: result.value };
  return {
    success: false,
    issues: result.issues.map((issue) => {
      const segment = issue.path?.[0];
      return {
        field: typeof segment === "object" ? segment.key : segment,
        message: issue.message,
      };
    }),
  };
}
