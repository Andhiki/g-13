import { expect } from "e2e";
import { fixture } from "../fixtures/database.ts";
import { test } from "../fixtures/local-test.ts";

test("A teaching link edited on a course shows on its lecturer and can be removed there", async ({
  app,
  screen,
  signIn,
}) => {
  await signIn("maintainer");
  await app.open("/dashboard/courses");
  await screen.getByPlaceholder(/filter code or course name/i).fill("E2E101");
  await screen.getByRole("button", { name: /inspect.*E2E101/i }).click();
  const course = screen.getByRole("complementary", { name: "Selected course details" });
  const lecturers = course.getByRole("combobox", { name: "Lecturers" });
  await lecturers.fill(fixture.lecturer);
  await screen.getByRole("option", { name: fixture.lecturer, exact: true }).click();
  await expect(course.getByRole("button", { name: `Remove ${fixture.lecturer}` })).toBeVisible();

  await app.open("/dashboard/lecturers");
  await screen.getByPlaceholder(/filter lecturer name or slug/i).fill(fixture.lecturer);
  await screen.getByRole("button", { name: `Inspect ${fixture.lecturer}` }).click();
  const lecturer = screen.getByRole("complementary", { name: "Selected lecturer details" });
  const remove = lecturer.getByRole("button", { name: `Remove ${fixture.course}` });
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(remove).toBeHidden();

  await app.open("/dashboard/courses");
  await screen.getByPlaceholder(/filter code or course name/i).fill("E2E101");
  await screen.getByRole("button", { name: /inspect.*E2E101/i }).click();
  await expect(
    screen
      .getByRole("complementary", { name: "Selected course details" })
      .getByRole("button", { name: `Remove ${fixture.lecturer}` }),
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

  // Courses whose printed prerequisites resolved to no course of the edition.
  await screen.getByRole("button", { name: /^Text only/ }).click();
  await expect(screen.getByRole("button", { name: "Inspect Pemodelan & Simulasi" })).toBeVisible();
  await expect(
    screen.getByRole("button", { name: "Inspect Desain dan Analisis Algoritma" }),
  ).toBeHidden();

  // Each edition opens from its URL, as the course inspector links to it.
  await app.open("/dashboard/curriculum?edition=2021&course=MII21-1002");
  await expect(screen.getByRole("button", { name: "Kurikulum 2021 Revisi 2023" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    screen
      .getByRole("complementary", { name: "Selected curriculum course details" })
      .getByRole("heading", { name: "Logika Informatika" }),
  ).toBeVisible();
});
