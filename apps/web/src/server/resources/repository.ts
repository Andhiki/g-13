import { adminSearchColumns } from "../admin/search";
import { resourceSearchFields } from "./schemas";
import { and, asc, eq, inArray, isNotNull, isNull, like, sql, type SQL } from "drizzle-orm";
import { learningResources } from "@g13/db/schema/learning-resources";
import { allocateCatalogId } from "../admin/slug";
import { Database, type DrizzleDatabase } from "../database";
import type { CreateResourceInput, ResourceLifecycleInput, UpdateResourceInput } from "./schemas";
import { ResourceId, type Resource } from "@g13/domain/resources";

/** A sort slot to write; only the dragged row gets a new timestamp. */
export type ResourceSortUpdate = Pick<Resource, "id" | "sortOrder"> & { touch?: boolean };

export const adminResourceSearchColumns = adminSearchColumns(resourceSearchFields, {
  titleId: learningResources.titleId,
  titleEn: learningResources.titleEn,
  descriptionId: learningResources.descriptionId,
  descriptionEn: learningResources.descriptionEn,
  url: learningResources.url,
});

async function allocateResourceId(db: DrizzleDatabase, title: string): Promise<ResourceId> {
  const id = await allocateCatalogId(title, "resource", (pattern) =>
    db
      .select({ id: learningResources.id })
      .from(learningResources)
      .where(like(learningResources.id, pattern)),
  );
  return ResourceId.make(id);
}

export function selectAdminResourceRows(
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
  return Database.query(async (db) => {
    return db
      .select({
        id: learningResources.id,
        titleId: learningResources.titleId,
        titleEn: learningResources.titleEn,
        descriptionId: learningResources.descriptionId,
        descriptionEn: learningResources.descriptionEn,
        url: learningResources.url,
        sortOrder: learningResources.sortOrder,
        updatedAt: learningResources.updatedAt,
        deletedAt: learningResources.deletedAt,
      })
      .from(learningResources)
      .where(where)
      .orderBy(
        asc(learningResources.sortOrder),
        asc(learningResources.titleId),
        asc(learningResources.id),
      )
      .limit(page.limit)
      .offset(page.offset);
  });
}

export function countAdminResources(counts: Record<string, SQL<number>>, where: SQL | undefined) {
  return Database.query(async (db) => {
    const [result] = await db.select(counts).from(learningResources).where(where);
    return result;
  });
}

/** New resources append after every existing row, including soft-deleted ones. */
async function nextResourceSortOrder(db: DrizzleDatabase): Promise<number> {
  const [row] = await db
    .select({ next: sql<number>`coalesce(max(${learningResources.sortOrder}), -1) + 1` })
    .from(learningResources);
  return Math.min(Number(row?.next ?? 0), 9999);
}

export function createResourceRecord(input: CreateResourceInput) {
  return Database.query(async (db) => {
    const [id, sortOrder] = await Promise.all([
      allocateResourceId(db, input.titleEn),
      nextResourceSortOrder(db),
    ]);
    const [created] = await db
      .insert(learningResources)
      .values({
        id,
        titleId: input.titleId,
        titleEn: input.titleEn,
        descriptionId: input.descriptionId,
        descriptionEn: input.descriptionEn,
        url: input.url,
        sortOrder,
      })
      .returning({ id: learningResources.id });
    return created;
  });
}

export function updateResourceRecord(input: UpdateResourceInput, now: number) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(learningResources)
      .set({
        titleId: input.titleId,
        titleEn: input.titleEn,
        descriptionId: input.descriptionId,
        descriptionEn: input.descriptionEn,
        url: input.url,
        updatedAt: new Date(now),
      })
      .where(and(eq(learningResources.id, input.resourceId), isNull(learningResources.deletedAt)))
      .returning({ id: learningResources.id });
    return updated !== undefined;
  });
}

export function setResourceDeletedState(input: ResourceLifecycleInput, now: number) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(learningResources)
      .set({
        deletedAt: input.action === "delete" ? new Date(now) : null,
        updatedAt: new Date(now),
      })
      .where(
        and(
          eq(learningResources.id, input.resourceId),
          input.action === "delete"
            ? isNull(learningResources.deletedAt)
            : isNotNull(learningResources.deletedAt),
        ),
      )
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
      .orderBy(
        asc(learningResources.sortOrder),
        asc(learningResources.titleId),
        asc(learningResources.id),
      );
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
    .select({
      id: learningResources.id,
      titleId: learningResources.titleId,
      titleEn: learningResources.titleEn,
      descriptionId: learningResources.descriptionId,
      descriptionEn: learningResources.descriptionEn,
      url: learningResources.url,
    })
    .from(learningResources)
    .where(isNull(learningResources.deletedAt))
    .orderBy(
      asc(learningResources.sortOrder),
      asc(learningResources.titleId),
      asc(learningResources.id),
    );
});
