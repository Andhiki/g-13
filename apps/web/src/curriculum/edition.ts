import type { CurriculumEdition } from "@g13/domain/curricula";

/** The requested edition, or the newest one when the ID is missing or unknown. */
export function editionFor(
  catalog: readonly CurriculumEdition[],
  id: string | undefined,
): CurriculumEdition {
  const edition = catalog.find((item) => item.curriculum.id === id) ?? catalog[catalog.length - 1];
  if (!edition) throw new Error("No curriculum edition is stored.");
  return edition;
}
