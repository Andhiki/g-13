import { expect } from "e2e";
import { courseFilter, holdToConfirm, lecturerFilter } from "../fixtures/dashboard.ts";
import { fixture } from "../fixtures/database.ts";
import { test } from "../fixtures/local-test.ts";
import { courseCombobox, writeReviewButton } from "../fixtures/locators.ts";

test("A teaching link edited on a course shows on its lecturer and can be removed there", async ({
  app,
  screen,
  signIn,
}) => {
  // A lecturer without reviews, so the public page falls back to the courses they teach.
  const teacher = { id: fixture.emptyLecturerId, name: fixture.emptyLecturer };
  await signIn("maintainer");
  await app.open("/dashboard/courses");
  await screen.getByPlaceholder(courseFilter).fill("E2E101");
  await screen.getByRole("button", { name: /inspect.*E2E101/i }).click();
  const course = screen.getByRole("complementary", { name: "Selected course details" });
  const lecturers = course.getByRole("combobox", { name: "Lecturers" });
  await lecturers.fill(teacher.name);
  await screen.getByRole("option", { name: teacher.name, exact: true }).click();
  await expect(course.getByRole("button", { name: `Remove ${teacher.name}` })).toBeVisible();

  // The public profile lists the course, and the review form offers it first.
  const taughtSection = /^(courses taught|mata kuliah yang diampu)$/i;
  await app.open(`/lecturers/${teacher.id}`);
  await expect(
    screen.getByRole("region", { name: taughtSection }).getByText("E2E101"),
  ).toBeVisible();
  await screen.getByRole("button", { name: writeReviewButton }).first().click();
  await screen.getByRole("combobox", { name: courseCombobox }).click();
  const taughtGroup = screen.getByRole("group", {
    name: /^(taught by this lecturer|diampu dosen ini)$/i,
  });
  await expect(taughtGroup.getByRole("option", { name: /E2E101/ })).toBeVisible();

  await app.open("/dashboard/lecturers");
  await screen.getByPlaceholder(lecturerFilter).fill(teacher.name);
  await screen.getByRole("button", { name: `Inspect ${teacher.name}` }).click();
  const lecturer = screen.getByRole("complementary", { name: "Selected lecturer details" });
  const remove = lecturer.getByRole("button", { name: `Remove ${fixture.course}` });
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(remove).toBeHidden();
  await app.open(`/lecturers/${teacher.id}`);
  await expect(screen.getByRole("region", { name: taughtSection })).toBeHidden();

  await app.open("/dashboard/courses");
  await screen.getByPlaceholder(courseFilter).fill("E2E101");
  await screen.getByRole("button", { name: /inspect.*E2E101/i }).click();
  await expect(
    screen
      .getByRole("complementary", { name: "Selected course details" })
      .getByRole("button", { name: `Remove ${teacher.name}` }),
  ).toBeHidden();
});

test("Prerequisites are edited in the curriculum and a cycle is rejected", async ({
  app,
  screen,
  signIn,
}) => {
  await signIn("maintainer");
  await app.open("/dashboard/curriculum?edition=2026&course=PACS262302");
  const inspector = screen.getByRole("complementary", {
    name: "Selected curriculum course details",
  });
  await expect(
    inspector.getByRole("heading", { name: "Desain dan Analisis Algoritma" }),
  ).toBeVisible();
  await expect(
    inspector.getByRole("button", { name: "Remove Algoritma dan Struktur Data" }),
  ).toBeVisible();
  await expect(inspector.getByRole("button", { name: "Pemrograman Kompetitif" })).toBeVisible();

  const corequisites = inspector.getByRole("combobox", { name: "Corequisites" });
  await corequisites.fill("PACS262301");
  await screen.getByRole("option", { name: /PACS262301/ }).click();
  const removeBasisData = inspector.getByRole("button", { name: "Remove Basis Data" });
  await expect(removeBasisData).toBeVisible();
  await removeBasisData.click();
  await expect(removeBasisData).toBeHidden();

  // Competitive Programming already requires this course, so it cannot also come before it.
  const prerequisites = inspector.getByRole("combobox", { name: "Prerequisites" });
  await prerequisites.fill("PACS262414");
  await screen.getByRole("option", { name: /PACS262414/ }).click();
  await expect(
    screen.getByText(
      "Prerequisite cycle: Desain dan Analisis Algoritma → Pemrograman Kompetitif → Desain dan Analisis Algoritma.",
    ),
  ).toBeVisible();
  // The rejected chip rolls back; the course stays only under Required by.
  await expect(
    inspector.getByRole("button", { name: "Remove Pemrograman Kompetitif" }),
  ).toHaveCount(1);

  // A course that needs this one is added from here, and edited from its own details.
  const requiredBy = inspector.getByRole("combobox", { name: "Required by" });
  await requiredBy.fill("PACS262301");
  await screen.getByRole("option", { name: /PACS262301/ }).click();
  await inspector.getByRole("button", { name: "Basis Data", exact: true }).click();
  await expect(inspector.getByRole("heading", { name: "Basis Data" })).toBeVisible();
  const removeDesign = inspector.getByRole("button", {
    name: "Remove Desain dan Analisis Algoritma",
  });
  await removeDesign.click();
  await expect(removeDesign).toBeHidden();

  // Courses whose printed prerequisites name no course of the edition, such as a credit minimum.
  await screen.getByRole("button", { name: /^Text only/ }).click();
  await expect(screen.getByRole("button", { name: "Inspect Kajian Literatur" })).toBeVisible();
  await expect(
    screen.getByRole("button", { name: "Inspect Desain dan Analisis Algoritma" }),
  ).toBeHidden();

  // Each edition opens from its URL, as the course inspector links to it.
  await app.open("/dashboard/curriculum?edition=2021&course=MII21-1002");
  await expect(screen.getByRole("button", { name: "2021 (rev. 2023)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    screen
      .getByRole("complementary", { name: "Selected curriculum course details" })
      .getByRole("heading", { name: "Logika Informatika" }),
  ).toBeVisible();
});

test("A curriculum course is added, edited, placed and deleted", async ({
  app,
  screen,
  signIn,
}) => {
  await signIn("maintainer");
  await app.open("/dashboard/curriculum?edition=2026");

  await screen.getByRole("button", { name: "Add course" }).click();
  const form = screen.getByRole("dialog", { name: "Add course" });
  await form.getByLabel("ID").fill("E2E-CURR-1");
  await form.getByLabel("Indonesian").fill("Kursus Uji");
  await form.getByLabel("English").fill("Test Course");
  await form.getByLabel("Number").fill("4");
  await form.getByLabel("SKS").fill("2");
  await form.getByRole("button", { name: "Add course" }).click();

  const inspector = screen.getByRole("complementary", {
    name: "Selected curriculum course details",
  });
  await expect(inspector.getByRole("heading", { name: "Kursus Uji" })).toBeVisible();
  await expect(inspector.getByText("Sem 4 · 2 SKS")).toBeVisible();
  await expect(screen.getByRole("dialog", { name: "Add course" })).toBeHidden();

  await inspector.getByRole("button", { name: "Edit", exact: true }).press("Enter");
  await screen
    .getByRole("dialog", { name: "Edit course" })
    .getByLabel("Indonesian")
    .fill("Kursus Uji Dua");
  await screen.getByRole("button", { name: "Save changes" }).click();
  await expect(inspector.getByRole("heading", { name: "Kursus Uji Dua" })).toBeVisible();
  await expect(screen.getByRole("dialog", { name: "Edit course" })).toBeHidden();

  // A course keeps at least one placement. Dialog exit overlays eat pointer clicks, so the
  // next dialog opens by keyboard.
  await inspector.getByRole("button", { name: "Add placement" }).press("Enter");
  const placementForm = screen.getByRole("dialog", { name: "Add placement" });
  await placementForm.getByLabel("Number").fill("6");
  await placementForm.getByRole("button", { name: "Add placement" }).click();
  await expect(inspector.getByText("Sem 6")).toBeVisible();
  await expect(placementForm).toBeHidden();
  await inspector.getByRole("button", { name: "Remove placement" }).first().press("Enter");
  const confirmRemove = await holdToConfirm(
    screen,
    "Remove placement?",
    "Hold to Remove placement",
  );
  await expect(inspector.getByText("Sem 4 · 2 SKS")).toBeHidden();
  await expect(confirmRemove).toBeHidden();
  await expect(inspector.getByRole("button", { name: "Remove placement" })).toBeDisabled();

  await inspector.getByRole("button", { name: "Delete", exact: true }).press("Enter");
  await holdToConfirm(screen, "Delete course?", "Hold to Delete course");
  await expect(screen.getByRole("button", { name: "Inspect Kursus Uji Dua" })).toBeHidden();
});

test("Clearing a relation search keeps saved links, and a removed link can be undone", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  await signIn("maintainer");
  await app.open("/dashboard/curriculum?edition=2026&course=PACS262302");
  const inspector = screen.getByRole("complementary", {
    name: "Selected curriculum course details",
  });
  const link = inspector.getByRole("button", { name: "Remove Algoritma dan Struktur Data" });
  await expect(link).toBeVisible();

  // A held key repeats past the last typed letter.
  await inspector.getByRole("combobox", { name: "Prerequisites" }).fill("x");
  for (let press = 0; press < 4; press++) await browser.keyboard.down("Backspace");
  await browser.keyboard.up("Backspace");
  await expect(inspector.getByRole("combobox", { name: "Prerequisites" })).toHaveValue("");
  await expect(link).toBeVisible();

  await link.click();
  await expect(link).toBeHidden();
  await inspector.getByRole("button", { name: "Undo the last change to Prerequisites" }).click();
  await expect(link).toBeVisible();
  await browser.reload();
  await expect(link).toBeVisible();
});
