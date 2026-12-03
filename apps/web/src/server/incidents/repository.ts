import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { serverIncidents } from "@g13/db/schema/server-incidents";
import type { IncidentFingerprint, ServerIncident } from "@g13/domain/incidents";
import { Database } from "../database";
import type { Incident } from "./capture";

/** A failure after this much quiet reopens the incident. */
export const quietPeriodMs = 7 * 24 * 60 * 60 * 1000;
export const editIntervalMs = 60 * 1000;

/**
 * Counts one failure and returns the updated row. It is one statement, so two
 * simultaneous failures see occurrences 1 and 2, never 1 twice. SQLite reads
 * every SET expression from the row as it was before the update.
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
          // A reopened incident posts a new message; edits must not reach the old one.
          discordMessageId: sql`CASE WHEN ${reopens} THEN NULL ELSE ${serverIncidents.discordMessageId} END`,
        },
      })
      .returning();
    if (!row) throw new Error("Recording an incident returned no row");
    return row;
  });

export const saveMessage = (key: IncidentFingerprint, messageId: string, now: number) =>
  Database.query(async (db) => {
    await db
      .update(serverIncidents)
      .set({ discordMessageId: messageId, messageUpdatedAt: now })
      .where(eq(serverIncidents.fingerprint, key));
  });

/** Returns the message to edit, or null when it was edited within the interval. */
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
