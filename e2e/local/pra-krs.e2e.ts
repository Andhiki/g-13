import { test } from "@e2e-dev/web";
import { expect } from "e2e";

const clearDraftButton = /^(hapus draf|clear draft)$/i;
const printButton = /^(cetak \/ simpan pdf|print \/ save pdf)$/i;
const academicYearLabel = /^(tahun akademik|academic year)$/i;
const semesterLabel = /^(label semester|semester label)$/i;
const searchCoursesLabel = /^(cari mata kuliah|search courses)$/i;

test("Pra-KRS validates print, distinguishes prerequisites, persists per edition, and clears only the active edition", async ({
  app,
  browser,
  screen,
}) => {
  await browser.addInitScript(() => {
    const win = window as Window & { __praKrsPrintCalls?: number };
    win.__praKrsPrintCalls = 0;
    window.print = () => {
      win.__praKrsPrintCalls = (win.__praKrsPrintCalls ?? 0) + 1;
    };
  });

  await app.open("/pra-krs");
  await expect(screen.getByRole("heading", { name: /^pra-krs$/i, level: 1 })).toBeVisible();

  // Print validation blocks empty drafts without calling window.print().
  await screen.getByRole("button", { name: printButton }).click();
  await expect(
    screen.getByText(/lengkapi detail wajib sebelum mencetak|complete the required details/i),
  ).toBeVisible();
  expect(
    await browser.evaluate(
      () => (window as Window & { __praKrsPrintCalls?: number }).__praKrsPrintCalls ?? 0,
    ),
  ).toBe(0);

  // Fill term details for 2026 edition.
  const year = screen.getByLabel(academicYearLabel);
  const semester = screen.getByLabel(semesterLabel);
  await year.fill("2026/2027");
  await semester.fill("Gasal");

  // Add Algoritma dan Struktur Data (PACS262203) which has a `before` prerequisite.
  const search = screen.getByRole("searchbox", { name: searchCoursesLabel });
  await search.fill("PACS262203");
  await screen
    .getByRole("button", { name: /^(tambah ke rencana|add to plan)$/i })
    .first()
    .click();

  // History/plan stay strictly out of the URL.
  expect(new URL(await browser.url()).search).toBe("");

  // Active prerequisite warning does not block printing.
  await expect(
    screen.getByText(/belum ada di riwayatmu|is not in your history/i).first(),
  ).toBeVisible();
  await screen.getByRole("button", { name: printButton }).click();
  expect(
    await browser.evaluate(
      () => (window as Window & { __praKrsPrintCalls?: number }).__praKrsPrintCalls ?? 0,
    ),
  ).toBe(1);

  // Reload restores the saved draft.
  await browser.reload();
  await expect(screen.getByLabel(academicYearLabel)).toHaveValue("2026/2027");
  await expect(screen.getByLabel(semesterLabel)).toHaveValue("Gasal");
  await expect(screen.getByText("PACS262203").first()).toBeVisible();

  // Switch to 2021 (rev. 2023), add an unknown-SKS certification course, and verify subtotal label.
  await screen.getByRole("combobox", { name: /^(edisi kurikulum|curriculum edition)$/i }).click();
  await screen.getByRole("option", { name: /2021/ }).click();
  await expect(screen.getByLabel(academicYearLabel)).toHaveValue("");

  await screen.getByLabel(academicYearLabel).fill("2026/2027");
  await screen.getByLabel(semesterLabel).fill("Genap");
  await screen
    .getByRole("searchbox", { name: searchCoursesLabel })
    .fill("Sertifikasi untuk Pemula");
  await screen
    .getByRole("button", { name: /^(tambah ke rencana|add to plan)$/i })
    .first()
    .click();
  await expect(
    screen.getByText(/subtotal sks yang diketahui|known sks subtotal/i).first(),
  ).toBeVisible();

  // Clear only the 2021 draft.
  await screen.getByRole("button", { name: clearDraftButton }).click();
  const dialog = screen.getByRole("dialog", { name: /hapus draf|clear this edition/i });
  await dialog.getByRole("button", { name: clearDraftButton }).click();
  await expect(dialog).toBeHidden();
  await expect(screen.getByLabel(academicYearLabel)).toHaveValue("");

  // Switching back to 2026 preserves its saved draft.
  await screen.getByRole("combobox", { name: /^(edisi kurikulum|curriculum edition)$/i }).click();
  await screen.getByRole("option", { name: /2026/ }).click();
  await expect(screen.getByLabel(academicYearLabel)).toHaveValue("2026/2027");
  await expect(screen.getByLabel(semesterLabel)).toHaveValue("Gasal");
  await expect(screen.getByText("PACS262203").first()).toBeVisible();
});
