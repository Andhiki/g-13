import type { CurriculumEdition } from "@g13/domain/curricula";
import { createDatabase } from "@g13/db/client";
import { getCurriculumCatalog } from "@/server/curricula/service";
import { runDatabase } from "@/server/database.test-support";
import { applyMigrations, createEmptyTestPlatform, migrationTags } from "./database";

let catalog: Promise<readonly CurriculumEdition[]> | undefined;

/** The editions the migrations seed, loaded once per test process through the public read path. */
export function seededCurriculumCatalog(): Promise<readonly CurriculumEdition[]> {
  catalog ??= (async () => {
    const platform = await createEmptyTestPlatform();
    try {
      await applyMigrations(platform.env.DB, await migrationTags());
      return await runDatabase(createDatabase(platform.env.DB), getCurriculumCatalog);
    } finally {
      await platform.dispose();
    }
  })();
  return catalog;
}

/** One seeded edition by ID. */
export async function seededEdition(id: string): Promise<CurriculumEdition> {
  const edition = (await seededCurriculumCatalog()).find((item) => item.curriculum.id === id);
  if (!edition) throw new Error(`Migrations seed no ${id} curriculum.`);
  return edition;
}
