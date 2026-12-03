import { Schema } from "effect";

/**
 * Identifies the root cause of a production 5xx: 16 hex characters of a
 * SHA-256 over method, route, error name, and top stack frames.
 */
export const IncidentFingerprint = Schema.String.check(Schema.isPattern(/^[a-f0-9]{16}$/)).pipe(
  Schema.brand("IncidentFingerprint"),
);
export type IncidentFingerprint = typeof IncidentFingerprint.Type;

/** Epoch milliseconds. */
const EpochMillis = Schema.Int;

/**
 * One root cause of production 5xx responses and how often it failed. An
 * incident quiet for a week reopens on its next failure.
 */
export const ServerIncident = Schema.Struct({
  fingerprint: IncidentFingerprint,
  method: Schema.String,
  /** Route template such as `/lecturers/$lecturerId`, never a raw URL. */
  path: Schema.String,
  status: Schema.Int,
  /** Null when the 5xx carried no recorded error. */
  errorName: Schema.NullOr(Schema.String),
  firstSeenAt: EpochMillis,
  /** When the current episode began: the first failure, or the one that reopened it. */
  openedAt: EpochMillis,
  lastSeenAt: EpochMillis,
  /** Failures since `openedAt`. */
  occurrences: Schema.Int,
  /** The Discord message that edits show the current count on. */
  discordMessageId: Schema.NullOr(Schema.String),
  messageUpdatedAt: Schema.NullOr(EpochMillis),
});
export type ServerIncident = typeof ServerIncident.Type;
