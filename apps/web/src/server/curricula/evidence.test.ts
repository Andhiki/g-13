import { expect, test } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { curriculumCourses } from "@g13/db/schema/curricula";
import type { Syllabus } from "@g13/domain/curricula";
import { CurriculumId } from "@g13/domain/curricula";
import { eq } from "drizzle-orm";
import { uncoveredPrerequisiteText } from "@/courses/prerequisite-text";
import { seededEdition } from "@/test/curricula";
import { applyMigrations, createEmptyTestPlatform, migrationTags } from "@/test/database";

// The reviewed extraction of each official document, which the migrations must agree with.
// Dashboard corrections happen after the migrations, so they never reach these tests.
const evidence = <T>(path: string): Promise<T> =>
  Bun.file(new URL(`../../../../../docs/curriculum/${path}`, import.meta.url)).json();

type Source2021 = {
  credit_summary: { per_semester_totals: { semester: number; sksp: number }[] };
  required_schedule: {
    courses: { code_raw: string; code_complete: boolean; semester: number; sks: number }[];
  };
  elective_catalog: {
    courses: { code_raw: string; semester_labels: string[]; sks: number | null }[];
  };
};
type Row2026 = {
  course_code_raw: string;
  semester_guidance_raw: string;
  credits_total: number;
};
type Source2026 = {
  course_schedule: {
    required_program_rows: Row2026[];
    interest_area_rows: Row2026[];
    outside_program_activity_elective_rows: Row2026[];
    displayed_semester_totals: {
      semester_guidance_raw: string;
      credits_total_displayed: number;
    }[];
  };
};

const sortedUnique = (rows: string[]) => [...new Set(rows)].sort();
const placementRow = (code: string, semester: string, credits: number | null) =>
  `${code} | ${semester} | ${credits}`;

async function seededRows(id: string) {
  const { curriculum } = await seededEdition(id);
  return curriculum.all.flatMap((course) =>
    course.placements.map((placement) => ({ code: course.code, ...placement })),
  );
}

/** Credits per semester, for the semesters that have any. */
function semesterTotals(rows: { semester: number | null; credits: number | null }[]) {
  const totals = new Map<number, number>();
  for (const { semester, credits } of rows) {
    if (semester && credits) totals.set(semester, (totals.get(semester) ?? 0) + credits);
  }
  return Object.fromEntries(totals);
}

test("the 2021 edition places every course as tables 3.26 and 3.27 print it", async () => {
  const source = await evidence<Source2021>("2021/source.json");
  const rows = await seededRows("2021");
  // The app lists the six religion courses as one choice.
  const religion = /^UNU22-20(?:0[5-9]|10)$/;
  const printed = [
    ...source.required_schedule.courses
      .filter((row) => row.code_complete && !religion.test(row.code_raw))
      .map((row) => placementRow(row.code_raw, String(row.semester), row.sks)),
    ...source.elective_catalog.courses.flatMap((row) =>
      (row.semester_labels.length ? row.semester_labels : [""]).map((semester) =>
        placementRow(row.code_raw, semester, row.sks),
      ),
    ),
  ];
  const seeded = rows
    .filter((row) => row.code)
    .map((row) => placementRow(row.code, row.semesterLabel, row.credits));
  expect(sortedUnique(seeded)).toEqual(sortedUnique(printed));

  // Slots have no code, so their credits are checked against the printed elective total instead.
  const slots = rows.filter((row) => row.label === "Slot pilihan");
  expect(slots).toHaveLength(15);
  expect(semesterTotals(slots)).toEqual(
    semesterTotals(
      source.credit_summary.per_semester_totals.map(({ semester, sksp }) => ({
        semester,
        credits: sksp,
      })),
    ),
  );
});

test("the 2026 edition places every course as table 3.12 prints it", async () => {
  const { course_schedule: source } = await evidence<Source2026>("2026/source.json");
  const rows = await seededRows("2026");
  // A range such as "3-7" is a placement in each of its semesters.
  const semesters = (raw: string) => {
    const [first, last] = raw.split("-").map(Number);
    return first && last
      ? Array.from({ length: last - first + 1 }, (_, index) => String(first + index))
      : raw.split(",");
  };
  const printed = [
    ...source.required_program_rows,
    ...source.interest_area_rows,
    ...source.outside_program_activity_elective_rows,
  ].flatMap((row) =>
    semesters(row.semester_guidance_raw).map((semester) =>
      placementRow(row.course_code_raw, semester, row.credits_total),
    ),
  );
  const seeded = rows.map((row) => placementRow(row.code, row.semesterLabel, row.credits));
  expect(sortedUnique(seeded)).toEqual(sortedUnique(printed));

  expect(semesterTotals(rows.filter((row) => row.section === "core"))).toEqual(
    semesterTotals(
      source.displayed_semester_totals.map((row) => ({
        semester: Number(row.semester_guidance_raw),
        credits: row.credits_total_displayed,
      })),
    ),
  );
});

// What is left of the printed prerequisites once every named course is linked. A new entry means
// a course is named in a way nothing matches: link it, or add it here when it names no course.
test("every printed prerequisite that names a course is linked", async () => {
  const unlinked = async (id: string) => {
    const { curriculum, relations } = await seededEdition(id);
    return sortedUnique(
      curriculum.all.flatMap((course) =>
        uncoveredPrerequisiteText(
          course,
          curriculum.all,
          new Set(
            relations
              .filter((relation) => relation.target === course.id)
              .map((relation) => relation.source),
          ),
        ),
      ),
    );
  };
  expect(await unlinked("2021")).toEqual([
    "60 SKS",
    "70 SKS",
    "96 SKS",
    "Dapat diambil bersamaan dengan Mata kuliah Tugas Akhir skripsi",
    "atau mata kuliah pilihan MBKM",
    "atau mata kuliah pilihan MBKM Penelitian",
    "tanpa nilai E",
  ]);
  expect(await unlinked("2026")).toEqual([
    "Diambil sebelum pemberangkatan KKN",
    "Juara 1-3 di level Internasional",
    "Juara 1-3 di level Nasional",
    "Semua mata kuliah wajib dan wajib minat (dapat diambil bersamaan pada satu semester)",
    "mahasiswa yang akan mengambil gelar ganda dapat mengambil di semester ini",
    "sks >= 60",
  ]);
});

const syllabusTexts = (syllabus: Syllabus | null) =>
  (syllabus ? [syllabus, ...(syllabus.alternatives ?? [])] : []).flatMap((entry) => [
    entry.description,
    entry.syllabus,
    ...entry.references,
  ]);

/** A space after a line-break hyphen, an invisible character, a lone dash, or a lost ISBN. */
const isBroken = (text: string) => /\S- \S|\u2060|^-$|(?:ISBN(?:-1[03])?:?|97[89]-)$/.test(text);

test("the syllabi match the reviewed extraction and hold no line-break leftovers", async () => {
  const platform = await createEmptyTestPlatform();
  try {
    await applyMigrations(platform.env.DB, await migrationTags());
    const db = createDatabase(platform.env.DB);
    for (const id of ["2021", "2026"]) {
      // Keyed by course code without hyphens.
      const syllabi = await evidence<Record<string, Syllabus>>(`${id}/syllabi.json`);
      const rows = await db
        .select({ id: curriculumCourses.id, syllabus: curriculumCourses.syllabus })
        .from(curriculumCourses)
        .where(eq(curriculumCourses.curriculumId, CurriculumId.make(id)));
      for (const row of rows) {
        expect(row.syllabus).toEqual(syllabi[row.id.replaceAll("-", "")] ?? null);
      }
      const broken = rows.flatMap((row) => syllabusTexts(row.syllabus)).filter(isBroken);
      expect(broken).toEqual([]);
    }
  } finally {
    await platform.dispose();
  }
}, 60_000);
