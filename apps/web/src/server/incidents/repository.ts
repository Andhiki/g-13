import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { serverIncidents } from "@g13/db/schema/server-incidents";
import type { IncidentFingerprint, ServerIncident } from "@g13/domain/incidents";
import { Database } from "../database";
import type { Incident } from "./capture";

/** How long an incident must stay quiet before its next failure reopens it. */
export const quietPeriodMs = 7 * 24 * 60 * 60 * 1000;
/** How often the current message may be edited with a new count. */
export const editIntervalMs = 60 * 1000;

/**
 * Counts one failure and returns the row after it. One statement, so two
 * concurrent failures of a new fingerprint see occurrences 1 and 2, never 1
 * twice. SQLite evaluates every SET expression against the row before the update.
 */
export const recordOccurrence = (key: IncidentFingerprint, incident: Incident, now: number) =>
  Database.query(async (db): Promise<ServerIncident> => {
    const reopens = sql`${serverIncidents.lastSeenAt} <= ${now - quietPeriodMs}`;
    const [row] = await db
      .insert(serverIncidents)
      .values({
        fingerprint: key,
        method: incident.method,
        path: incident.path,
        status: incident.status,
        errorName: incident.error?.name ?? null,
        firstSeenAt: now,
        openedAt: now,
        lastSeenAt: now,
        occurrences: 1,
      })
      .onConflictDoUpdate({
        target: serverIncidents.fingerprint,
        set: {
          status: incident.status,
          lastSeenAt: now,
          openedAt: sql`CASE WHEN ${reopens} THEN ${now} ELSE ${serverIncidents.openedAt} END`,
          occurrences: sql`CASE WHEN ${reopens} THEN 1 ELSE ${serverIncidents.occurrences} + 1 END`,
        },
      })
      .returning();
    if (!row) throw new Error("Recording an incident returned no row");
    return row;
  });

/** Points edits at a newly posted message. */
export const saveMessage = (key: IncidentFingerprint, messageId: string, now: number) =>
  Database.query(async (db) => {
    await db
      .update(serverIncidents)
      .set({ discordMessageId: messageId, messageUpdatedAt: now })
      .where(eq(serverIncidents.fingerprint, key));
  });

/**
 * Claims the next edit of the current message, at most one per interval across
 * every isolate. Returns the message to edit, or null when it is not yet due.
 */
export const claimEdit = (key: IncidentFingerprint, now: number) =>
  Database.query(async (db): Promise<string | null> => {
    const [row] = await db
      .update(serverIncidents)
      .set({ messageUpdatedAt: now })
      .where(
        and(
          eq(serverIncidents.fingerprint, key),
          isNotNull(serverIncidents.discordMessageId),
          lte(serverIncidents.messageUpdatedAt, now - editIntervalMs),
        ),
      )
      .returning({ messageId: serverIncidents.discordMessageId });
    return row?.messageId ?? null;
  });
