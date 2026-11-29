import { Schema } from "effect";

/** The string every entity ID is stored as; each entity brands it with its own name. */
export const IdString = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(128));
