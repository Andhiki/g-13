import { expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/**
 * Repo policy encoded as tests. Each block replaces a sentence that used to be
 * prose in AGENTS.md, CONTRIBUTING.md or a skill. A rule belongs here when a
 * machine can read it back from the checkout without judging intent.
 */

const root = resolve(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  exports: Record<string, unknown>;
  workspaces: { catalog: Record<string, string> };
}
const readManifest = (path: string) => {
  const manifest: Manifest = JSON.parse(read(path));
  return manifest;
};
const glob = (pattern: string) => [...new Bun.Glob(pattern).scanSync({ cwd: root })];
const tracked = (pattern: string) =>
  new TextDecoder()
    .decode(Bun.spawnSync(["git", "ls-files", "-z", pattern], { cwd: root }).stdout)
    .split("\0")
    .filter(Boolean);

const workspaceDirs = ["apps", "packages"].flatMap((group) =>
  readdirSync(join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${group}/${entry.name}`)
    .filter((dir) => existsSync(join(root, dir, "package.json"))),
);

test("a dependency shared by two workspaces takes its version from the catalog", () => {
  const { catalog } = readManifest("package.json").workspaces;
  const uses = new Map<string, { dir: string; version: string }[]>();
  for (const dir of workspaceDirs) {
    const pkg = readManifest(`${dir}/package.json`);
    for (const section of ["dependencies", "devDependencies", "peerDependencies"] as const) {
      for (const [name, version] of Object.entries(pkg[section] ?? {})) {
        uses.set(name, [...(uses.get(name) ?? []), { dir, version }]);
      }
    }
  }
  for (const [name, entries] of uses) {
    // Workspace packages link by name, so they are not catalog entries.
    if (entries.length < 2 || name.startsWith("@g13/")) continue;
    for (const { dir, version } of entries) {
      expect(version, `${dir} must use "catalog:" for ${name}`).toBe("catalog:");
      expect(catalog[name], `${name} is missing from workspaces.catalog`).toBeDefined();
    }
  }
});

test("@g13/domain publishes every source file it builds", () => {
  const dir = "packages/domain";
  const exposed = Object.keys(readManifest(`${dir}/package.json`).exports);
  const built = new Set(
    [...read(`${dir}/tsdown.config.ts`).matchAll(/"src\/([\w-]+)\.ts"/g)].map((match) => match[1]),
  );
  const sources = readdirSync(join(root, dir, "src")).filter((file) => file.endsWith(".ts"));

  for (const file of sources) {
    const name = basename(file, ".ts");
    if (built.has(name)) continue;
    const importers = sources.filter(
      (other) =>
        other !== file && new RegExp(`from "\\./${name}"`).test(read(`${dir}/src/${other}`)),
    );
    expect(
      importers.length,
      `${file} is neither exported nor imported by an entry`,
    ).toBeGreaterThan(0);
  }
  for (const name of built) {
    expect(exposed, `tsdown builds ${name} but exports has no "./${name}"`).toContain(`./${name}`);
  }
  for (const path of exposed) {
    expect(built.has(path.slice(2)), `exports "${path}" has no matching build entry`).toBe(true);
  }
});

test("a workspace that imports effect declares it as a catalog dependency", () => {
  for (const dir of workspaceDirs) {
    const sources = glob(`${dir}/src/**/*.ts`).filter((file) => !file.endsWith(".test.ts"));
    if (!sources.some((file) => /from "effect(\/|")/.test(read(file)))) continue;
    const deps = readManifest(`${dir}/package.json`).dependencies ?? {};
    expect(deps.effect, `${dir} imports effect but does not declare it`).toBe("catalog:");
  }
});

test("a validated server function answers a bad payload with its own code", () => {
  for (const file of glob("apps/web/src/server/**/handler.ts")) {
    const source = read(file);
    if (!source.includes("validator(")) continue;
    expect(
      source,
      `${file} validates input; pass it through validateRequest so the client gets { code }`,
    ).toContain("validateRequest(");
  }
});

test("every edit to edge-cached data purges the cached pages", () => {
  // The edge keeps curriculum pages, the resources page, and the sitemap for a week, so an edit
  // that skips the purge stays invisible.
  for (const feature of ["curricula", "lecturers", "resources"]) {
    const source = read(`apps/web/src/server/${feature}/handler.ts`);
    const edits = source.split("export const ").filter((part) => /method: "POST"/.test(part));
    expect(edits.length).toBeGreaterThan(0);
    for (const edit of edits) {
      const name = edit.slice(0, edit.indexOf(" "));
      expect(edit, `${name} changes ${feature}; run it through runAndPurge`).toContain(
        "runAndPurge(",
      );
    }
  }
});

test("the worker handles every cron the deploy schedules", () => {
  const scheduled = [...read("apps/web/cloudflare.config.ts").matchAll(/schedule: "([^"]+)"/g)].map(
    (match) => match[1],
  );
  const handled = [...read("apps/web/src/worker.ts").matchAll(/_CRON = "([^"]+)"/g)].map(
    (match) => match[1],
  );
  expect(scheduled.length).toBeGreaterThan(0);
  expect(handled.sort()).toEqual(scheduled.sort());
});

test("every tagged server failure declares a catalog code", () => {
  for (const file of glob("apps/web/src/server/**/errors.ts")) {
    const source = read(file);
    const failures = source.match(/Schema\.TaggedError/g)?.length ?? 0;
    const codes = source.match(/readonly code/g)?.length ?? 0;
    expect(codes, `${file} declares ${failures} failures but ${codes} codes`).toBe(failures);
  }
});

test("repositories take the clock from the service", () => {
  for (const file of glob("apps/web/src/server/**/repository.ts")) {
    const source = read(file);
    const message = `${file} reads the clock; take now: number from the service`;
    // new Date(now) is the sanctioned conversion of the injected timestamp.
    expect(source, message).not.toMatch(/\bnew Date\(\s*\)/);
    expect(source, message).not.toMatch(/\bDate\.now\(/);
  }
});

test("server code answers failures with rejectRequest, never a thrown Response", () => {
  for (const file of glob("apps/web/src/server/**/*.ts").filter(
    (file) => !file.endsWith(".test.ts"),
  )) {
    expect(read(file), `${file} throws a Response; use rejectRequest(failure)`).not.toMatch(
      /throw new Response\(/,
    );
  }
});

test("models are Schema.Struct so they survive seroval", () => {
  const files = [
    ...glob("packages/domain/src/**/*.ts"),
    ...glob("apps/web/src/server/**/*.ts").filter((file) => /\/(schemas|models)\.ts$/.test(file)),
  ];
  for (const file of files) {
    expect(read(file), `${file} uses Schema.Class; seroval rejects class instances`).not.toMatch(
      /Schema\.Class/,
    );
  }
});

test("tests keep the real fetch", () => {
  for (const file of [...glob("apps/web/src/**/*.ts"), ...glob("packages/*/src/**/*.ts")]) {
    expect(read(file), `${file} replaces globalThis.fetch; use runWithFetch instead`).not.toMatch(
      /globalThis\.fetch\s*=[^=]/,
    );
  }
});

test("ui-sdk is imported from its entries", () => {
  for (const file of [...glob("apps/web/src/**/*.ts"), ...glob("apps/web/src/**/*.tsx")]) {
    const source = read(file);
    expect(source, `${file} imports @ui-sdk/core internals`).not.toMatch(/@ui-sdk\/core\/internal/);
    for (const [, entry] of source.matchAll(/from "@ui-sdk\/([a-z-]+)"/g)) {
      expect(
        ["core"],
        `${file} imports the @ui-sdk/${entry} root; import a component entry`,
      ).toContain(entry);
    }
  }
});

test("shared graph and course modules never import route implementations", () => {
  const files = [
    ...glob("apps/web/src/graph/**/*.ts"),
    ...glob("apps/web/src/graph/**/*.tsx"),
    ...glob("apps/web/src/courses/**/*.ts"),
    ...glob("apps/web/src/courses/**/*.tsx"),
  ];
  for (const file of files) {
    for (const [, specifier] of read(file).matchAll(/from "(@\/[^"]+|\.\.?\/[^"]+)"/g)) {
      expect(
        specifier.startsWith("routes/") || specifier.startsWith("@/routes/"),
        `${file} imports ${specifier}; shared modules must not depend on a feature`,
      ).toBe(false);
    }
  }
});

test("route folders keep implementation files behind a - prefix", () => {
  for (const file of [
    ...glob("apps/web/src/routes/**/*.ts"),
    ...glob("apps/web/src/routes/**/*.tsx"),
  ]) {
    const segments = file.split("/").slice(3);
    if (segments.some((segment) => segment.startsWith("-") || segment === "api")) continue;
    expect(
      read(file),
      `${file} sits outside a - folder but declares no route; move it under a - folder`,
    ).toMatch(/createFileRoute|createServerFileRoute|createRootRoute/);
  }
});

test("user-facing copy never names the repository", () => {
  const walk = (value: unknown): string[] =>
    typeof value === "string"
      ? [value]
      : typeof value === "object" && value !== null
        ? Object.values(value).flatMap(walk)
        : [];
  for (const file of glob("packages/i18n/src/locales/**/*.json")) {
    for (const value of walk(JSON.parse(read(file)))) {
      expect(value, `${file} shows the repository name to users`).not.toContain("g-13");
    }
  }
});

test("a dependency change carries its lockfile", () => {
  // Without a diff base this rule cannot be evaluated; CI sets BASE_REF.
  const base = process.env.BASE_REF?.trim();
  if (!base) return;
  const git = (...args: string[]) =>
    new TextDecoder().decode(Bun.spawnSync(["git", ...args], { cwd: root }).stdout);
  const changed = git("diff", "--name-only", `${base}...HEAD`).split("\n").filter(Boolean);
  const dependencySections = (source: string) => {
    const pkg = JSON.parse(source);
    return JSON.stringify([
      pkg.dependencies ?? {},
      pkg.devDependencies ?? {},
      pkg.peerDependencies ?? {},
      pkg.workspaces?.catalog ?? {},
    ]);
  };
  const dependencyManifests = changed
    .filter((file) => file.endsWith("package.json"))
    .filter((file) => {
      const before = git("show", `${base}:${file}`).trim();
      if (!before || !existsSync(join(root, file))) return true;
      return dependencySections(before) !== dependencySections(read(file));
    });
  if (dependencyManifests.length === 0) return;
  expect(
    changed,
    `${dependencyManifests.join(", ")} changed dependencies without bun.lock; run bun install`,
  ).toContain("bun.lock");
});

test("markdown links resolve", () => {
  for (const file of tracked("*.md")) {
    // A destination is either `<...>`, which may hold parentheses, or a bare one up to `)`.
    for (const [, bracketed, bare] of read(file).matchAll(/\]\((?:<([^>]*)>|([^)#<][^)]*))\)/g)) {
      const target = bracketed ?? bare;
      if (/^[a-z][a-z+.-]*:/i.test(target) || target.startsWith("#")) continue;
      const path = target.split("#")[0];
      expect(
        existsSync(resolve(root, dirname(file), path)),
        `${file} links to missing ${path}`,
      ).toBe(true);
    }
  }
});

test("every external GitHub Action is pinned to a full commit SHA", () => {
  const files = [...tracked(".github/workflows/*.yml"), ...tracked(".github/actions/*/action.yml")];
  const refs = files.flatMap((file) =>
    [...read(file).matchAll(/^\s*(?:-\s+)?uses:\s*["']?([^\s"'#]+)/gm)].map((match) => ({
      file,
      ref: match[1] ?? "",
    })),
  );

  expect(refs.length).toBeGreaterThan(0);
  for (const { file, ref } of refs) {
    if (ref.startsWith("./")) continue;
    expect(ref, `${file} must pin ${ref} to a full commit SHA`).toMatch(/@[0-9a-f]{40}$/);
  }
});
