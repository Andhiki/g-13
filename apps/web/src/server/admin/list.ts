import { Effect } from "effect";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";
import type { RunnableQuery } from "drizzle-orm/runnable-query";
import type { AnySQLiteColumn, SQLiteTable, SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { Forbidden } from "../http-failure";
import { ADMIN_PAGE_SIZE } from "./pagination";
import type { softDeleteStatuses } from "./schemas";
import { adminSearchCondition } from "./search";

export { softDeleteStatuses } from "./schemas";

type Role = string | null | undefined;
type TableWithId = SQLiteTable & { id: AnySQLiteColumn };
type SoftDeletableTable = TableWithId & { deletedAt: AnySQLiteColumn };

/** A list query kept as a statement, so a page's reads share one D1 round trip. */
type AdminQuery<Row> = RunnableQuery<Row[], "sqlite">;

/** What a dashboard feature tells the list module about its table. */
export type AdminListSpec<Status extends string, Row> = {
  /** Who may read this list. Checked here even behind the route middleware. */
  canView: (role: Role) => boolean;
  statuses: readonly Status[];
  /** The rows each status tab holds; undefined means every row. */
  statusCondition: (status: Status) => SQL | undefined;
  /** Text columns a dashboard search matches. */
  searchColumns: SQLWrapper[];
  /**
   * The feature's row query (joins, columns, order), filtered by `where`.
   * Returns the statement unexecuted so the page can batch its reads.
   */
  rows: (
    db: DrizzleDatabase,
    where: SQL | undefined,
    page: { limit: number; offset: number },
  ) => AdminQuery<Row>;
  /**
   * Whether a tab holds anything, as `limit 1` over the same joins. Never
   * aggregates: counting a tab scans it, and a dot only needs to know it is
   * non-empty.
   */
  hasRows: (db: DrizzleDatabase, where: SQL | undefined) => AdminQuery<unknown>;
};

export type AdminListPage<Status extends string> = {
  offset: number;
  status: Status;
  query?: string;
};

export type AdminListData<Status extends string, Row> = {
  rows: Row[];
  /** Whether each tab holds anything, for a dot on the tab. */
  hasRows: Record<Status, boolean>;
  /** One row past the page was fetched, so another page exists. */
  hasNext: boolean;
};

/** Status tabs for tables that soft-delete through a `deletedAt` column. */
export function softDeleteCondition(deletedAt: SQLWrapper) {
  return (status: (typeof softDeleteStatuses)[number]) =>
    status === "active" ? isNull(deletedAt) : isNotNull(deletedAt);
}

/** A tab probe for a single-table admin list: one indexed row, never a count. */
export function hasTableRows<T extends TableWithId>(table: T) {
  return (db: DrizzleDatabase, where: SQL | undefined) =>
    db.select({ present: table.id }).from(table).where(where).limit(1);
}

/** Soft-deletes or restores a row only when it is in the opposite state. */
export function setSoftDeletedState<T extends SoftDeletableTable>(
  table: T,
  id: string,
  action: "delete" | "restore",
  now: number,
  extraSet?: SQLiteUpdateSetSource<T>,
) {
  return Database.query(async (db) => {
    const values = {
      ...extraSet,
      deletedAt: action === "delete" ? new Date(now) : null,
    } as SQLiteUpdateSetSource<T>;
    const [updated] = await db
      .update(table)
      .set(values)
      .where(
        and(
          eq(table.id, id),
          action === "delete" ? isNull(table.deletedAt) : isNotNull(table.deletedAt),
        ),
      )
      .returning({ id: table.id });
    return updated !== undefined;
  });
}

/**
 * One page of a dashboard list: the rows of a status tab matching a search,
 * which tabs are non-empty, and whether another page follows. Fails with
 * `Forbidden` when the actor may not view the list.
 *
 * Nothing here counts. Tabs are `limit 1` probes and paging reads one extra
 * row, so neither statement aggregates a table.
 */
export function loadAdminList<Status extends string, Row>(
  spec: AdminListSpec<Status, Row>,
  actor: { role?: Role },
  page: AdminListPage<Status>,
): Effect.Effect<AdminListData<Status, Row>, Forbidden, Database> {
  if (!spec.canView(actor.role)) return Effect.fail(new Forbidden());
  const search = adminSearchCondition(page.query ?? "", spec.searchColumns);

  return Database.query(async (db) => {
    const pageQuery = spec.rows(db, and(spec.statusCondition(page.status), search), {
      // The extra row is what proves a next page exists, without counting.
      limit: ADMIN_PAGE_SIZE + 1,
      offset: page.offset,
    });
    const probeQueries = spec.statuses.map((status) =>
      spec.hasRows(db, spec.statusCondition(status)),
    );
    // One round trip: the page and every tab probe share a batch. `statuses` is
    // never empty, so the spread never leaves the batch empty.
    const [fetched, ...probeResults] = await db.batch([pageQuery, ...probeQueries]);

    return {
      rows: fetched.slice(0, ADMIN_PAGE_SIZE),
      hasNext: fetched.length > ADMIN_PAGE_SIZE,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `statuses` lists every Status, so the record is complete; TypeScript cannot prove that for entries built from a key list
      hasRows: Object.fromEntries(
        spec.statuses.map((status, index) => [status, (probeResults[index]?.length ?? 0) > 0]),
      ) as Record<Status, boolean>,
    };
  });
}
