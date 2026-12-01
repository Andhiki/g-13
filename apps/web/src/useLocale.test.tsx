import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { createI18n, ensureNamespace } from "./i18n";
import { useLocale } from "./useLocale";

function Label({ k, values }: { k: string; values?: Record<string, unknown> }) {
  const { text } = useLocale("exam");
  return <>{text(k, values)}</>;
}

function render(i18n: ReturnType<typeof createI18n>, k: string, values?: Record<string, unknown>) {
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <Label k={k} values={values} />
    </I18nextProvider>,
  );
}

test("cached translations refresh when a namespace bundle is added", () => {
  const i18n = createI18n({ language: "id", namespace: "common", messages: {}, common: {} });
  // Before the namespace loads, the key itself is the fallback.
  expect(render(i18n, "Folder")).toBe("Folder");
  ensureNamespace(i18n, "id", "exam", { Folder: "Map" });
  expect(render(i18n, "Folder")).toBe("Map");
  expect(render(i18n, "Folder")).toBe("Map");
});

test("calls with values are interpolated, not cached", () => {
  const i18n = createI18n({
    language: "en",
    namespace: "exam",
    messages: { "{{n}} files": "{{n}} files" },
    common: {},
  });
  expect(render(i18n, "{{n}} files", { n: 2 })).toBe("2 files");
  expect(render(i18n, "{{n}} files", { n: 3 })).toBe("3 files");
});
