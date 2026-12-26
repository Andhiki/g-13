import { test } from "@e2e-dev/web";
import { expect } from "e2e";

const course = "Agama Hindu";
const paper = "Agama Hindu - UAS - 2020 - Reg A.pdf";
const fileId = "1bcr4x-t7ysNPH4GEUxvTjw1Y0rlQxppi";
const courseId = "1fFKbV60PkrCgd7PTCnxSwHusBnk_z_oD";

test("Search for a paper, preview it, and recover focus and location on close", async ({
  app,
  browser,
  screen,
}) => {
  await browser.route("https://drive.google.com/**", (route) =>
    route.fulfill({ status: 200, body: "Preview fixture" }),
  );
  await app.open("/exam");
  const search = screen.getByLabel(/cari mata kuliah|search courses/i);
  await search.fill("E2E missing exam");
  await expect(screen.getByText(/tidak ada mata kuliah|no courses match/i)).toBeVisible();
  await search.fill(course);
  const folder = screen.getByRole("link", { name: /agama hindu/i });
  await expect(folder).toBeVisible();
  await search.press("ArrowDown");
  await expect(folder).toBeFocused();
  await folder.press("Enter");
  await expect(screen.getByRole("heading", { name: "2020" })).toBeVisible();
  const entry = screen.getByRole("link", { name: /agama hindu - uas - 2020/i });
  await entry.click();
  const dialog = screen.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(paper, { exact: true }).first()).toBeVisible();
  const open = dialog.getByRole("link", { name: /buka di drive|open in drive/i });
  await expect(open).toHaveAttribute(
    "href",
    new RegExp(`^https://drive\\.google\\.com/.*${fileId}`),
  );
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(dialog.getByRole("link", { name: /unduh|download/i })).toHaveAttribute(
    "href",
    new RegExp(fileId),
  );
  const deepLink = await browser.url();
  await dialog.getByRole("button", { name: /tutup dialog|close dialog/i }).click();
  await expect(entry).toBeFocused();
  await screen
    .getByRole("navigation", { name: /lokasi folder|folder location/i })
    .getByRole("link", { name: course })
    .click();
  await expect(entry).toBeVisible();
  await app.open(deepLink);
  await expect(dialog.getByText(paper, { exact: true }).first()).toBeVisible();
});

test("A course lists every year at once, filters by exam, and keeps old year links working", async ({
  app,
  screen,
}) => {
  await app.open("/exam?course=1ytONm6E_hsyid1fcycPq3khpASeqKU33&year=2019");
  await expect(screen.getByRole("heading", { name: "2019" })).toBeVisible();
  await expect(screen.getByRole("heading", { name: "2018" })).toBeVisible();
  const midterm = screen.getByRole("link", { name: /^BASIS DATA - UTS - 2019 - IUP\.pdf/ });
  await expect(midterm).toBeVisible();
  const filter = screen.getByRole("radiogroup", { name: /jenis ujian|exam type/i });
  await filter.getByRole("radio", { name: /uas|final/i }).click();
  await expect(midterm).toBeHidden();
  await filter.getByRole("radio", { name: /semua|all/i }).click();
  await expect(midterm).toBeVisible();
});

test("The preview moves through the listed papers and closes back to the last one", async ({
  app,
  browser,
  screen,
}) => {
  await browser.route("https://drive.google.com/**", (route) =>
    route.fulfill({ status: 200, body: "Preview fixture" }),
  );
  await app.open("/exam?course=1ytONm6E_hsyid1fcycPq3khpASeqKU33");
  await screen.getByRole("link", { name: /^UTS - Basis Data - KOM A - 2024\.pdf/ }).click();
  const dialog = screen.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /sebelumnya|previous/i })).toBeDisabled();
  await dialog.getByRole("button", { name: /berikutnya|next/i }).click();
  const second = /^UTS - Basis data - KOM B - 2024\.pdf/;
  await expect(dialog.getByRole("heading", { name: second })).toBeVisible();
  await dialog.getByRole("button", { name: /tutup dialog|close dialog/i }).click();
  await expect(screen.getByRole("link", { name: second })).toBeFocused();
});

for (const invalid of [
  "course=E2E_MISSING&year=2020&file=missing",
  `course=${courseId}&year=missing&file=missing`,
  `course=${courseId}&year=2020&file=missing`,
]) {
  test(`Invalid exam location recovers: ${invalid.replace(courseId, "known-course")}`, async ({
    app,
    screen,
  }) => {
    await app.open(`/exam?${invalid}`);
    await expect(screen.getByRole("dialog")).toBeHidden();
    await expect(
      screen.getByRole("navigation", { name: /lokasi folder|folder location/i }),
    ).toBeVisible();
    await screen.getByRole("link", { name: /arsip ujian.*direktori|exam archive.*home/i }).click();
    await expect(
      screen
        .getByRole("group", { name: /isi folder|folder contents/i })
        .getByRole("link", { name: /agama hindu/i }),
    ).toBeVisible();
  });
}
