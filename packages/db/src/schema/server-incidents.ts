import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * One row per root cause of a production 5xx. Times are epoch milliseconds.
 * An incident quiet for a week reopens on its next failure.
 */
export const serverIncidents = sqliteTable("server_incidents", {
  /** SHA-256 of method, route, error name, and top stack frames; 16 hex characters. */
  fingerprint: text("fingerprint").primaryKey(),
  method: text("method").notNull(),
  /** Route template such as `/lecturers/$lecturerId`, never a raw URL. */
  path: text("path").notNull(),
  status: integer("status").notNull(),
  /** Null when the 5xx carried no recorded error. */
  errorName: text("error_name"),
  firstSeenAt: integer("first_seen_at").notNull(),
  /** When the current episode began: the first failure, or the one that reopened it. */
  openedAt: integer("opened_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  /** Failures since `openedAt`. */
  occurrences: integer("occurrences").notNull(),
  /** The Discord message that edits show the current count on. */
  discordMessageId: text("discord_message_id"),
  messageUpdatedAt: integer("message_updated_at"),
});
