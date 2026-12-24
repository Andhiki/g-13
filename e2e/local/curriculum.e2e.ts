import { test } from "@e2e-dev/web";
import { expect } from "e2e";

const courseTitle = /^(algoritma dan struktur data|algorithms and data structures)$/i;
const courseTrigger = /cari mata kuliah|search courses/i;
const closeDetails = /tutup detail mata kuliah|close course details/i;

for (const { edition, code } of [
  { edition: "2021", code: "MII21-1203" },
  { edition: "2026", code: "PACS262201" },
]) {
  test(`Curriculum ${edition}: find a course, inspect prerequisites, and reopen its link`, async ({
    app,
    browser,
    screen,
  }) => {
    await app.open(`/?kurikulum=${encodeURIComponent(JSON.stringify(edition))}`);
    await expect(screen.getByRole("button", { name: courseTrigger })).toBeVisible();
    const search = screen.getByRole("combobox", { name: courseTrigger });
    await expect
      .poll(async () => {
        if (await search.isVisible()) return true;
        await browser.keyboard.press("/");
        return search.isVisible();
      })
      .toBe(true);
    await expect(search).toBeFocused();
    await search.fill("E2E_MISSING_COURSE");
    await expect(screen.getByText(/tidak ada mata kuliah|no courses match/i)).toBeVisible();
    await search.clear();
    await search.fill(code);
    await screen.getByRole("option", { name: new RegExp(code, "i") }).click();
    const title = screen.getByRole("heading", { name: courseTitle });
    await expect(title).toBeVisible();
    await expect(screen.getByText(/^(prasyarat|prerequisites)$/i).first()).toBeVisible();
    await expect(
      screen.getByRole("dialog", { name: courseTitle }).getByRole("button", {
        name: /^(buka detail pemrograman|open details? (?:for )?programming)$/i,
      }),
    ).toBeVisible();
    const link = await browser.url();
    expect(new URL(link).searchParams.get("mk")).toContain(code);
    await screen.getByRole("button", { name: /tampilkan daftar|show list/i }).click();
    await expect(screen.getByRole("heading", { name: /^(mata kuliah|courses)$/i })).toBeVisible();
    expect(new URL(await browser.url()).searchParams.get("kurikulum")).toContain(edition);
    await app.open(link);
    await expect(title).toBeVisible();
    await expect(screen.getByRole("button", { name: closeDetails })).toBeVisible();
  });
}

test("An unknown course deep link leaves the explorer usable", async ({ app, browser, screen }) => {
  await app.open("/?kurikulum=%222026%22&mk=E2E_UNKNOWN");
  const trigger = screen.getByRole("button", { name: courseTrigger });
  await expect(screen.getByRole("button", { name: closeDetails })).toBeHidden();
  await trigger.click();
  await screen.getByRole("combobox", { name: courseTrigger }).fill("PACS262201");
  await screen.getByRole("option", { name: /PACS262201/i }).click();
  await expect(screen.getByRole("heading", { name: courseTitle })).toBeVisible();
  await screen.getByRole("button", { name: /pilih kurikulum|choose curriculum/i }).click();
  await screen.getByRole("radio", { name: /^2021/ }).click();
  await expect(browser).toHaveURL(/kurikulum=2021(?=&|$)/);
  await expect(screen.getByRole("button", { name: closeDetails })).toBeHidden();
});

test("The keyboard reaches courses outside the map's view", async ({ app, browser, screen }) => {
  await app.open("/?kurikulum=%222026%22");
  await expect(
    screen
      .getByRole("navigation", { name: /navigasi semester|semester navigation/i })
      .getByRole("button", {
        name: "Semester 1",
      }),
  ).toHaveAttribute("aria-pressed", "true");
  const course = screen.getByRole("button", {
    name: /^(?:buka detail|open details) (?:temu balik informasi|information retrieval)$/i,
  });
  const box = () =>
    browser.evaluate(() => {
      const button = document.activeElement;
      if (!button?.matches("[data-course-button]")) return null;
      const { left, top, right, bottom } = button.getBoundingClientRect();
      return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    });
  await course.focus();
  await expect.poll(box).toBe(true);
  await browser.keyboard.press("Enter");
  await expect(
    screen.getByRole("heading", { name: /^(temu balik informasi|information retrieval)$/i }),
  ).toBeVisible();
});

test("A prerequisite that may share the semester says so", async ({ app, screen }) => {
  await app.open("/?kurikulum=2021&mk=MII21-2502");
  const details = screen.getByRole("dialog", {
    name: /^(praktikum basis data|database lab work)$/i,
  });
  await expect(
    details.getByRole("button", {
      name: /^(buka detail basis data, boleh diambil bersamaan|open details database, can be taken together)$/i,
    }),
  ).toBeVisible();
  await app.open("/?kurikulum=2021&mk=MII21-2501");
  await expect(
    screen.getByRole("dialog", { name: /^(basis data|database)$/i }).getByRole("button", {
      name: /^(buka detail matematika diskrit|open details discrete mathematics)$/i,
    }),
  ).toBeVisible();
});

test("The GitHub star message sits in the middle of the screen", async ({
  app,
  browser,
  screen,
}) => {
  await browser.addInitScript(() => {
    if (location.protocol === "http:") {
      // The fifth opened course shows the message.
      localStorage.setItem("g13-star-nudge", '{"courses":["a","b","c","d"]}');
    }
  });
  await app.open("/?kurikulum=%222026%22&mk=PACS262201");
  await expect(screen.getByRole("link", { name: /beri bintang|star on github/i })).toBeVisible();
  const box = await browser.evaluate(() => {
    const toast = document.querySelector('[data-slot="toast"]');
    if (!toast) return null;
    const { left, right } = toast.getBoundingClientRect();
    return { left, right: window.innerWidth - right };
  });
  expect(box?.left).toBeGreaterThanOrEqual(0);
  // A scrollbar may take a few pixels on one side.
  expect(Math.abs((box?.left ?? 0) - (box?.right ?? 0))).toBeLessThanOrEqual(20);
});
