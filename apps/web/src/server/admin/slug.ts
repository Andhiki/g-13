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

async function allocateCatalogId(
  sourceText: string,
  fallbackPrefix: string,
  findByPrefix: (prefix: string) => Promise<{ id: string }[]>,
): Promise<string> {
  const base = slugifyCatalogText(sourceText, fallbackPrefix);
  const existing = await findByPrefix(base);
  const used = new Set(existing.map((row) => row.id));
  if (!used.has(base)) return base;
  for (let suffix = 2; suffix < 10_000; suffix++) {
    const candidate = `${base}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

type TableWithStringId = SQLiteTable & { id: AnySQLiteColumn<{ data: string }> };

/** Allocates a unique slug ID for a catalog table, appending `-2`, `-3`, ... on collisions. */
export function allocateTableId<T extends TableWithStringId>(
  db: DrizzleDatabase,
  table: T,
  sourceText: string,
  fallbackPrefix: string,
): Promise<string> {
  return allocateCatalogId(sourceText, fallbackPrefix, async (prefix) => {
    const rows = await db.select({ id: table.id }).from(table).where(hasIdPrefix(table.id, prefix));
    return rows.map((row) => ({ id: String(row.id) }));
  });
}
