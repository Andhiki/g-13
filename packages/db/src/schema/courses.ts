import type { CourseId } from "@g13/domain/courses";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const courses = sqliteTable(
  "courses",
  {
    id: text("id").$type<CourseId>().primaryKey(),
    code: text("code").notNull(),
    nameId: text("name_id").notNull(),
    nameEn: text("name_en").notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("courses_deleted_idx").on(table.deletedAt),
    // The course picker pages by (name_id, id) and (name_en, id) keyset order; these keep
    // that ordering in the index so the page does not sort the whole table.
    index("courses_deleted_name_id_idx").on(table.deletedAt, table.nameId, table.id),
    index("courses_deleted_name_en_idx").on(table.deletedAt, table.nameEn, table.id),
  ],
);
