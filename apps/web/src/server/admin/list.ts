import { Effect } from "effect";
import { and, isNotNull, isNull } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { ADMIN_PAGE_SIZE } from "./pagination";
import { adminSearchCondition } from "./search";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";

type Role = string | null | undefined;

/** A list query kept as a statement, so a page's reads share one D1 round trip. */
type AdminQuery = BatchItem<"sqlite">;

/** The row a query builder returns, read from the builder's own result type. */
type QueryRows<Query> = Query extends { readonly _: { readonly result: readonly (infer Row)[] } }
  ? Row
  : never;

/** What a dashboard feature tells the list module about its table. */
export type AdminListSpec<
  Status extends string,
  RowsQuery extends AdminQuery,
  HasRowsQuery extends AdminQuery,
> = {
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
  ) => RowsQuery;
  /**
   * Whether a tab holds anything, as `limit 1` over the same joins. Never
   * aggregates: counting a tab scans it, and a dot only needs to know it is
   * non-empty.
   */
  hasRows: (db: DrizzleDatabase, where: SQL | undefined) => HasRowsQuery;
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

export const softDeleteStatuses = ["active", "deleted"] as const;

/** Status tabs for tables that soft-delete through a `deletedAt` column. */
export function softDeleteCondition(deletedAt: SQLWrapper) {
  return (status: (typeof softDeleteStatuses)[number]) =>
    status === "active" ? isNull(deletedAt) : isNotNull(deletedAt);
}

/**
 * One page of a dashboard list: the rows of a status tab matching a search,
 * which tabs are non-empty, and whether another page follows. Returns null when
 * the actor may not view the list.
 *
 * Nothing here counts. Tabs are `limit 1` probes and paging reads one extra
 * row, so neither statement aggregates a table.
 */
export function loadAdminList<
  Status extends string,
  RowsQuery extends AdminQuery,
  HasRowsQuery extends AdminQuery,
>(
  spec: AdminListSpec<Status, RowsQuery, HasRowsQuery>,
  actor: { role?: Role },
  page: AdminListPage<Status>,
): Effect.Effect<AdminListData<Status, QueryRows<RowsQuery>> | null, never, Database> {
  if (!spec.canView(actor.role)) return Effect.succeed(null);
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
    // oxlint-disable-next-line quality/no-chained-type-assertions -- drizzle's batch() cannot type a tuple of generic list queries
    const [fetched, ...probeResults] = (await db.batch([pageQuery, ...probeQueries] as unknown as [
      AdminQuery,
      ...AdminQuery[],
    ])) as unknown as [unknown[], ...unknown[][]];

    return {
      rows: fetched.slice(0, ADMIN_PAGE_SIZE) as QueryRows<RowsQuery>[],
      hasNext: fetched.length > ADMIN_PAGE_SIZE,
      hasRows: Object.fromEntries(
        spec.statuses.map((status, index) => [status, (probeResults[index]?.length ?? 0) > 0]),
      ) as Record<Status, boolean>,
    };
  });
}
