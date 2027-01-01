import { test } from "@e2e-dev/web";
import type { WebFixtures } from "@e2e-dev/web";
import { expect } from "e2e";
import {
  backButton,
  closeCourseDetails,
  focusedCourseButton,
  settingsButton,
} from "../fixtures/locators.ts";

const answerChoices = /pilihan jawaban|answer choices/i;
const nextButton = /^(lanjut|next)$/i;
const shareButton = /^bagikan$|^share$/i;
const copyLinkItem = /^(salin tautan|copy link)$/i;
const roadmapLink = /tautan roadmap|roadmap link/i;
const defaultPlanPath = `/roadmap?${new URLSearchParams({
  kurikulum: '"2026"',
  minat: "Analisis Data",
  iup: "tidak",
  magang: "tidak",
  hasil: "true",
})}`;

function blockClipboard(browser: WebFixtures["browser"]) {
  return browser.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Clipboard unavailable")) },
    });
  });
}

for (const { edition, semesters } of [
  { edition: "2021", semesters: 8 },
  { edition: "2026", semesters: 7 },
]) {
  test(`Roadmap ${edition}: generate a ${semesters}-semester plan and reopen its shared link`, async ({
    app,
    browser,
    screen,
  }) => {
    await blockClipboard(browser);
    await app.open("/roadmap");
    const answers = screen.getByRole("group", { name: answerChoices });
    const next = screen.getByRole("button", { name: nextButton });
    await answers.getByRole("button", { name: new RegExp(`^${edition}\\b`) }).click();
    await next.click();
    await answers.getByRole("button", { name: /reguler|regular/i }).click();
    await next.click();
    const interest = answers.getByRole("button").first();
    await interest.click();
    await next.click();
    await screen.getByRole("button", { name: backButton }).click();
    await expect(interest).toHaveAttribute("aria-pressed", "true");
    await next.click();
    await answers.getByRole("button", { name: /^(tidak|no)$/i }).click();
    await screen.getByRole("button", { name: /lihat roadmap|view roadmap/i }).click();

    const target = screen.getByText(`${semesters} semester`, { exact: false }).first();
    if (!(await target.isVisible())) {
      await screen
        .getByRole("button", { name: /buka filter roadmap|open roadmap filters/i })
        .click();
    }
    await target.click();
    const share = screen.getByRole("button", { name: shareButton });
    await share.click();
    await screen.getByRole("menuitem", { name: copyLinkItem }).click();
    const link = await screen.getByLabel(roadmapLink).inputValue();
    const params = new URL(link).searchParams;
    expect(params.get("kurikulum")).toContain(edition);
    expect(params.get("lulus")).toBe(String(semesters));
    await app.clearState();
    await app.open(link);
    await expect(share).toBeVisible();
    expect(new URL(await browser.url()).searchParams.get("lulus")).toBe(String(semesters));
    await expect(
      screen.getByText(new RegExp(`(?:semester ${semesters}|${semesters} semester)`, "i")).first(),
    ).toBeVisible();
  });
}

test("Enter in the quiz acts on the focused control before it advances", async ({
  app,
  browser,
  screen,
}) => {
  await app.open("/roadmap");
  const answers = screen.getByRole("group", { name: answerChoices });
  const curriculum = answers.getByRole("button", { name: /^2021\b/ });
  const first = answers.getByRole("button").first();
  const second = answers.getByRole("button").nth(1);

  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await browser.keyboard.press("2");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(second).toBeFocused();

  await first.focus();
  await browser.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(second).toHaveAttribute("aria-pressed", "false");
  await expect(curriculum).toBeVisible();

  const settings = screen.getByRole("button", { name: settingsButton }).first();
  await settings.focus();
  await browser.keyboard.press("Enter");
  const dialog = screen.getByRole("dialog", { name: settingsButton });
  await expect(dialog).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(curriculum).toBeVisible();

  await first.focus();
  await browser.keyboard.press("Enter");
  await expect(answers.getByRole("button", { name: /reguler|regular/i })).toBeVisible();
});

test("Incomplete roadmap resumes at the first missing applicable answer", async ({
  app,
  screen,
}) => {
  await app.open("/roadmap?kurikulum=%222026%22&iup=ya&minat=invalid&langkah=magang");
  await expect(screen.getByRole("heading", { name: /exposure apa|which exposure/i })).toBeVisible();
  const choices = screen.getByRole("group", { name: answerChoices });
  const next = screen.getByRole("button", { name: nextButton });
  await choices.getByRole("button").first().click();
  await next.click();
  await choices.getByRole("button").first().click();
  await next.click();
  await choices.getByRole("button", { name: /^(tidak|no)$/i }).click();
  await screen.getByRole("button", { name: /lihat roadmap|view roadmap/i }).click();
  await expect(screen.getByRole("button", { name: shareButton })).toBeVisible();
});

test("A supported elective replacement survives sharing and a reload", async ({
  app,
  browser,
  screen,
}) => {
  await blockClipboard(browser);
  await app.open(defaultPlanPath);
  const original = screen.getByRole("button", {
    name: /buka detail temu balik informasi|open details? .*information retrieval/i,
  });
  await original.press("Enter");
  await screen.getByRole("button", { name: /ganti mata kuliah pilihan|replace elective/i }).click();
  const dialog = screen.getByRole("dialog", {
    name: /ganti mata kuliah pilihan|replace elective/i,
  });
  await dialog.getByRole("combobox").click();
  await browser.keyboard.type("trading");
  await screen
    .getByRole("option", { name: /algoritma untuk trading|algorithms for trading/i })
    .click();
  await dialog.getByRole("button", { name: /gunakan mata kuliah ini|use this course/i }).click();
  await expect(dialog).toBeHidden();
  await screen.getByRole("button", { name: closeCourseDetails }).click();
  await browser.reload();
  await screen.getByRole("button", { name: shareButton }).press("Enter");
  await screen.getByRole("menuitem", { name: copyLinkItem }).press("Enter");
  const link = await screen.getByLabel(roadmapLink).inputValue();
  expect(JSON.parse(new URL(link).searchParams.get("ganti") ?? "{}")).toEqual({
    PACS262422: "PACS262402",
  });
  await app.clearState();
  await app.open(link);
  await browser.reload();
  await expect(
    screen.getByRole("button", {
      name: /buka detail algoritma untuk trading|open details? .*algorithms for trading/i,
    }),
  ).toBeVisible();
  await expect(original).toBeHidden();
});

test("Tab moves through roadmap courses and pans to the focused one", async ({
  app,
  browser,
  screen,
}) => {
  await app.open(defaultPlanPath);
  const notes = screen.getByRole("button", { name: /^(progres dan catatan|progress and notes)/i });
  await expect(notes).toBeVisible();
  await expect(
    screen.getByRole("button", { name: /buka detail temu balik|open details information/i }),
  ).toBeVisible();
  await notes.focus();
  await browser.keyboard.press("Tab");
  const first = await focusedCourseButton(browser);
  expect(first?.label).toMatch(/^(buka detail|open details)/i);
  await browser.keyboard.press("Tab");
  const second = await focusedCourseButton(browser);
  expect(second?.label).toMatch(/^(buka detail|open details)/i);
  expect(second?.label === first?.label).toBe(false);

  await screen
    .getByRole("button", {
      name: /^(?:buka detail|open details) (?:tugas akhir|skripsi|final project),/i,
    })
    .focus();
  await expect.poll(async () => (await focusedCourseButton(browser))?.inside).toBe(true);
});

test("A student partway through plans the rest from their current semester", async ({
  app,
  browser,
  screen,
}) => {
  await app.open(defaultPlanPath);
  await screen.getByRole("button", { name: /^(atur semesterku|set my semester)$/i }).click();
  const dialog = screen.getByRole("dialog", {
    name: /kamu sekarang di semester berapa|which semester are you in/i,
  });
  await dialog.getByRole("radio", { name: /^semester 5$/i }).click();

  const calculus = dialog.getByRole("checkbox", { name: /^(?:kalkulus|calculus) i\s*3/i });
  await expect(calculus).toBeChecked();
  await calculus.click();
  await expect(calculus).not.toBeChecked();
  // The dialog sits inside the graph, which must leave its wheel events alone or the list can't scroll.
  expect(
    await browser.evaluate(
      () =>
        document
          .querySelector("[role=dialog] [role=checkbox]")
          ?.dispatchEvent(
            new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 100 }),
          ) ?? null,
    ),
  ).toBe(true);
  await dialog
    .getByRole("button", { name: /mata kuliah pilihan dan yang lulus|electives and courses/i })
    .click();
  const retrieval = dialog.getByRole("checkbox", {
    name: /^(?:temu balik informasi|information retrieval)/i,
  });
  await expect(retrieval).not.toBeChecked();
  await retrieval.click();
  await dialog.getByRole("button", { name: /^(perbarui roadmap|update roadmap)$/i }).click();
  await expect(dialog).toBeHidden();

  const planned = async () => {
    await expect(
      screen.getByRole("button", { name: /^(sekarang semester 5|now in semester 5)$/i }),
    ).toBeVisible();
    await expect(screen.getByText(/^semester 5 .*(sekarang|now)$/i)).toBeVisible();
    await expect(screen.getByText(/^semester 4 .*(sudah lulus|passed)$/i)).toBeVisible();
  };
  await planned();
  const params = new URL(await browser.url()).searchParams;
  expect(params.get("semester")).toBe("5");
  expect(JSON.parse(params.get("selesai") ?? "{}")).toEqual({
    PACS262422: true,
    PAKF262103: false,
  });

  await screen
    .getByRole("button", { name: /buka detail kalkulus i,|open details calculus i,/i })
    .click();
  await expect(screen.getByText(/(rencana semester|planned semester) 5/i)).toBeVisible();
  await browser.reload();
  await planned();
});

test("A student who failed a course repeats it and sees what still waits for a pass", async ({
  app,
  browser,
  screen,
}) => {
  await app.open(defaultPlanPath);
  await screen.getByRole("button", { name: /^(atur semesterku|set my semester)$/i }).click();
  const dialog = screen.getByRole("dialog", {
    name: /kamu sekarang di semester berapa|which semester are you in/i,
  });
  await dialog.getByRole("radio", { name: /^semester 2$/i }).click();
  await dialog.getByRole("checkbox", { name: /^(?:pemrograman|programming)\s*3/i }).click();
  const failed = dialog.getByRole("radio", { name: /^(tidak lulus|taken, not passed)$/i });
  await failed.click();
  await expect(failed).toBeChecked();
  await dialog.getByRole("button", { name: /^(perbarui roadmap|update roadmap)$/i }).click();
  await expect(dialog).toBeHidden();
  const params = new URL(await browser.url()).searchParams;
  expect(JSON.parse(params.get("selesai") ?? "{}")).toEqual({ PAKF262105: "taken" });

  await screen
    .getByRole("button", {
      name: /buka detail pemrograman,|open details programming,/i,
    })
    .click();
  await expect(screen.getByText(/(mengulang di semester|repeat in semester) 3/i)).toBeVisible();
  await expect(
    screen.getByText(/harus lulus ini dulu.*struktur data|pass this first.*data structures/i),
  ).toBeVisible();
});

test("A student adjusts next semester's courses to a lower credit limit and copies them", async ({
  app,
  browser,
  screen,
}) => {
  await blockClipboard(browser);
  await app.open(`${defaultPlanPath}&semester=4`);
  // A plan with a current semester opens there, not at semester 1.
  await expect(screen.getByText(/^semester 4 .*(sekarang|now)$/i)).toBeVisible();
  await screen.getByRole("button", { name: /^(semester depan|next semester)$/i }).click();
  const dialog = screen.getByRole("dialog", { name: /(rencana|plan for) semester 5/i });
  await dialog.getByRole("radio", { name: /^15$/ }).click();
  await expect(dialog.getByText(/undur minimal \d+ sks|move at least \d+ later/i)).toBeVisible();

  const later = dialog.getByRole("button", { name: /^(undur metodologi|move .*research meth)/i });
  await later.click();
  await expect(later).toBeHidden();
  await expect(dialog.getByText(/^sekarang di semester 7$|^now in semester 7/i)).toBeVisible();
  expect(JSON.parse(new URL(await browser.url()).searchParams.get("pindah") ?? "{}")).toEqual({
    PACS262412: 6,
  });
  await dialog.getByRole("button", { name: /^(salin daftar|copy list)$/i }).click();
  await expect(
    dialog.getByRole("textbox", { name: /daftar mata kuliah|course list/i }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: /^(kembalikan|bring) /i }).click();
  await expect(later).toBeVisible();
});
