import { expect, test } from "bun:test";
import { lazyFiles } from "./lazy-chunk-preload";

function chunk(fileName: string, imports: string[], css: string[] = [], isEntry = false) {
  return {
    type: "chunk" as const,
    fileName,
    isEntry,
    imports,
    moduleIds: [`/src/${fileName.replace(".js", ".tsx")}`],
    viteMetadata: { importedCss: new Set(css) },
  };
}

test("lists what a lazy module downloads beyond the entry script", () => {
  const bundle = {
    "entry.js": chunk("entry.js", ["react.js"], ["app.css"], true),
    "react.js": chunk("react.js", []),
    "Map.js": chunk("Map.js", ["react.js", "graph.js"]),
    "graph.js": chunk("graph.js", ["react.js", "Map.js"], ["graph.css"]),
    "Other.js": chunk("Other.js", []),
    "app.css": { type: "asset" as const },
  };
  expect(lazyFiles(bundle, "/Map.tsx")).toEqual({
    scripts: ["/Map.js", "/graph.js"],
    styles: ["/graph.css"],
  });
});

test("fails the build when the module moved", () => {
  expect(() => lazyFiles({}, "/Map.tsx")).toThrow("/Map.tsx");
});
