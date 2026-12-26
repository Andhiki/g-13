import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { learningResources } from "@g13/db/schema/learning-resources";
import { ResourceId } from "@g13/domain/resources";
import type { Resource } from "@g13/domain/resources";
import { adminSearchColumns } from "../admin/search";
import { allocateTableId } from "../admin/slug";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { resourceSearchFields } from "./schemas";
import type { ResourceFields, UpdateResourceInput } from "./schemas";

const publicColumns = {
  id: learningResources.id,
  titleId: learningResources.titleId,
  titleEn: learningResources.titleEn,
  descriptionId: learningResources.descriptionId,
  descriptionEn: learningResources.descriptionEn,
  url: learningResources.url,
};

/** The editors' order; reordering reads slots in the same order the admin list shows. */
const editorialOrder = [
  asc(learningResources.sortOrder),
  asc(learningResources.titleId),
  asc(learningResources.id),
];

/** A sort slot to write; only the dragged row gets a new timestamp. */
export type ResourceSortUpdate = Pick<Resource, "id" | "sortOrder"> & { touch?: boolean };

export const adminResourceSearchColumns = adminSearchColumns(resourceSearchFields, {
  titleId: learningResources.titleId,
  titleEn: learningResources.titleEn,
  descriptionId: learningResources.descriptionId,
  descriptionEn: learningResources.descriptionEn,
  url: learningResources.url,
});

export function selectAdminResourceRows(
  db: DrizzleDatabase,
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
  return db
    .select({
      ...publicColumns,
      sortOrder: learningResources.sortOrder,
      updatedAt: learningResources.updatedAt,
      deletedAt: learningResources.deletedAt,
    })
    .from(learningResources)
    .where(where)
    .orderBy(...editorialOrder)
    .limit(page.limit)
    .offset(page.offset);
}

/** New resources append after every existing row, including soft-deleted ones. */
async function nextResourceSortOrder(db: DrizzleDatabase): Promise<number> {
  const [row] = await db
    .select({ next: sql<number>`coalesce(max(${learningResources.sortOrder}), -1) + 1` })
    .from(learningResources);
  return row.next;
}

export function createResourceRecord(input: ResourceFields) {
  return Database.query(async (db) => {
    const [rawId, sortOrder] = await Promise.all([
      allocateTableId(db, learningResources, input.titleEn, "resource"),
      nextResourceSortOrder(db),
    ]);
    const [created] = await db
      .insert(learningResources)
      .values({
        id: ResourceId.make(rawId),
        ...input,
        sortOrder,
      })
      .returning({ id: learningResources.id });
    return created;
  });
}

export function updateResourceRecord({ resourceId, ...fields }: UpdateResourceInput, now: number) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(learningResources)
      .set({
        ...fields,
        updatedAt: new Date(now),
      })
      .where(and(eq(learningResources.id, resourceId), isNull(learningResources.deletedAt)))
      .returning({ id: learningResources.id });
    return updated !== undefined;
  });
}

/** Current sort-order slots for the requested rows, in the same order the admin list renders them. */
export function listResourceSortOrders(ids: readonly ResourceId[]) {
  return Database.query(async (db) => {
    return db
      .select({ id: learningResources.id, sortOrder: learningResources.sortOrder })
      .from(learningResources)
      .where(inArray(learningResources.id, [...ids]))
      .orderBy(...editorialOrder);
  });
}

/** Writes only the slots that move, in one D1 batch; only the dragged row gets a new timestamp. */
export function applyResourceSortOrders(updates: ResourceSortUpdate[], now: number) {
  return Database.query(async (db) => {
    const [first, ...rest] = updates;
    if (!first) return;
    const updatedAt = new Date(now);
    const statementFor = (update: ResourceSortUpdate) =>
      db
        .update(learningResources)
        .set(
          update.touch
            ? { sortOrder: update.sortOrder, updatedAt }
            : { sortOrder: update.sortOrder },
        )
        .where(eq(learningResources.id, update.id));
    await db.batch([statementFor(first), ...rest.map(statementFor)]);
  });
}

/**
 * Public read: explicit column allowlist, soft-deleted rows excluded, editorial order first.
 * Timestamps never leave the server.
 */
export const listPublicResources = Database.query(async (db) => {
  return db
    .select(publicColumns)
    .from(learningResources)
    .where(isNull(learningResources.deletedAt))
    .orderBy(...editorialOrder);
});
