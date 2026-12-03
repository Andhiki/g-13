import type { IncidentFingerprint } from "@g13/domain/incidents";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Rows are `ServerIncident`s; field meanings are documented there. */
export const serverIncidents = sqliteTable("server_incidents", {
  fingerprint: text("fingerprint").$type<IncidentFingerprint>().primaryKey(),
  method: text("method").notNull(),
  path: text("path").notNull(),
  status: integer("status").notNull(),
  errorName: text("error_name"),
  firstSeenAt: integer("first_seen_at").notNull(),
  openedAt: integer("opened_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  occurrences: integer("occurrences").notNull(),
  discordMessageId: text("discord_message_id"),
  messageUpdatedAt: integer("message_updated_at"),
});
