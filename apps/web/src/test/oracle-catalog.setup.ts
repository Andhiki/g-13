import type { TestProject } from "vitest/node";
import { seededCurriculumCatalog } from "./curricula";

declare module "vitest" {
  export interface ProvidedContext {
    curriculumCatalog: string;
  }
}

/** Seeds the catalog once per Vitest run, so oracle workers never boot their own database. */
export default async function setup(project: TestProject) {
  project.provide("curriculumCatalog", JSON.stringify(await seededCurriculumCatalog()));
}
