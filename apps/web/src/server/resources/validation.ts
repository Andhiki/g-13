import type { StandardSchema } from "effect";
import { validateInput } from "../validation";

/** A readable 400 for a rejected resource payload, instead of an unlabelled validation failure. */
export class ResourceValidationError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "ResourceValidationError";
  }
}

/** Validates inside the server-function boundary so over-limit input gets a 400. */
export function validateResourceInput<I, O>(schema: StandardSchema.StandardSchemaV1<I, O>) {
  return (input: I): O => {
    const result = validateInput(schema, input);
    if (result.success) return result.value;
    throw new ResourceValidationError(
      result.issues[0]?.message ?? "Check the resource details and try again.",
    );
  };
}
