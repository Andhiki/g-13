import { expect, test } from "bun:test";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { createI18n } from "@/i18n";
import { ReviewChecksNote } from "./ReviewChecksNote";

test("the review form's privacy link opens a new tab so the draft survives", async () => {
  const router = createRouter({
    routeTree: createRootRoute({ component: ReviewChecksNote }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  const i18n = createI18n({ language: "en", namespace: "lecturers", messages: {}, common: {} });
  const html = renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>,
  );
  const link = html.match(/<a[^>]*href="\/privacy"[^>]*>.*?<\/a>/)?.[0];
  expect(link).toContain('target="_blank"');
  expect(link).toContain("(opens in a new tab)");
});
