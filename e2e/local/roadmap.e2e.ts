import { test } from "@e2e-dev/web";
import { expect } from "e2e";

for (const { edition, semesters } of [
  { edition: "2021", semesters: 8 },
  { edition: "2026", semesters: 7 },
]) {
  test(`Roadmap ${edition}: generate a ${semesters}-semester plan and reopen its shared link`, async ({
    app,
    browser,
    screen,
  }) => {
    await browser.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: () => Promise.reject(new Error("Clipboard unavailable")) },
      });
    });
    await app.open("/roadmap");
    const answers = screen.getByRole("group", { name: /pilihan jawaban|answer choices/i });
    const next = screen.getByRole("button", { name: /^(lanjut|next)$/i });
    await answers.getByRole("button", { name: new RegExp(`^${edition}\\b`) }).click();
    await next.click();
    await answers.getByRole("button", { name: /reguler|regular/i }).click();
    await next.click();
    const interest = answers.getByRole("button").first();
    await interest.click();
    await next.click();
    await screen.getByRole("button", { name: /^(kembali|back)$/i }).click();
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
    const share = screen.getByRole("button", { name: /^bagikan$|^share$/i });
    await share.click();
    const link = await screen.getByLabel(/tautan roadmap|roadmap link/i).inputValue();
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
  const answers = screen.getByRole("group", { name: /pilihan jawaban|answer choices/i });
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

  const settings = screen.getByRole("button", { name: /^(pengaturan|settings)$/i }).first();
  await settings.focus();
  await browser.keyboard.press("Enter");
  const dialog = screen.getByRole("dialog", { name: /^(pengaturan|settings)$/i });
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
  const choices = screen.getByRole("group", { name: /pilihan jawaban|answer choices/i });
  const next = screen.getByRole("button", { name: /^(lanjut|next)$/i });
  await choices.getByRole("button").first().click();
  await next.click();
  await choices.getByRole("button").first().click();
  await next.click();
  await choices.getByRole("button", { name: /^(tidak|no)$/i }).click();
  await screen.getByRole("button", { name: /lihat roadmap|view roadmap/i }).click();
  await expect(screen.getByRole("button", { name: /^bagikan$|^share$/i })).toBeVisible();
});

test("A supported elective replacement survives sharing and a reload", async ({
  app,
  browser,
  screen,
}) => {
  const search = new URLSearchParams({
    kurikulum: '"2026"',
    minat: "Analisis Data",
    iup: "tidak",
    magang: "tidak",
    hasil: "true",
  });
  await browser.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Clipboard unavailable")) },
    });
  });
  await app.open(`/roadmap?${search}`);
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
  await screen
    .getByRole("button", { name: /tutup detail mata kuliah|close course details/i })
    .click();
  await browser.reload();
  await screen.getByRole("button", { name: /^bagikan$|^share$/i }).press("Enter");
  const link = await screen.getByLabel(/tautan roadmap|roadmap link/i).inputValue();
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
  const search = new URLSearchParams({
    kurikulum: '"2026"',
    minat: "Analisis Data",
    iup: "tidak",
    magang: "tidak",
    hasil: "true",
  });
  await app.open(`/roadmap?${search}`);
  const notes = screen.getByRole("button", { name: /^(catatan roadmap|roadmap notes)$/i });
  await expect(notes).toBeVisible();
  await expect(
    screen.getByRole("button", { name: /buka detail temu balik|open details information/i }),
  ).toBeVisible();
  await notes.focus();
  await browser.keyboard.press("Tab");
  const focusedCourse = () =>
    browser.evaluate(() => {
      const button = document.activeElement;
      if (!button?.matches("[data-course-button]")) return null;
      const box = button.getBoundingClientRect();
      const inside =
        box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
      return { label: button.getAttribute("aria-label"), inside };
    });
  const first = await focusedCourse();
  expect(first?.label).toMatch(/^(buka detail|open details)/i);
  await browser.keyboard.press("Tab");
  const second = await focusedCourse();
  expect(second?.label).toMatch(/^(buka detail|open details)/i);
  expect(second?.label === first?.label).toBe(false);

  await screen
    .getByRole("button", {
      name: /^(?:buka detail|open details) (?:tugas akhir|skripsi|final project)$/i,
    })
    .focus();
  await expect.poll(async () => (await focusedCourse())?.inside).toBe(true);
});

test("A student partway through plans the rest from their current semester", async ({
  app,
  browser,
  screen,
}) => {
  const search = new URLSearchParams({
    kurikulum: '"2026"',
    minat: "Analisis Data",
    iup: "tidak",
    magang: "tidak",
    hasil: "true",
  });
  await app.open(`/roadmap?${search}`);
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
    .getByRole("button", { name: /buka detail kalkulus i$|open details calculus i$/i })
    .click();
  await expect(screen.getByText(/(rencana semester|planned semester) 5/i)).toBeVisible();
  await browser.reload();
  await planned();
});
