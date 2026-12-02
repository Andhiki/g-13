import { expect } from "e2e";
import { test } from "../fixtures/local-test.ts";

test("A payload the server rejects returns a 400 and shows its message in the form", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  const title = "Judul pengujian";
  // The form blocks over-limit titles, so lengthen it on the way out to reach the server check.
  const overLimit = "a".repeat(121);
  await browser.route("**/_serverFn/**", async (route) => {
    const body = route.request.postData;
    if (route.request.method !== "POST" || !body?.includes(title)) return route.fallback();
    await route.continue({ postData: body.replaceAll(title, overLimit) });
  });

  await signIn("admin");
  await app.open("/dashboard/resources");
  await screen.getByRole("button", { name: "Add resource", exact: true }).first().click();
  const form = screen.getByRole("dialog", { name: "Add learning resource" });
  const titles = form.getByRole("group", { name: "Title" });
  const descriptions = form.getByRole("group", { name: "Description" });
  await titles.getByRole("textbox", { name: "Indonesian" }).fill(title);
  await titles.getByRole("textbox", { name: "English" }).fill("Test resource");
  await descriptions.getByRole("textbox", { name: "Indonesian" }).fill("Deskripsi pengujian.");
  await descriptions.getByRole("textbox", { name: "English" }).fill("Test description.");
  await form.getByRole("textbox", { name: "Link" }).fill("https://example.com/resource");

  const rejected = browser.waitForResponse("**/_serverFn/**");
  await form.getByRole("button", { name: "Add resource", exact: true }).click();
  const response = await rejected;
  expect(response.status).toBe(400);
  expect(await response.text()).toContain("INVALID_INPUT");
  await expect(
    form.getByText("The Indonesian title must be 120 characters or fewer.", { exact: true }),
  ).toBeVisible();
});
