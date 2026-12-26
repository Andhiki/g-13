import { expect } from "e2e";
import type { TestFixtures } from "e2e";
import type { WebFixtures } from "@e2e-dev/web";
import { randomUUID } from "node:crypto";
import { courseFilter, holdToConfirm, lecturerFilter } from "../fixtures/dashboard.ts";
import { fixture } from "../fixtures/database.ts";
import type { Role } from "../fixtures/database.ts";
import { test } from "../fixtures/local-test.ts";
import { courseCombobox, lecturerSearchLabel, writeReviewButton } from "../fixtures/locators.ts";
import { profile } from "../fixtures/review-form.ts";
import { notFound } from "../routes.ts";

const catalogs = {
  course: {
    path: "courses",
    kind: "course",
    heading: "Courses",
    filter: courseFilter,
    group: "Name",
    label: "Indonesian",
  },
  lecturer: {
    path: "lecturers",
    kind: "lecturer",
    heading: "Lecturers",
    filter: lecturerFilter,
    group: undefined,
    label: "Full name",
  },
} as const;

type CatalogConfig = (typeof catalogs)[keyof typeof catalogs];

async function deleteCatalogRecord(
  {
    app,
    screen,
    signIn,
  }: Pick<TestFixtures & WebFixtures, "app" | "screen"> & { signIn: (role: Role) => Promise<void> },
  catalog: CatalogConfig,
  query: string,
) {
  await signIn("maintainer");
  await app.open(`/dashboard/${catalog.path}`);
  await screen.getByPlaceholder(catalog.filter).fill(query);
  await screen.getByRole("button", { name: "Delete", exact: true }).first().click();
  await holdToConfirm(screen, "Confirm delete", `Hold to Delete ${catalog.kind}`);
  await expect(screen.getByText(`No matching ${catalog.path}`)).toBeVisible();
}

for (const catalog of Object.values(catalogs)) {
  test(`Create, edit, delete, and restore a ${catalog.kind}`, async ({
    app,
    browser,
    screen,
    signIn,
  }) => {
    await signIn("maintainer");
    await app.open(`/dashboard/${catalog.path}`);
    await expect(screen.getByRole("heading", { name: catalog.heading })).toBeVisible();
    const filter = screen.getByPlaceholder(catalog.filter);
    const title = `Add ${catalog.kind}`;
    const name = `E2E Disposable Record ${randomUUID().slice(0, 8)}`;
    const revised = `${name} Revised`;
    await filter.fill("nonexistent record");
    await expect(screen.getByText(`No matching ${catalog.path}`)).toBeVisible();
    await filter.clear();
    await screen.getByRole("button", { name: title }).first().click();
    const form = screen.getByRole("dialog", { name: title });
    const field = (root: typeof form) =>
      catalog.group
        ? root.getByRole("group", { name: catalog.group }).getByLabel(catalog.label)
        : root.getByLabel(catalog.label);
    const submit = form.getByRole("button", { name: title });
    await submit.click();
    await expect(field(form)).toHaveAttribute("aria-invalid", "true");
    if (catalog.kind === "course") {
      await form.getByLabel("Code").fill(`E2ETEST${randomUUID().slice(0, 8)}`);
      await form.getByRole("group", { name: "Name" }).getByLabel("English").fill(name);
    }
    await field(form).fill(name);
    await submit.click();
    await expect(form).toBeHidden();

    await filter.fill(name);
    await expect(
      screen.getByTestId("search-match").filter({ hasText: name }).first(),
    ).toBeVisible();
    await screen.getByRole("button", { name: /inspect.*e2e disposable record/i }).click();
    await expect(
      screen.getByText(`${catalog.kind} details`, { exact: false }).first(),
    ).toBeVisible();
    const inspectorLabel =
      catalog.kind === "course" ? "Selected course details" : "Selected lecturer details";
    const inspector = screen.getByRole("complementary", { name: inspectorLabel });
    const edit = inspector.getByRole("button", { name: "Edit", exact: true });
    await edit.click();
    const editForm = screen.getByRole("dialog", { name: `Edit ${catalog.kind}` });
    await field(editForm).fill("Canceled edit");
    await editForm.getByRole("button", { name: "Cancel" }).click();
    await expect(screen.getByText("Canceled edit")).toBeHidden();
    await expect(editForm).toBeHidden();
    // The exit overlay still eats pointer clicks; activate the trigger by keyboard.
    await edit.press("Enter");
    await field(editForm).fill(revised);
    if (catalog.kind === "course") {
      await editForm.getByRole("group", { name: "Name" }).getByLabel("English").fill(revised);
    }
    await editForm.getByRole("button", { name: "Save changes" }).click();
    await expect(editForm).toBeHidden();
    await browser.reload();
    await filter.fill(revised);
    await expect(screen.getByText(revised, { exact: true }).first()).toBeVisible();

    const remove = inspector.getByRole("button", { name: "Delete", exact: true });
    const confirmDelete = screen.getByRole("dialog", { name: "Confirm delete" });
    await remove.click();
    await confirmDelete.getByRole("button", { name: "Cancel" }).click();
    await expect(confirmDelete).toBeHidden();
    await expect(remove).toBeVisible();
    // The exit overlay still eats pointer clicks; reopen by keyboard.
    await remove.press("Enter");
    await holdToConfirm(screen, "Confirm delete", `Hold to Delete ${catalog.kind}`);
    await expect(
      screen.getByRole("button", { name: /inspect.*e2e disposable record/i }),
    ).toBeHidden();
    // The delete dialog exit overlay can intercept a pointer click.
    await screen.getByRole("button", { name: /^deleted\b/i }).press("Enter");
    await expect(screen.getByText(revised, { exact: true }).first()).toBeVisible();
    await screen.getByRole("button", { name: "Restore", exact: true }).first().click();
    const confirmRestore = screen.getByRole("dialog", { name: "Confirm restore" });
    await confirmRestore.getByRole("button", { name: `Restore ${catalog.kind}` }).click();
    await expect(confirmRestore).toBeHidden();
    // The restore dialog's exit overlay can eat the first pointer click.
    await screen.getByRole("button", { name: /^active\b/i }).press("Enter");
    await expect(screen.getByText(revised, { exact: true }).first()).toBeVisible();
  });
}

test("A deleted course is unavailable for new reviews and its published reviews remain", async ({
  app,
  screen,
  signIn,
}) => {
  await deleteCatalogRecord({ app, screen, signIn }, catalogs.course, "E2E101");
  await app.open(profile);
  await expect(screen.getByText(fixture.review)).toBeVisible();
  await screen.getByRole("button", { name: writeReviewButton }).first().click();
  const course = screen.getByRole("dialog").getByRole("combobox", { name: courseCombobox });
  await course.fill("E2E");
  await expect(screen.getByRole("option", { name: /E2E102/i })).toBeVisible();
  await expect(screen.getByRole("option", { name: /E2E101/i })).toBeHidden();
});

test("A deleted lecturer is removed from public search and the profile review entry", async ({
  app,
  screen,
  signIn,
}) => {
  await deleteCatalogRecord({ app, screen, signIn }, catalogs.lecturer, fixture.lecturerId);
  await app.open("/lecturers");
  await screen.getByLabel(lecturerSearchLabel).fill(fixture.lecturer);
  await expect(
    screen.getByRole("link", { name: new RegExp(`^${fixture.lecturer}\\b`, "i") }),
  ).toBeHidden();
  await app.open(profile);
  await expect(screen.getByRole("heading", { name: notFound })).toBeVisible();
  await expect(screen.getByRole("button", { name: writeReviewButton })).toBeHidden();
});

test("A failed save says why and keeps the form", async ({ app, browser, screen, signIn }) => {
  await signIn("maintainer");
  await app.open("/dashboard/courses");
  const code = `E2ETEST${randomUUID().slice(0, 8)}`;
  const form = screen.getByRole("dialog", { name: "Add course" });
  const names = form.getByRole("group", { name: "Name" });
  const submit = form.getByRole("button", { name: "Add course" });
  const fillCourse = async () => {
    // Open by keyboard: a closing dialog's overlay can still eat a pointer click.
    await screen.getByRole("button", { name: "Add course" }).first().press("Enter");
    await form.getByLabel("Code").fill(code);
    await names.getByLabel("Indonesian").fill("E2E Kursus Ganda");
    await names.getByLabel("English").fill("E2E Duplicate Course");
  };
  await fillCourse();
  await submit.click();
  await expect(form).toBeHidden();
  await fillCourse();
  await submit.click();
  await expect(form.getByText(/another course already uses this code/i)).toBeVisible();

  // The session ends while the form is open; signing in again saves the same form.
  await form.getByLabel("Code").fill(`${code}B`);
  await browser.clearCookies();
  await submit.click();
  await expect(form.getByText(/your session ended/i)).toBeVisible();
  await expect(names.getByLabel("Indonesian")).toHaveValue("E2E Kursus Ganda");
  await signIn("maintainer");
  await submit.click();
  await expect(form).toBeHidden();
});
