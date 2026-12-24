import type { Plugin } from "vite";

type Chunk = {
  type: "chunk";
  fileName: string;
  isEntry: boolean;
  imports: string[];
  moduleIds: string[];
  viteMetadata?: { importedCss: Set<string> };
};
type Bundle = Record<string, Chunk | { type: "asset" }>;

/** A chunk and every chunk it imports, directly or not. */
function withImports(bundle: Bundle, start: Chunk, found = new Set<Chunk>()) {
  if (found.has(start)) return found;
  found.add(start);
  for (const name of start.imports) {
    const next = bundle[name];
    if (next?.type === "chunk") withImports(bundle, next, found);
  }
  return found;
}

/** The files `module`'s lazy import downloads beyond what the entry script already brings. */
export function lazyFiles(bundle: Bundle, module: string) {
  const chunks = Object.values(bundle).filter((item) => item.type === "chunk");
  const target = chunks.find((chunk) => chunk.moduleIds.some((id) => id.endsWith(module)));
  if (!target) throw new Error(`No client chunk holds ${module}`);
  const loaded = new Set<Chunk>();
  for (const entry of chunks) if (entry.isEntry) withImports(bundle, entry, loaded);
  const added = [...withImports(bundle, target)].filter((chunk) => !loaded.has(chunk));
  return {
    scripts: added.map((chunk) => `/${chunk.fileName}`),
    styles: [
      ...new Set(added.flatMap((chunk) => [...(chunk.viteMetadata?.importedCss ?? [])])),
    ].map((name) => `/${name}`),
  };
}

const virtualId = "virtual:home-map-files";

/**
 * Tells the server which files the home map's lazy import needs, so the page can ask for them
 * while the entry script still downloads. The client build runs first; in development, where
 * nothing is bundled, both lists are empty.
 */
export function homeMapFiles(module: string): Plugin {
  let files: ReturnType<typeof lazyFiles> = { scripts: [], styles: [] };
  return {
    name: "g13:home-map-files",
    sharedDuringBuild: true,
    resolveId: (id) => (id === virtualId ? `\0${virtualId}` : undefined),
    load: (id) =>
      id === `\0${virtualId}`
        ? `export const scripts = ${JSON.stringify(files.scripts)};\nexport const styles = ${JSON.stringify(files.styles)};`
        : undefined,
    generateBundle(_options, bundle) {
      if (this.environment.name === "client") files = lazyFiles(bundle, module);
    },
  };
}
