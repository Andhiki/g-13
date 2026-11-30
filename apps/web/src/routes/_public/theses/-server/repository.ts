import { and, asc, desc, eq, inArray, isNull, type Column } from "drizzle-orm";
import type { createDatabase } from "@g13/db/client";
import { lecturers } from "@g13/db/schema/lecturers";
import { thesisFieldLinks, thesisFields } from "@g13/db/schema/thesis-fields";
import { theses, thesisKeywords, thesisSupervisors } from "@g13/db/schema/theses";
import type {
  ThesisCardRecord,
  ThesisDetailRecord,
  ThesisFieldRecord,
  ThesisSupervisorRecord,
} from "../-shared/thesis";

type Database = ReturnType<typeof createDatabase>;

const visibleThesis = and(eq(theses.status, "published"), isNull(theses.deletedAt));

/**
 * Which theses a relationship read covers. `"published"` filters by a subquery
 * instead of binding one parameter per thesis: D1 allows 100 bound parameters
 * per statement, so the directory must not grow with the thesis count.
 */
type ThesisScope = "published" | [string];

function inScope(db: Database, column: Column, scope: ThesisScope) {
  return scope === "published"
    ? inArray(column, db.select({ id: theses.id }).from(theses).where(visibleThesis))
    : inArray(column, scope);
}

const cardColumns = {
  id: theses.id,
  title: theses.title,
  authorName: theses.authorName,
  authorBatch: theses.authorBatch,
  year: theses.year,
  type: theses.type,
};

const detailColumns = {
  ...cardColumns,
  abstract: theses.abstract,
  abstractEn: theses.abstractEn,
  language: theses.language,
  repositoryUrl: theses.repositoryUrl,
  contactChannel: theses.contactChannel,
  contactValue: theses.contactValue,
  abstractPublic: theses.abstractPublic,
  contactPublic: theses.contactPublic,
};

async function getSupervisors(
  db: Database,
  scope: ThesisScope,
): Promise<Map<string, ThesisSupervisorRecord[]>> {
  const rows = await db
    .select({
      thesisId: thesisSupervisors.thesisId,
      name: thesisSupervisors.name,
      lecturerId: thesisSupervisors.lecturerId,
      role: thesisSupervisors.role,
      lecturerName: lecturers.name,
      lecturerDeletedAt: lecturers.deletedAt,
    })
    .from(thesisSupervisors)
    .leftJoin(lecturers, eq(lecturers.id, thesisSupervisors.lecturerId))
    .where(inScope(db, thesisSupervisors.thesisId, scope))
    .orderBy(asc(thesisSupervisors.thesisId), asc(thesisSupervisors.position));

  const grouped = new Map<string, ThesisSupervisorRecord[]>();
  for (const row of rows) {
    const supervisors = grouped.get(row.thesisId) ?? [];
    supervisors.push({
      name: row.name,
      lecturerId: row.lecturerId,
      lecturerName: row.lecturerName,
      lecturerDeletedAt: row.lecturerDeletedAt,
      role: row.role,
    });
    grouped.set(row.thesisId, supervisors);
  }
  return grouped;
}

async function getFields(
  db: Database,
  scope: ThesisScope,
): Promise<Map<string, ThesisFieldRecord[]>> {
  const rows = await db
    .select({
      thesisId: thesisFieldLinks.thesisId,
      id: thesisFields.id,
      name: thesisFields.name,
      lab: thesisFields.lab,
    })
    .from(thesisFieldLinks)
    .innerJoin(thesisFields, eq(thesisFields.id, thesisFieldLinks.fieldId))
    .where(inScope(db, thesisFieldLinks.thesisId, scope))
    .orderBy(asc(thesisFieldLinks.thesisId), asc(thesisFields.lab), asc(thesisFields.position));

  const grouped = new Map<string, ThesisFieldRecord[]>();
  for (const row of rows) {
    const fields = grouped.get(row.thesisId) ?? [];
    fields.push({ id: row.id, name: row.name, lab: row.lab });
    grouped.set(row.thesisId, fields);
  }
  return grouped;
}

async function getKeywords(db: Database, scope: ThesisScope): Promise<Map<string, string[]>> {
  const rows = await db
    .select({ thesisId: thesisKeywords.thesisId, keyword: thesisKeywords.keyword })
    .from(thesisKeywords)
    .where(inScope(db, thesisKeywords.thesisId, scope))
    .orderBy(asc(thesisKeywords.thesisId), asc(thesisKeywords.keyword));

  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    const keywords = grouped.get(row.thesisId) ?? [];
    keywords.push(row.keyword);
    grouped.set(row.thesisId, keywords);
  }
  return grouped;
}

export async function getPublishedThesisCards(db: Database): Promise<ThesisCardRecord[]> {
  const rows = await db
    .select(cardColumns)
    .from(theses)
    .where(visibleThesis)
    .orderBy(desc(theses.year), asc(theses.title));

  if (rows.length === 0) return [];
  const [supervisors, keywords, fields] = await Promise.all([
    getSupervisors(db, "published"),
    getKeywords(db, "published"),
    getFields(db, "published"),
  ]);

  return rows.map((row) => ({
    ...row,
    supervisors: supervisors.get(row.id) ?? [],
    keywords: keywords.get(row.id) ?? [],
    fields: fields.get(row.id) ?? [],
  }));
}

export async function getPublishedThesisBySlug(
  db: Database,
  slug: string,
): Promise<ThesisDetailRecord | null> {
  const [row] = await db
    .select(detailColumns)
    .from(theses)
    .where(and(visibleThesis, eq(theses.id, slug)));
  if (!row) return null;

  const [supervisors, keywords, fields] = await Promise.all([
    getSupervisors(db, [row.id]),
    getKeywords(db, [row.id]),
    getFields(db, [row.id]),
  ]);
  return {
    ...row,
    supervisors: supervisors.get(row.id) ?? [],
    keywords: keywords.get(row.id) ?? [],
    fields: fields.get(row.id) ?? [],
  };
}

export async function getPublishedThesisSitemap(
  db: Database,
): Promise<{ slug: string; updatedAt: Date }[]> {
  return db
    .select({ slug: theses.id, updatedAt: theses.updatedAt })
    .from(theses)
    .where(visibleThesis)
    .orderBy(desc(theses.year), asc(theses.title));
}
