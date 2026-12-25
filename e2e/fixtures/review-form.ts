import { expect } from "e2e";
import type { TestFixtures } from "e2e";
import type { WebFixtures } from "@e2e-dev/web";
import { fixture } from "./database.ts";
import {
  courseCombobox,
  experienceLabel,
  submitReviewButton,
  termCombobox,
  writeReviewButton,
} from "./locators.ts";

export const profile = `/lecturers/${fixture.lecturerId}`;

type ReviewPage = Pick<TestFixtures & WebFixtures, "app" | "browser" | "screen">;

export async function fillReview(
  { app, browser, screen }: ReviewPage,
  body: string,
  options: { author?: string; rejected?: boolean; interactive?: boolean; rated?: boolean } = {},
) {
  const token = options.rejected ? "e2e-rejected" : "e2e-verified";
  await browser.route("https://challenges.cloudflare.com/turnstile/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `(() => {
      let container;
      let options;
      const pass = () => options.callback(${JSON.stringify(token)});
      const ask = () => {
        options['before-interactive-callback']();
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'E2E verify';
        button.onclick = () => { button.remove(); options['after-interactive-callback'](); pass(); };
        container.append(button);
      };
      window.turnstile = {
        render: (element, settings) => { container = element; options = settings; return 'e2e'; },
        execute: () => (${Boolean(options.interactive)} ? ask() : pass()),
        reset: () => {},
        remove: () => {},
      };
    })();`,
    }),
  );
  await app.open(profile);
  await screen.getByRole("button", { name: writeReviewButton }).first().click();
  const dialog = screen.getByRole("dialog");
  await dialog.getByRole("combobox", { name: courseCombobox }).fill("E2E101");
  await dialog.getByRole("option", { name: /E2E101/i }).click();
  await dialog.getByRole("combobox", { name: termCombobox }).click();
  await dialog.getByRole("option").first().click();
  await expect(dialog).toBeVisible();
  const metrics = [/kejelasan|clarity/i, /dukungan|support/i, /pengorganisasian|organization/i];
  for (const metric of options.rated === false ? [] : metrics) {
    const rating = dialog.getByRole("radio", {
      name: new RegExp(`(?:${metric.source}).*5 (?:dari|of) 5`, "i"),
    });
    await rating.click();
  }
  await dialog.getByLabel(experienceLabel).fill(body);
  if (options.author !== undefined) {
    await dialog.getByLabel(/kirim sebagai anonim|submit anonymously/i).click();
    await dialog.getByLabel(/nama tampilan|display name/i).fill(options.author);
  }
  await expect.poll(() => browser.evaluate(() => "turnstile" in window)).toBe(true);
  return dialog.getByRole("button", { name: submitReviewButton });
}
