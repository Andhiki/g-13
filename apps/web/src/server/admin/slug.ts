import { sql } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";
import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import type { DrizzleDatabase } from "../database";

function slugifyCatalogText(text: string, fallbackPrefix: string): string {
  const slug = text
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
  return slug || `${fallbackPrefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/** IDs starting with `prefix`. Not LIKE: D1 rejects patterns over 50 bytes, and slugs run longer. */
function hasIdPrefix(id: SQLWrapper, prefix: string): SQL {
  return sql`substr(${id}, 1, ${prefix.length}) = ${prefix}`;
}

type TableWithStringId = SQLiteTable & { id: AnySQLiteColumn<{ data: string }> };

/** Allocates a unique slug ID for a catalog table, appending `-2`, `-3`, ... on collisions. */
export async function allocateTableId<T extends TableWithStringId>(
  db: DrizzleDatabase,
  table: T,
  sourceText: string,
  fallbackPrefix: string,
): Promise<string> {
  const base = slugifyCatalogText(sourceText, fallbackPrefix);
  const rows = await db.select({ id: table.id }).from(table).where(hasIdPrefix(table.id, base));
  const usedSlugs = new Set(rows.map((row) => String(row.id)));
  let candidate = base;
  for (let suffix = 2; usedSlugs.has(candidate); suffix++) candidate = `${base}-${suffix}`;
  return candidate;
}
