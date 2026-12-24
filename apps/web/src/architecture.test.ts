import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { basename, dirname, resolve, relative } from "node:path";

const sourceFiles = [...new Bun.Glob("**/*.{ts,tsx}").scanSync({ cwd: import.meta.dir })].filter(
  (file) => !/\.test(-support)?\.tsx?$/.test(file) && !file.startsWith("test/"),
);
const serverOnlyPackages = new Set([
  "cloudflare:workers",
  "@tanstack/react-start/server",
  "@g13/db/client",
]);

type Imports = { local: string[]; runtimeLocal: string[]; runtimePackages: string[] };

async function readImports(file: string): Promise<Imports> {
  const source = await Bun.file(`${import.meta.dir}/${file}`).text();
  const imports: Imports = { local: [], runtimeLocal: [], runtimePackages: [] };
  const pattern = /(?:(import|export)\s+(type\s+)?[^;]*?from\s*|import\s*\(\s*)["']([^"']+)["']/g;
  for (const [, , typeOnly, specifier] of source.matchAll(pattern)) {
    const local = resolveLocal(file, specifier);
    if (local) imports.local.push(local);
    if (typeOnly) continue;
    if (local) imports.runtimeLocal.push(local);
    else imports.runtimePackages.push(specifier);
  }
  return imports;
}

function resolveLocal(file: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? resolve(import.meta.dir, specifier.slice(2))
    : specifier.startsWith(".")
      ? resolve(import.meta.dir, dirname(file), specifier)
      : null;
  if (!base) return null;
  const match = [base, `${base}.ts`, `${base}.tsx`].find(
    (candidate) => /\.tsx?$/.test(candidate) && existsSync(candidate),
  );
  return match ? relative(import.meta.dir, match) : null;
}

const imports = new Map(
  await Promise.all(sourceFiles.map(async (file) => [file, await readImports(file)] as const)),
);

function isServerOnlyModule(file: string) {
  return /^(handler|repository|service|.+\.service)\.ts$/.test(basename(file));
}

/** Server modules a route may load at runtime: no path to services, data access or server-only packages. */
function serverOnlyPath(file: string, seen = new Set<string>()): string[] | null {
  if (seen.has(file)) return null;
  seen.add(file);
  if (isServerOnlyModule(file)) return [file];
  const fileImports = imports.get(file);
  if (!fileImports) return null;
  const serverPackage = fileImports.runtimePackages.find((name) => serverOnlyPackages.has(name));
  if (serverPackage) return [file, serverPackage];
  for (const next of fileImports.runtimeLocal) {
    const path = serverOnlyPath(next, seen);
    if (path) return [file, ...path];
  }
  return null;
}

test("server modules never import routes", () => {
  for (const [file, { local }] of imports) {
    if (!file.startsWith("server/")) continue;
    for (const imported of local) {
      expect(imported.startsWith("routes/"), `${file} imports ${imported}`).toBe(false);
    }
  }
});

test("routes load only server functions and client-safe server modules", () => {
  for (const [file, { runtimeLocal }] of imports) {
    // API routes are server entry points and may use any server module.
    if (!file.startsWith("routes/") || file.startsWith("routes/api/")) continue;
    for (const imported of runtimeLocal) {
      if (!imported.startsWith("server/") || basename(imported) === "handler.ts") continue;
      expect(serverOnlyPath(imported), `${file} imports ${imported}`).toBeNull();
    }
  }
});

test("shared course and graph modules stay independent of page implementations", async () => {
  for (const file of new Bun.Glob("{courses,graph}/**/*.{ts,tsx}").scanSync({
    cwd: import.meta.dir,
  })) {
    if (file.endsWith(".test.ts")) continue;
    const source = await Bun.file(`${import.meta.dir}/${file}`).text();
    for (const match of source.matchAll(/(?:from\s*|import\s*\(\s*)["'](\.[^"']+)["']/g)) {
      const imported = relative(import.meta.dir, resolve(import.meta.dir, file, "..", match[1]));
      expect(imported.startsWith("routes/"), `${file} imports ${imported}`).toBe(false);
    }
  }
});

/**
 * Every page downloads what these modules load, because dashboard route loaders and the shared
 * header use them. `effect` would add about 30 KB to each page.
 */
test("modules every page downloads never load effect", () => {
  const found: string[] = [];
  const visit = (file: string, seen: Set<string>) => {
    if (seen.has(file)) return;
    seen.add(file);
    const fileImports = imports.get(file);
    if (!fileImports) throw new Error(`${file} does not exist`);
    for (const name of fileImports.runtimePackages) {
      if (
        /^effect(\/|$)/.test(name) ||
        (/^@g13\/domain\//.test(name) && !name.endsWith("/roles"))
      ) {
        found.push(`${file} imports ${name}`);
      }
    }
    for (const next of fileImports.runtimeLocal) visit(next, seen);
  };
  visit("server/failure-code.ts", new Set());
  visit("routes/dashboard/_authenticated/-client/identity.ts", new Set());
  expect(found).toEqual([]);
});
