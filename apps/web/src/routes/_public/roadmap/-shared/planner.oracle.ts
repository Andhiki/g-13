/*
This oracle owns the roadmap planner's promise to a student: `buildRoadmap`
returns a complete plan whose warnings name exactly the rules it breaks, with
the electives the curriculum ranks first, each in the earliest semester it can
take, and the elective dialog offers every swap that breaks no prerequisite and
nothing else. It owns `planner.ts#buildRoadmap`,
`replacements.ts#offeredReplacements`, and `replacements.ts#replaceElective`.

```ts
buildRoadmap(input)            // → every required course once, all in semesters 1–8
buildRoadmap(input).conflicts  // → one warning per broken rule, none without one
buildRoadmap(credited 2026)    // → Magang beside Kerja Praktik, no prerequisite warning
buildRoadmap({ lulus: 7, … })  // → no elective in 8 while semester 7 has room for it
buildRoadmap({ ganti, … })     // → an offered swap adds no prerequisite warning
                               // → and puts the offered course in the plan
buildRoadmap({ semester: 5 })  // → passed courses before 5, every open one from 5 on
buildRoadmap({ selesai: … })   // → a course taken but not passed is repeated, and holds
                               //   back only the courses that need it passed
buildRoadmap({ pindah: … })    // → a course moved later sits there or later, and nothing
                               //   moves forward to fill its place
buildRoadmap(input) electives  // → ranked candidates in order until the minimum
offeredReplacements(…)         // → every elective that keeps the prerequisites
replaceElective(…)             // → forgets ignored swaps to the replaced course
buildRoadmap(2021 internship)  // → 20 recommended credits on its activity
```

Why does a seven-semester student with an exchange in semester 6 see four
electives in semester 8 while semester 7 holds 16 credits? Because the
schedule is built in passes: electives are placed around the thesis, and only
afterwards does the thesis move a semester later, past the KKN courses. A plan
is right only when judged as finished.

Three parts decide every law. The semester budget is 24 credits, minus the
semesters an off-campus activity reserves (a full-semester activity reserves
its semester through its end semester). The prerequisite links are the plan's
own `relations`: a "before" link needs the source in an earlier semester, a
"concurrent" link allows the same one. The offering pattern starts at a
course's official semester and steps by the curriculum's
`electiveSemesterStep` (2021 offers electives in odd or even semesters only).

Plan shape: for every valid input, `buildRoadmap` returns; the required
courses (minus `excludedCoreIds`), the chosen interest's courses, and a
credited internship course each appear once with that kind; no course appears
twice; every semester is 1–8; `totalCredits` and `requiredCredits` are the sums
of the curriculum's credits. Warnings: one per semester over 24 credits, per
reserved semester holding UGM courses (internship and Kerja Praktik do not
count), for courses after the target, for a total under the curriculum
minimum, per missing prerequisite, and per prerequisite out of order; none
other of these six. Magang: in 2026 the credited Magang course shares its
semester with Kerja Praktik and the pair raises no prerequisite warning
(curriculum PDF p. 219: "diambil bersamaan dengan mata kuliah kerja praktik").
Earliest semester: each elective and interest course sits in the first
semester of its offering pattern that, in the finished plan, is not reserved,
fits within 24 credits, and follows its prerequisites; with none, the last
semester of its pattern. Swaps: a replacement the dialog offers adds no
missing or out-of-order prerequisite to the plan, and the new plan contains the
offered course and not the replaced one, even when the offered course is one an
earlier swap gave up, or when an ignored swap in the link leads to the replaced
one. Electives: candidates are the
coded electives of an interest or elective table, ranked by the chosen
interest (its `preferredElectives` for a specialization, any placement in its
lab for a laboratory), then official semester (none counts as 5), then code;
they are taken in up to three passes until the plan reaches the credit minimum:
first those with an unblocked semester up to the target that fits within 24
credits and follows their prerequisites, then (when target < 8) those that fit
by semester 8, then remaining candidates with a semester by 8 after their
prerequisites. Offer: for a planned elective, the dialog
offers every elective option that is not planned and whose prerequisites stay
planned, and nothing when another planned course requires the elective.
Internship credits: in 2021 the internship's activity (the exposure when the
exposure is the internship) carries 20 recommended credits; every other
activity carries none.

Progress: a student may name their current semester and tick courses as passed
or not. Every open course then sits in that semester or later and every passed
one before it, each tick is honored, and passed courses raise no warnings. The
offering pattern of an open course starts at its first semester that has not
gone by; with none left it takes semester 8, and a course outside its usual
odd or even semesters gets one warning. Which required courses count as passed
without a tick, and where a required course left behind goes, is in
progress.test.ts.

Taken, not passed: a student can also say that they took a course without
passing it. The books let some prerequisites stand on that alone. In 2021 it is
every one (printed p. 258: a prerequisite "harus telah diikuti oleh mahasiswa
sampai dengan ujian akhir"); in 2026 it is the starred ones of the semester
tables (printed p. 170: "sudah pernah diambil sebelumnya (tidak harus lulus)"),
while the star on Magang's Kerja Praktik means one package instead. The plan
drops exactly those links of a course the student took, so the course itself
stays open and is repeated while the courses behind the dropped links keep
their place. Every other link of that course still waits for the repeat.

Moves: a student can move an open course later, by naming the first semester it
may take. The rest of the plan is then laid out again with one more rule: no
course sits earlier than it did before the move. Without that rule, moving a
course out of a full semester would pull an elective from a later one into the
gap, and the semester would never get lighter. The courses themselves stay the
same: a move changes when they are taken. Courses that need the moved one
follow it by the ordinary prerequisite rules. The thesis stages follow the
graduation target, and the internship follows its activity (with Kerja Praktik
beside it), so a move of one of those is ignored.

The histories are generated planning answers plus up to three swaps; each swap
names a course, and the driver maps it onto what the dialog offers at that
step, so every swap is one a student can click. The driver records every plan
and every offer as data. The model reads the curriculum data and the recorded plan, never the
planner's code, and owes each law's observation; the check compares per step.

Limits: the three notices that depend only on the answers (undecided exposure,
double degree, exchange with internship in semester 6) and the community
service notice are not checked. Electives with no official semester (some 2021
activity courses) are outside the earliest-semester law, because no source
gives their offering. Thesis timing is not checked: the 2026 PDF's
seven-semester table places proposal, seminar, and thesis in one semester.
*/
import fc from "fast-check";
import { Option, Schema } from "effect";
import { differs, pass, oracleProperty } from "@tanstack/oracles";
import type { Observation } from "@tanstack/oracles";
import { inject } from "vitest";
import { CurriculumEdition } from "@g13/domain/curricula";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { buildRoadmap } from "./planner";
import type { Roadmap } from "./planner";
import { planningInput } from "./planning-input";
import { validateRoadmapSearch } from "./search";
import type { RoadmapSearch } from "./search";
import { offeredReplacements, replaceElective } from "./replacements";
import { exposureValues } from "./exposure";
import type { Exposure } from "./exposure";

// The editions the migrations seed, loaded once per run by oracle-catalog.setup.ts.
const catalog = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(CurriculumEdition)))(
  inject("curriculumCatalog"),
);
type CurriculumId = string;
type Course = CurriculumCourse;
const editionOf = (id: CurriculumId) => {
  const edition = catalog.find((item) => item.curriculum.id === id);
  if (!edition) throw new Error(`The migrations seed no ${id} curriculum.`);
  return edition;
};
const getCurriculum = (id: CurriculumId) => editionOf(id).curriculum;
const getAcademicRules = (id: CurriculumId) => editionOf(id).rules;

const planningLimit = 24;
const lastSemester = 8;

// --- Histories -------------------------------------------------------------

type Swap = { from: string; to: string };
type Standing = boolean | "taken";
type Move = { id: string; to: number };
type Tick = { id: string; passed: Standing };
type History = {
  kurikulum: CurriculumId;
  minat: number;
  iup: boolean;
  paparan: Exposure;
  magang: boolean;
  durasi: number;
  lulus: 7 | 8;
  semesterPaparan: 6 | 7;
  ganti: Swap[];
  swaps: Swap[];
  semester: number;
  ticks: Tick[];
  moves: Move[];
};

const courseIds: string[] = [
  ...new Set((["2021", "2026"] as const).flatMap((id) => getCurriculum(id).all.map((c) => c.id))),
];
const [firstCourse = "", ...otherCourses] = courseIds;

const electiveIds: string[] = [
  ...new Set(
    (["2021", "2026"] as const).flatMap((id) => getCurriculum(id).electives.map((c) => c.id)),
  ),
];
const [firstElective = "", ...otherElectives] = electiveIds;

const swapArbitrary = fc.record({
  from: fc.constantFrom(firstElective, ...otherElectives),
  to: fc.constantFrom(firstElective, ...otherElectives),
});
const arbitrary = fc.record({
  kurikulum: fc.constantFrom<CurriculumId>("2021", "2026"),
  minat: fc.nat(20),
  iup: fc.boolean(),
  paparan: fc.constantFrom(...exposureValues),
  magang: fc.boolean(),
  durasi: fc.nat(10),
  lulus: fc.constantFrom<7 | 8>(7, 8),
  semesterPaparan: fc.constantFrom<6 | 7>(6, 7),
  ganti: fc.array(swapArbitrary, { maxLength: 2 }),
  swaps: fc.array(swapArbitrary, { maxLength: 3 }),
  semester: fc.integer({ min: 1, max: lastSemester }),
  ticks: fc.array(
    fc.record({
      id: fc.constantFrom(firstCourse, ...otherCourses),
      passed: fc.constantFrom<Standing>(true, false, "taken"),
    }),
    { maxLength: 12 },
  ),
  moves: fc.array(
    fc.record({
      id: fc.constantFrom(firstCourse, ...otherCourses),
      to: fc.integer({ min: 2, max: lastSemester }),
    }),
    { maxLength: 6 },
  ),
});

// The planning answers a history stands for. Interest and internship tier are
// indexes into the curriculum's own lists, so every history is a valid input.
type Plan = {
  search: Record<string, unknown>;
  ticks: Record<string, Standing>;
  moves: Record<string, number>;
  swaps: Swap[];
};

function interestNames(history: History): string[] {
  const names = getCurriculum(history.kurikulum)
    .groups.filter((group) => group.kind === "interest")
    .map((group) => group.name);
  const withoutInterest =
    history.iup &&
    history.paparan === "double" &&
    getAcademicRules(history.kurikulum).doubleDegreeWithoutInterest;
  return withoutInterest ? [...names, "tanpa-minat"] : names;
}

function resolve(history: History): Plan {
  const { internship } = getAcademicRules(history.kurikulum);
  const tiers = internship.kind === "credited" ? internship.options.map((x) => x.value) : [];
  const names = interestNames(history);
  const ticks = Object.fromEntries(history.ticks.map(({ id, passed }) => [id, passed]));
  const moves = Object.fromEntries(history.moves.map(({ id, to }) => [id, to]));
  return {
    // Ticks and moves count from a current semester on; semester 1 is the plan without one.
    ticks: history.semester > 1 ? ticks : {},
    moves: history.semester > 1 ? moves : {},
    search: {
      kurikulum: history.kurikulum,
      minat: names[history.minat % names.length],
      iup: history.iup ? "ya" : "tidak",
      paparan: history.iup ? history.paparan : undefined,
      magang: history.magang ? "ya" : "tidak",
      durasi: tiers.length ? tiers[history.durasi % tiers.length] : undefined,
      lulus: history.lulus,
      semesterPaparan: history.semesterPaparan,
      ganti: Object.fromEntries(history.ganti.map(({ from, to }) => [from, to])),
      semester: history.semester,
      selesai: ticks,
      pindah: moves,
    },
    swaps: history.swaps,
  };
}

const interestIndex = (kurikulum: CurriculumId, name: string) =>
  getCurriculum(kurikulum)
    .groups.filter((group) => group.kind === "interest")
    .findIndex((group) => group.name === name);

const base: History = {
  kurikulum: "2026",
  minat: 0,
  iup: false,
  paparan: "exchange",
  magang: false,
  durasi: 0,
  lulus: 8,
  semesterPaparan: 6,
  ganti: [],
  swaps: [],
  semester: 1,
  ticks: [],
  moves: [],
};

const constructed = [
  {
    name: "2026 credited internship",
    enters: ["credited internship", "order break"],
    build: (): History => ({ ...base, magang: true }),
  },
  {
    name: "seven semesters, exchange in semester 6",
    enters: ["seven semesters, off campus in 6", "past target"],
    build: (): History => ({ ...base, iup: true, lulus: 7 }),
  },
  {
    name: "link swap to the course that needs the swapped-out one",
    enters: ["missing prerequisite"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Rekayasa Perangkat Lunak dan Data"),
      lulus: 7,
      ganti: [{ from: "MII21-2204", to: "MII21-2206" }],
    }),
  },
  {
    name: "replacing a course another planned course needs",
    enters: ["nothing to offer"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Algoritma dan Komputasi"),
      lulus: 7,
      swaps: [{ from: "MII21-2204", to: "MII21-2206" }],
    }),
  },
  {
    name: "2026 double degree with a long internship",
    enters: ["double degree"],
    build: (): History => ({ ...base, iup: true, paparan: "double", magang: true, durasi: 2 }),
  },
  {
    name: "Desain Compiler swapped in after Teori Bahasa dan Otomata",
    enters: ["swap"],
    build: (): History => ({
      ...base,
      lulus: 7,
      swaps: [{ from: "PACS262401", to: "PACS262404" }],
    }),
  },
  {
    name: "Desain Compiler swapped in with Teori Bahasa dan Otomata in the last semester",
    enters: ["swap", "seven semesters, off campus in 6"],
    build: (): History => ({
      ...base,
      iup: true,
      lulus: 7,
      swaps: [{ from: "PACS262401", to: "PACS262404" }],
    }),
  },
  {
    name: "Komputasi Cerdas with an exchange and a credited internship",
    enters: ["credited internship", "prerequisite in a semester the elective could take"],
    build: (): History => ({
      ...base,
      minat: interestIndex("2026", "Komputasi Cerdas"),
      iup: true,
      magang: true,
      lulus: 7,
    }),
  },
  {
    name: "link swap to a course the interest requires",
    enters: ["link swap to an interest course"],
    build: (): History => ({ ...base, ganti: [{ from: "PACS262422", to: "PACS262419" }] }),
  },
  {
    name: "2021 double degree",
    enters: ["elective with no valid semester", "over 24", "reserved"],
    build: (): History => ({ ...base, kurikulum: "2021", iup: true, paparan: "double" }),
  },
  {
    name: "2021 internship",
    enters: ["2021 internship"],
    build: (): History => ({ ...base, kurikulum: "2021", magang: true }),
  },
  {
    name: "swap to a lighter elective",
    enters: ["swap", "short"],
    build: (): History => ({
      ...base,
      lulus: 7,
      swaps: [{ from: "PACS262422", to: "PACS262505" }],
    }),
  },
  {
    name: "swap to a course an earlier swap gave up",
    enters: ["swap", "swap to a course given up"],
    build: (): History => ({
      ...base,
      swaps: [
        { from: "PACS262508", to: "PACS262402" },
        { from: "PACS262422", to: "PACS262508" },
      ],
    }),
  },
  {
    // The shrunk history of ORACLE_SEED=1772867674. Setting the semester can leave such a swap behind.
    name: "replacing a course an ignored link swap leads to",
    enters: ["swap", "ignored swap to the replaced course"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Sistem Komputer dan Jaringan"),
      lulus: 7,
      ganti: [{ from: "MII21-3608", to: "MII21-2607" }],
      swaps: [{ from: "MII21-2607", to: "MII21-3208" }],
    }),
  },
  {
    name: "semester 5 with Kalkulus I left and an elective passed",
    enters: ["partway", "required course left behind", "elective passed"],
    build: (): History => ({
      ...base,
      semester: 5,
      ticks: [
        { id: "PAKF262103", passed: false },
        { id: "PACS262422", passed: true },
      ],
    }),
  },
  {
    // Desain Compiler needs Teori Bahasa dan Otomata first, and semester 8 leaves no room for both.
    name: "2026 semester 8 asking for Desain Compiler",
    enters: ["partway", "swap", "swap held back partway"],
    build: (): History => ({
      ...base,
      semester: 8,
      swaps: [{ from: "PACS262422", to: "PACS262404" }],
    }),
  },
  {
    name: "2021 semester 8 with Kalkulus 1 left",
    enters: ["partway", "required course left behind", "outside its usual semesters"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      semester: 8,
      ticks: [{ id: "MMM-1101", passed: false }],
    }),
  },
  {
    name: "2021 RPLD seven semesters with internship",
    enters: ["2021 internship"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Rekayasa Perangkat Lunak dan Data"),
      magang: true,
      lulus: 7,
    }),
  },
  {
    name: "2026 seven semesters with long internship",
    enters: ["credited internship"],
    build: (): History => ({ ...base, magang: true, durasi: 2, lulus: 7 }),
  },
  {
    name: "2021 semester 3 with Algoritma dan Struktur Data taken but not passed",
    enters: ["partway", "taken where taken is enough"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Sistem Cerdas"),
      semester: 3,
      ticks: [{ id: "MII21-1203", passed: "taken" }],
    }),
  },
  {
    name: "2026 semester 4 with Kecerdasan Artifisial taken but not passed",
    enters: ["partway", "taken where taken is enough", "taken where a pass is needed"],
    build: (): History => ({
      ...base,
      semester: 4,
      ticks: [{ id: "PACS262304", passed: "taken" }],
    }),
  },
  {
    name: "2026 semester 7 with Kerja Praktik taken but not passed",
    enters: ["credited internship", "partway", "taken where a pass is needed"],
    build: (): History => ({
      ...base,
      magang: true,
      semester: 7,
      ticks: [
        { id: "PACS262605", passed: "taken" },
        { id: "PACS262608", passed: false },
      ],
    }),
  },
  {
    name: "2021 semester 5 with a required course moved out of a full semester",
    enters: ["partway", "moved"],
    build: (): History => ({
      ...base,
      kurikulum: "2021",
      minat: interestIndex("2021", "Lab Rekayasa Perangkat Lunak dan Data"),
      semester: 5,
      moves: [{ id: "MII21-3002", to: 7 }],
    }),
  },
  {
    name: "2026 semester 4 with an elective moved and later swapped",
    enters: ["partway", "moved", "swap"],
    build: (): History => ({
      ...base,
      semester: 4,
      moves: [{ id: "PACS262422", to: 6 }],
      swaps: [{ from: "PACS262402", to: "PACS262505" }],
    }),
  },
  {
    name: "2026 semester 3 with a course others need moved a year",
    enters: ["partway", "moved", "moved with others behind it"],
    build: (): History => ({
      ...base,
      semester: 3,
      moves: [{ id: "PACS262304", to: 4 }],
    }),
  },
  {
    name: "2026 internship with the thesis and Kerja Praktik moved",
    enters: ["credited internship", "partway", "move ignored"],
    build: (): History => ({
      ...base,
      magang: true,
      semester: 5,
      moves: [
        { id: "PACS262605", to: 8 },
        { id: "PACS262702", to: 8 },
        { id: "PACS262611", to: 8 },
      ],
    }),
  },
];

const states = [
  "credited internship",
  "seven semesters, off campus in 6",
  "elective with no valid semester",
  "swap",
  "swap to a course given up",
  "ignored swap to the replaced course",
  "nothing to offer",
  "double degree",
  "prerequisite in a semester the elective could take",
  "link swap to an interest course",
  "over 24",
  "reserved",
  "past target",
  "short",
  "missing prerequisite",
  "order break",
  "2021 internship",
  "partway",
  "swap held back partway",
  "required course left behind",
  "elective passed",
  "outside its usual semesters",
  "taken where taken is enough",
  "taken where a pass is needed",
  "moved",
  "moved with others behind it",
  "move ignored",
];

// --- Driver ----------------------------------------------------------------

const kinds = ["required", "interest", "elective", "internship"] as const;
const Snapshot = Schema.Struct({
  courses: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      originalId: Schema.String,
      kind: Schema.Literals(kinds),
      semester: Schema.Finite,
      passed: Schema.Boolean,
    }),
  ),
  activities: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      semester: Schema.Finite,
      endSemester: Schema.Finite,
      fullSemester: Schema.Boolean,
      credits: Schema.Finite,
    }),
  ),
  relations: Schema.Array(
    Schema.Struct({
      source: Schema.String,
      target: Schema.String,
      timing: Schema.Literals(["before", "concurrent"]),
    }),
  ),
  requiredCredits: Schema.Finite,
  totalCredits: Schema.Finite,
  warnings: Schema.Array(Schema.String),
  /** Where the same answers put each course without the moves; null when nothing is moved. */
  unmoved: Schema.NullOr(Schema.Record(Schema.String, Schema.Finite)),
  swap: Schema.NullOr(Schema.Struct({ out: Schema.String, in: Schema.String })),
});
type Snapshot = typeof Snapshot.Type;
const decodeSnapshot = Schema.decodeUnknownOption(Snapshot);

// The seven warnings the laws speak about, keyed by their message ids.
const keys = {
  pastTarget: "{{v0}} courses remain after semester {{v1}}: {{v2}}.",
  short: "The total is {{v0}} credits short of the {{v1}}-credit minimum.",
  over: "Semester {{v0}} has {{v1}} credits, exceeding the {{v2}}-credit planning limit.",
  reserved:
    "Semester {{v0}} is reserved for off-campus activities but still contains {{v1}} UGM courses. Equivalencies are not confirmed.",
  missing: "Prerequisite {{v0}} for {{v1}} is missing from the plan.",
  order: "{{v0}}: check the prerequisite sequence for {{v1}} in semester {{v2}}.",
  usual:
    "{{v0}} is usually taken in semester {{v1}}. Check whether it is offered in semester {{v2}}.",
};
const ruleKeys = new Set<string>(Object.values(keys));
const warning = (key: string, ...values: (string | number | string[])[]) =>
  JSON.stringify([key, ...values]);
const warningKey = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.TupleWithRest(Schema.Tuple([Schema.String]), [Schema.Unknown])),
);

const courseValue = (value: unknown): string | number | string[] => {
  if (typeof value === "string" || typeof value === "number") return value;
  if (Array.isArray(value)) return value.map(courseValue).map(String).sort();
  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }
  return String(value);
};

function snapshot(roadmap: Roadmap, unmoved: Roadmap | null, swap: Snapshot["swap"]): Snapshot {
  return {
    unmoved: unmoved && Object.fromEntries(unmoved.courses.map((x) => [x.course.id, x.semester])),
    courses: roadmap.courses.map((x) => ({
      id: x.course.id,
      originalId: x.originalId,
      kind: x.kind,
      semester: x.semester,
      passed: x.passed ?? false,
    })),
    activities: roadmap.activities.map((x) => ({
      id: x.id,
      semester: x.semester,
      endSemester: x.endSemester,
      fullSemester: x.fullSemester,
      credits: x.recommendedCredits,
    })),
    relations: roadmap.relations.map(({ source, target, timing }) => ({ source, target, timing })),
    requiredCredits: roadmap.requiredCredits,
    totalCredits: roadmap.totalCredits,
    warnings: roadmap.conflicts
      .filter((conflict) => ruleKeys.has(conflict.key))
      .map((conflict) =>
        warning(
          conflict.key,
          ...["v0", "v1", "v2"].flatMap((v) =>
            v in conflict.values ? [courseValue(conflict.values[v])] : [],
          ),
        ),
      ),
    swap,
  };
}

const pick = <T>(items: readonly T[], id: string, match: (item: T) => boolean) =>
  items.find(match) ?? items[Math.max(0, electiveIds.indexOf(id)) % items.length];

// Builds the plan, then applies each swap as the dialog would: the course to
// replace is a planned elective, and the replacement is one the dialog offers.
function driver(plan: Plan, observe: (checkpoint: string, value: unknown) => void) {
  let search: RoadmapSearch = validateRoadmapSearch(plan.search);
  let swap: Snapshot["swap"] = null;
  try {
    for (let step = 0; ; step++) {
      const input = planningInput(search, catalog);
      if (!input) return observe("error", "planningInput rejected a valid search");
      const roadmap = buildRoadmap(input);
      const still = planningInput(validateRoadmapSearch({ ...search, pindah: {} }), catalog);
      const moved = Object.keys(plan.moves).length > 0;
      observe("plan", snapshot(roadmap, moved && still ? buildRoadmap(still) : null, swap));
      const next = plan.swaps[step];
      if (!next) return;
      const electives = roadmap.courses.filter((x) => x.kind === "elective" && !x.passed);
      const from = pick(electives, next.from, (x) => x.originalId === next.from);
      if (!from) return;
      const offered = offeredReplacements(input, roadmap, from);
      observe("offer", { replaced: from.course.id, offered: offered.map((x) => x.id) });
      const to = pick(offered, next.to, (x) => x.id === next.to);
      if (!to) return;
      swap = { out: from.course.id, in: to.id };
      search = validateRoadmapSearch({
        ...search,
        ganti: replaceElective(search.ganti, from, to.id),
      });
    }
  } catch (error) {
    observe("error", String(error));
  }
}

// --- Model -----------------------------------------------------------------
// Everything below reads the curriculum data and the recorded plans only.

// Laws 2–5 judge well-formed plans; law 1 rejects a plan that is not.
const plans = (trace: readonly Observation[]) =>
  trace.flatMap((o) => (o.checkpoint === "plan" ? [decodeSnapshot(o.value)] : []));
const snapshots = (trace: readonly Observation[]) => plans(trace).flatMap(Option.toArray);
const errors = (trace: readonly Observation[]) => [
  ...trace.flatMap((o) => (o.checkpoint === "error" ? [String(o.value)] : [])),
  ...plans(trace).flatMap((p, step) =>
    Option.isNone(p) ? [`malformed plan at step ${step}`] : [],
  ),
];

const Offer = Schema.Struct({ replaced: Schema.String, offered: Schema.Array(Schema.String) });
const decodeOffer = Schema.decodeUnknownOption(Offer);
const offers = (trace: readonly Observation[]) =>
  trace.flatMap((o) => (o.checkpoint === "offer" ? [decodeOffer(o.value)] : []));

type Facts = {
  kurikulum: CurriculumId;
  minat: string;
  lulus: number;
  internship: boolean;
  exposure: Exposure | undefined;
  internshipCourse: string | null;
  semester: number;
  ticks: Record<string, Standing>;
  moves: Record<string, number>;
};
function facts(plan: Plan): Facts {
  const search = validateRoadmapSearch(plan.search);
  const kurikulum = search.kurikulum ?? "2026";
  const { internship } = getAcademicRules(kurikulum);
  const tier =
    search.magang === "ya" && internship.kind === "credited"
      ? internship.options.find((x) => x.value === search.durasi)
      : undefined;
  return {
    kurikulum,
    minat: search.minat ?? "",
    lulus: search.lulus,
    internship: search.magang === "ya",
    exposure: search.iup === "ya" ? search.paparan : undefined,
    internshipCourse: tier?.courseId ?? null,
    semester: search.semester ?? 1,
    ticks: plan.ticks,
    moves: plan.moves,
  };
}

// A course's credits are those on its first placement that lists any.
const creditTables = new Map<string, Map<string, number>>(
  catalog.map(({ curriculum }) => [
    curriculum.id,
    new Map<string, number>(
      curriculum.all.map((c) => [c.id, c.placements.find((p) => p.credits !== null)?.credits ?? 0]),
    ),
  ]),
);
const creditsOf = (kurikulum: CurriculumId, id: string) =>
  creditTables.get(kurikulum)?.get(id) ?? 0;

const reservedSemesters = (s: Snapshot) =>
  new Set(
    s.activities
      .filter((a) => a.fullSemester)
      .flatMap((a) =>
        Array.from({ length: a.endSemester - a.semester + 1 }, (_, i) => a.semester + i),
      ),
  );

const semesterLoad = (k: CurriculumId, s: Snapshot, term: number, skip?: string) =>
  s.activities.filter((a) => a.semester === term).reduce((sum, a) => sum + a.credits, 0) +
  s.courses
    .filter((c) => c.semester === term && c.id !== skip)
    .reduce((sum, c) => sum + creditsOf(k, c.id), 0);

type BrokenLink = { source: string; target: string; kind: "missing" | "order"; semester: number };
function brokenLinks(s: Snapshot): BrokenLink[] {
  const at = new Map<string, number>();
  const passed = new Set(s.courses.flatMap((c) => (c.passed ? [c.id] : [])));
  for (const c of s.courses) if (!at.has(c.id)) at.set(c.id, c.semester);
  return s.relations.flatMap(({ source, target, timing }): BrokenLink[] => {
    const to = at.get(target);
    const from = at.get(source);
    if (to === undefined || passed.has(target)) return [];
    if (from === undefined) return [{ source, target, kind: "missing", semester: 0 }];
    const inOrder = timing === "concurrent" ? from <= to : from < to;
    return inOrder ? [] : [{ source, target, kind: "order", semester: from }];
  });
}

// Law 1. What the curriculum says the plan must contain.
function owedShape(f: Facts, s: Snapshot) {
  const curriculum = getCurriculum(f.kurikulum);
  const excluded = new Set(getAcademicRules(f.kurikulum).excludedCoreIds);
  const interest = (c: Course) =>
    c.placements.some((p) => p.section === "interest" && p.group === f.minat);
  return {
    fixed: [
      ...curriculum.core.filter((c) => !excluded.has(c.id)).map((c) => `required:${c.id}`),
      ...curriculum.electives.filter(interest).map((c) => `interest:${c.id}`),
      ...(f.internshipCourse ? [`internship:${f.internshipCourse}`] : []),
    ].sort(),
    duplicates: [],
    outside: [],
    ignoredTicks: [],
    totalCredits:
      s.courses.reduce((sum, c) => sum + creditsOf(f.kurikulum, c.id), 0) +
      s.activities.reduce((sum, a) => sum + a.credits, 0),
    requiredCredits: s.courses
      .filter((c) => c.kind === "required")
      .reduce((sum, c) => sum + creditsOf(f.kurikulum, c.id), 0),
  };
}
function seenShape(f: Facts, s: Snapshot) {
  const ids = s.courses.map((c) => c.id);
  return {
    fixed: s.courses
      .filter((c) => c.kind !== "elective")
      .map((c) => `${c.kind}:${c.id}`)
      .sort(),
    duplicates: ids.filter((id, i) => ids.indexOf(id) !== i),
    outside: s.courses
      .filter((c) =>
        c.passed
          ? c.semester < 1 || c.semester >= f.semester
          : c.semester < f.semester || c.semester > lastSemester,
      )
      .map((c) => c.id),
    ignoredTicks: Object.entries(f.ticks)
      .filter(([id, passed]) => {
        const course = s.courses.find((c) => c.id === id);
        return course
          ? course.passed !== (passed === true)
          : passed === true && getCurriculum(f.kurikulum).electives.some((c) => c.id === id);
      })
      .map(([id]) => id),
    totalCredits: s.totalCredits,
    requiredCredits: s.requiredCredits,
  };
}

// Law 2. One warning per broken rule.
function owedWarnings(f: Facts, s: Snapshot): string[] {
  const rules = getAcademicRules(f.kurikulum).scheduling;
  const reserved = reservedSemesters(s);
  const out: string[] = [];
  const after = s.courses.filter((c) => c.semester > f.lulus).map((c) => c.id);
  if (after.length) out.push(warning(keys.pastTarget, after.length, f.lulus, after.sort()));
  const minimum = getCurriculum(f.kurikulum).totalCredits;
  const total =
    s.courses.reduce((sum, c) => sum + creditsOf(f.kurikulum, c.id), 0) +
    s.activities.reduce((sum, a) => sum + a.credits, 0);
  if (total < minimum) out.push(warning(keys.short, minimum - total, minimum));
  const terms = new Set([...s.courses, ...s.activities].map((x) => x.semester));
  for (const term of terms) {
    if (term < f.semester) continue;
    const load = semesterLoad(f.kurikulum, s, term);
    if (load > planningLimit) out.push(warning(keys.over, term, load, planningLimit));
    const ugm = s.courses.filter(
      (c) => c.semester === term && c.kind !== "internship" && c.id !== rules.practicalWorkId,
    ).length;
    if (reserved.has(term) && ugm) out.push(warning(keys.reserved, term, ugm));
  }
  for (const link of brokenLinks(s)) {
    out.push(
      link.kind === "missing"
        ? warning(keys.missing, link.source, link.target)
        : warning(keys.order, link.target, link.source, link.semester),
    );
  }
  for (const c of f.semester > 1 ? s.courses.filter((x) => !x.passed) : []) {
    const listed = listedSemesters(f.kurikulum, c.id);
    const step = yearStep(f.kurikulum, c.id, c.kind);
    if (listed.length && listed.every((t) => (c.semester - t) % step !== 0)) {
      out.push(warning(keys.usual, c.id, Math.min(...listed), c.semester));
    }
  }
  return [...new Set(out)].sort();
}

// Every semester the curriculum lists a course in.
const listedSemesters = (k: CurriculumId, id: string): number[] =>
  (getCurriculum(k).all.find((c) => c.id === id)?.placements ?? []).flatMap((p) =>
    p.semester === null ? [] : [p.semester],
  );

// Required courses come back a year later. Thesis stages, community service, Practical Work and
// the internship have no fixed semester; electives follow the curriculum's own step.
function yearStep(k: CurriculumId, id: string, kind: string): number {
  const rules = getAcademicRules(k).scheduling;
  if (kind === "internship") return 1;
  if (kind !== "required") return rules.electiveSemesterStep;
  const anySemester = [
    ...rules.graduationIds,
    ...rules.overflowCourseIds,
    ...(rules.communityService
      ? [rules.communityService.courseId, ...rules.communityService.companionIds]
      : []),
    rules.proposalId,
    rules.practicalWorkId,
  ];
  return anySemester.includes(id) ? 1 : 2;
}

// Law 3. Magang beside Kerja Praktik, without a prerequisite warning.
function internshipPair(f: Facts, s: Snapshot) {
  const practicalWork = getAcademicRules(f.kurikulum).scheduling.practicalWorkId;
  return [
    s.courses.find((c) => c.kind === "internship"),
    s.courses.find((c) => c.id === practicalWork),
  ];
}
function seenInternship(f: Facts, s: Snapshot) {
  const [magang, kp] = internshipPair(f, s);
  return {
    sameSemester: magang?.semester === kp?.semester,
    warned: brokenLinks(s).some((l) => l.target === magang?.id && l.source === kp?.id),
  };
}

// Law 11. Open courses before the semester they were moved to, or before where they already sat.
const seenTooEarly = (f: Facts, s: Snapshot): string[] =>
  s.courses
    .filter((c) => !c.passed && s.unmoved && c.semester < openFrom(f, s, c))
    .map((c) => `${c.id}@${c.semester}`);

// Law 10. The edition's links, less those of a course the student took without passing whose
// printed rule accepts that. The 2026 star is read from the printed text of the semester tables;
// the activity table prints it for "one package".
const plain = (value: string) => value.replaceAll(/\s*\(\d+\)/g, "").replaceAll(/\s+/g, " ");
function takenIsEnough(k: CurriculumId, source: string, target: string): boolean {
  if (k === "2021") return true;
  const { all } = getCurriculum(k);
  const title = all.find((c) => c.id === source)?.title;
  return (all.find((c) => c.id === target)?.placements ?? []).some(
    (p) => p.groupKind !== "activity" && plain(p.prerequisiteRaw).includes(`${title}*`),
  );
}
const relationKey = (r: { source: string; target: string; timing: string }) =>
  `${r.source}>${r.target}:${r.timing}`;
function takenLinks(f: Facts) {
  return editionOf(f.kurikulum).relations.filter((r) => f.ticks[r.source] === "taken");
}
function owedLinks(f: Facts): string[] {
  const met = new Set(
    takenLinks(f)
      .filter((r) => takenIsEnough(f.kurikulum, r.source, r.target))
      .map(relationKey),
  );
  return editionOf(f.kurikulum)
    .relations.map(relationKey)
    .filter((key) => !met.has(key))
    .sort();
}

// Laws 4 and 11. The thesis stages follow the target, and the internship its activity.
function movedTo(f: Facts, c: { id: string; kind: string }): number {
  const rules = getAcademicRules(f.kurikulum).scheduling;
  const follows =
    c.kind === "internship" ||
    rules.graduationIds.includes(c.id) ||
    (rules.proposalAfterRequirements && c.id === rules.proposalId) ||
    (f.internship && c.id === rules.practicalWorkId);
  return follows ? 1 : (f.moves[c.id] ?? 1);
}
/** The first semester an open course may take: now, where it is moved, and where it already was. */
const openFrom = (f: Facts, s: Snapshot, c: { id: string; kind: string }) =>
  Math.max(f.semester, movedTo(f, c), s.unmoved?.[c.id] ?? 1);

// Law 4. The earliest semester of the offering pattern that is valid in the
// finished plan, or the pattern's last semester.
function owedPlacement(f: Facts, s: Snapshot) {
  const step = getAcademicRules(f.kurikulum).scheduling.electiveSemesterStep;
  const reserved = reservedSemesters(s);
  const byId = new Map<string, Course>(getCurriculum(f.kurikulum).all.map((c) => [c.id, c]));
  const at = new Map(s.courses.map((c) => [c.id, c.semester]));
  return s.courses
    .filter((c) => !c.passed && (c.kind === "elective" || c.kind === "interest"))
    .flatMap((c) => {
      const official = (byId.get(c.id)?.placements ?? []).flatMap((p) =>
        p.semester === null ? [] : [p.semester],
      );
      if (!official.length) return [];
      const pattern: number[] = [];
      for (let t = Math.min(...official); t <= lastSemester; t += step) {
        if (t >= openFrom(f, s, c)) pattern.push(t);
      }
      const valid = (t: number) =>
        !reserved.has(t) &&
        semesterLoad(f.kurikulum, s, t, c.id) + creditsOf(f.kurikulum, c.id) <= planningLimit &&
        s.relations
          .filter((r) => r.target === c.id)
          .every((r) => {
            const source = at.get(r.source);
            if (source === undefined) return true;
            return r.timing === "concurrent" ? source <= t : source < t;
          });
      const semester = pattern.find(valid) ?? pattern.at(-1) ?? lastSemester;
      return [{ id: c.id, semester, room: pattern.some(valid) }];
    });
}

// Law 5. Prerequisite breaks a swap adds.
const linkKey = (l: BrokenLink) => `${l.kind}:${l.source}>${l.target}`;
function addedBreaks(before: Snapshot, after: Snapshot) {
  const old = new Set(brokenLinks(before).map(linkKey));
  return brokenLinks(after)
    .map(linkKey)
    .filter((k) => !old.has(k));
}

// Law 9. Where the latest swap's two courses ended up.
function seenSwap({ courses, swap }: Snapshot) {
  const planned = (id: string) => courses.some((c) => c.id === id);
  return swap && { offered: planned(swap.in), replaced: planned(swap.out) };
}

// Laws 6 and 7. The elective options: coded courses of an interest or elective table.
const electiveOptionsOf = (k: CurriculumId) =>
  getCurriculum(k).electives.filter(
    (c) =>
      c.code && c.placements.some((p) => p.groupKind === "interest" || p.groupKind === "elective"),
  );

const first = (c: Course) => Math.min(...c.placements.map((p) => p.semester ?? 5));

// Law 6. Ranked candidates, taken in up to three passes (fit within target,
// fit by semester 8, then remaining with a semester after prerequisites), until the minimum.
function owedElectives(f: Facts, s: Snapshot): string[] {
  const rules = getAcademicRules(f.kurikulum);
  const passed = s.courses.filter((c) => c.kind === "elective" && c.passed).map((c) => c.id);
  const fixed = [...owedShape(f, s).fixed.map((x) => x.slice(x.indexOf(":") + 1)), ...passed];
  const preferred = new Set(rules.preferredElectives[f.minat] ?? []);
  const rank = (c: Course) =>
    rules.interestMode === "specialization"
      ? Number(!preferred.has(c.id))
      : Number(!c.placements.some((p) => p.group === f.minat));
  const ranked = electiveOptionsOf(f.kurikulum).sort(
    (a, b) => rank(a) - rank(b) || first(a) - first(b) || a.id.localeCompare(b.id),
  );
  const planned = new Set(fixed);
  const taken: string[] = [...passed];
  const step = rules.scheduling.electiveSemesterStep;
  const reserved = reservedSemesters(s);
  // Moves change when the courses are taken, never which ones, so this counts from before them.
  const fixedCourses = s.courses
    .filter((c) => c.kind !== "elective" || c.passed)
    .map((c) => ({ ...c, semester: s.unmoved?.[c.id] ?? c.semester }));
  const at = new Map(fixedCourses.map((c) => [c.id, c.semester]));
  const loads = new Map<number, number>();
  for (let term = 1; term <= lastSemester; term++) {
    loads.set(
      term,
      s.activities.filter((a) => a.semester === term).reduce((sum, a) => sum + a.credits, 0) +
        fixedCourses
          .filter((c) => c.semester === term)
          .reduce((sum, c) => sum + creditsOf(f.kurikulum, c.id), 0),
    );
  }
  const earliestTerm = (c: Course, maxTerm: number, requireFit: boolean): number | null => {
    const cr = creditsOf(f.kurikulum, c.id);
    const needs = s.relations.filter((r) => r.target === c.id);
    for (let t = first(c); t <= maxTerm; t += step) {
      if (t < f.semester) continue;
      if (requireFit && (reserved.has(t) || (loads.get(t) ?? 0) + cr > planningLimit)) continue;
      const after = needs.every((r) => {
        const source = at.get(r.source) ?? 0;
        return r.timing === "concurrent" ? source <= t : source < t;
      });
      if (after) return t;
    }
    return null;
  };
  let total =
    fixed.reduce((sum, id) => sum + creditsOf(f.kurikulum, id), 0) +
    s.activities.reduce((sum, a) => sum + a.credits, 0);
  const passes: { maxTerm: number; requireFit: boolean }[] = [
    { maxTerm: f.lulus, requireFit: true },
    ...(f.lulus < lastSemester ? [{ maxTerm: lastSemester, requireFit: true }] : []),
    { maxTerm: lastSemester, requireFit: false },
  ];
  for (const { maxTerm, requireFit } of passes) {
    if (total >= getCurriculum(f.kurikulum).totalCredits) break;
    for (const c of ranked) {
      if (total >= getCurriculum(f.kurikulum).totalCredits) break;
      if (planned.has(c.id)) continue;
      if (s.relations.some((r) => r.target === c.id && !planned.has(r.source))) continue;
      const term = earliestTerm(c, maxTerm, requireFit);
      if (term === null) continue;
      planned.add(c.id);
      taken.push(c.id);
      at.set(c.id, term);
      loads.set(term, (loads.get(term) ?? 0) + creditsOf(f.kurikulum, c.id));
      total += creditsOf(f.kurikulum, c.id);
    }
  }
  return taken.sort();
}

// Law 7. Every elective option that keeps the plan's prerequisites.
function owedOffer(f: Facts, s: Snapshot, replaced: string): string[] {
  const kept = new Set(s.courses.map((c) => c.id).filter((id) => id !== replaced));
  if (s.relations.some((r) => r.source === replaced && kept.has(r.target))) return [];
  return electiveOptionsOf(f.kurikulum)
    .map((c) => c.id)
    .filter(
      (id) =>
        id !== replaced &&
        !kept.has(id) &&
        s.relations.every((r) => r.target !== id || kept.has(r.source)),
    )
    .sort();
}

// Partway through, the dialog may hold back a swap that law 5 forbids, so only extra courses show.
function seenOffer(f: Facts, offered: readonly string[], owed: string[]): string[] {
  if (f.semester === 1) return [...offered].sort();
  return [...new Set([...owed, ...offered])].sort();
}

// Law 8. 20 recommended credits on the 2021 internship's activity, none elsewhere.
function owedActivityCredits(f: Facts, s: Snapshot) {
  const carrier =
    f.kurikulum === "2021" && f.internship
      ? f.exposure === "internship"
        ? "exposure"
        : "internship"
      : null;
  return s.activities.map((a) => ({ id: a.id, credits: a.id === carrier ? 20 : 0 }));
}

// --- Reach -----------------------------------------------------------------

function reached(plan: Plan, trace: readonly Observation[]): string[] {
  const f = facts(plan);
  const seen = snapshots(trace);
  const out = new Set<string>();
  if (f.kurikulum === "2026" && f.internshipCourse) out.add("credited internship");
  const search = validateRoadmapSearch(plan.search);
  if (
    f.lulus === 7 &&
    search.semesterPaparan === 6 &&
    (search.paparan === "exchange" || search.paparan === "internship")
  ) {
    out.add("seven semesters, off campus in 6");
  }
  if (search.iup === "ya" && search.paparan === "double") out.add("double degree");
  const courses = new Map<string, Course>(getCurriculum(f.kurikulum).all.map((c) => [c.id, c]));
  const requiredByInterest = (id: string) =>
    courses.get(id)?.placements.some((p) => p.section === "interest" && p.group === f.minat);
  if (Object.values(search.ganti ?? {}).some(requiredByInterest)) {
    out.add("link swap to an interest course");
  }
  if (offers(trace).some((o) => Option.isSome(o) && !o.value.offered.length)) {
    out.add("nothing to offer");
  }
  if (f.kurikulum === "2021" && f.internship) out.add("2021 internship");
  if (f.semester > 1) out.add("partway");
  for (const s of seen) {
    for (const c of s.courses.filter((x) => !x.passed && (f.moves[x.id] ?? 1) > 1)) {
      const before = s.unmoved?.[c.id];
      if (movedTo(f, c) === 1) out.add("move ignored");
      else if (before !== undefined && movedTo(f, c) > before) {
        out.add("moved");
        const follows = (id: string) => {
          const from = s.unmoved?.[id];
          const to = s.courses.find((x) => x.id === id)?.semester;
          return from !== undefined && to !== undefined && to > from;
        };
        if (s.relations.some((r) => r.source === c.id && !f.moves[r.target] && follows(r.target))) {
          out.add("moved with others behind it");
        }
      }
    }
  }
  if (
    f.semester > 1 &&
    offers(trace).some((o, i) => {
      const plan = seen[i];
      if (!plan || Option.isNone(o)) return false;
      const { replaced, offered } = o.value;
      return owedOffer(f, plan, replaced).some((id) => !offered.includes(id));
    })
  ) {
    out.add("swap held back partway");
  }
  for (const r of takenLinks(f)) {
    out.add(
      takenIsEnough(f.kurikulum, r.source, r.target)
        ? "taken where taken is enough"
        : "taken where a pass is needed",
    );
  }
  for (const s of seen) {
    if (s.courses.some((c) => c.kind === "elective" && c.passed)) out.add("elective passed");
    const behind = (c: Snapshot["courses"][number]) =>
      c.kind === "required" &&
      !c.passed &&
      Math.max(...listedSemesters(f.kurikulum, c.id)) < f.semester;
    if (s.courses.some(behind)) out.add("required course left behind");
    if (owedPlacement(f, s).some((p) => !p.room)) out.add("elective with no valid semester");
    if (s.swap) out.add("swap");
    const givenUp = seen.slice(0, seen.indexOf(s)).map((earlier) => earlier.swap?.out);
    if (s.swap && givenUp.includes(s.swap.in)) out.add("swap to a course given up");
    const previous = seen[seen.indexOf(s) - 1];
    const ignored = previous?.courses.some(
      (c) => c.id !== s.swap?.out && search.ganti?.[c.originalId] === s.swap?.out,
    );
    if (s.swap && ignored) out.add("ignored swap to the replaced course");
    const step = getAcademicRules(f.kurikulum).scheduling.electiveSemesterStep;
    const at = new Map(s.courses.map((c) => [c.id, c.semester]));
    for (const c of s.courses.filter((x) => x.kind === "elective" || x.kind === "interest")) {
      const first = Math.min(
        ...(courses.get(c.id)?.placements ?? []).flatMap((p) =>
          p.semester === null ? [] : [p.semester],
        ),
      );
      const tied = s.relations.some((r) => {
        const source = at.get(r.source);
        return (
          r.target === c.id &&
          r.timing === "before" &&
          source !== undefined &&
          source >= first &&
          source < c.semester &&
          (source - first) % step === 0
        );
      });
      if (tied) out.add("prerequisite in a semester the elective could take");
    }
    for (const w of owedWarnings(f, s)) {
      const [key] = warningKey(w);
      if (key === keys.over) out.add("over 24");
      if (key === keys.reserved) out.add("reserved");
      if (key === keys.pastTarget) out.add("past target");
      if (key === keys.short) out.add("short");
      if (key === keys.missing) out.add("missing prerequisite");
      if (key === keys.order) out.add("order break");
      if (key === keys.usual) out.add("outside its usual semesters");
    }
  }
  return [...out];
}

// --- Properties ------------------------------------------------------------

const histories = {
  arbitrary,
  states,
  runs: 100,
  fixedSeeds: [1],
  bases: 1,
  constructed,
};
const shared = { histories, resolve, driver, reached, timeout: 300_000 };
const decision = "Decision by sultandevin (GitHub sultandevin), 2026-12-07";

const replace = (trace: readonly Observation[], step: number, edit: (s: Snapshot) => Snapshot) => {
  let index = -1;
  return trace.map((o) => {
    if (o.checkpoint !== "plan") return o;
    index++;
    const decoded = decodeSnapshot(o.value);
    return index === step && Option.isSome(decoded) ? { ...o, value: edit(decoded.value) } : o;
  });
};

oracleProperty({
  ...shared,
  id: "roadmap-plan-shape",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, buildRoadmap returns a plan with every required course (minus excludedCoreIds), every course of the chosen interest, and a credited internship course exactly once with that kind, no course twice, every open course from the current semester to 8, every passed course before the current semester, every tick honored, and totalCredits and requiredCredits equal to the curriculum's credit sums.",
    authority:
      "planner.test.ts: 'every required course once', 'stay within eight semesters'; the curriculum data's credits.",
    limits:
      "Which electives are chosen is not checked; the warnings are law 2. Which courses count as passed without a tick is in progress.test.ts.",
  },
  model: (plan, trace) => snapshots(trace).map((s) => owedShape(facts(plan), s)),
  check: (plan, trace, owed) => {
    const seen = snapshots(trace);
    const errs = errors(trace);
    if (errs.length) return differs("plan", "plan shape", errs, []) ?? pass;
    return (
      differs(
        "plan",
        "plan shape",
        seen.map((s) => seenShape(facts(plan), s)),
        owed,
      ) ?? pass
    );
  },
  calibrations: [
    {
      name: "a course listed twice",
      law: "plan shape",
      history: { constructed: "2026 credited internship" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => ({ ...s, courses: [...s.courses, ...s.courses.slice(0, 1)] })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-warnings-exact",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, the plan's warnings of the seven rule kinds are exactly: one per semester over 24 credits, one per reserved semester holding UGM courses other than internship and Kerja Praktik, one for courses after the target, one for a total under the curriculum minimum, one per missing prerequisite, one per prerequisite out of order, and, for a student partway through, one per open course outside its usual odd or even semesters. Semesters gone by and passed courses raise none.",
    authority:
      "README.md:11 (the roadmap does not replace department rules); planner.test.ts: 'keeps work after the target visible', 'remain visible as source conflicts'.",
    limits:
      "The undecided-exposure, double-degree, exchange-with-internship, and community-service notices are not checked.",
  },
  model: (plan, trace) => snapshots(trace).map((s) => owedWarnings(facts(plan), s)),
  check: (_plan, trace, owed) =>
    differs(
      "plan",
      "warnings exact",
      snapshots(trace).map((s) => [...s.warnings].sort()),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "the past-target warning dropped",
      law: "warnings exact",
      history: { constructed: "seven semesters, exchange in semester 6" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => ({
          ...s,
          warnings: s.warnings.filter((w) => !w.includes("courses remain after semester")),
        })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-magang-with-kerja-praktik",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every 2026 planning input with a credited internship, unless either course is already passed, the Magang course shares its semester with Kerja Praktik, and the plan has no prerequisite warning for that pair.",
    authority:
      "Kurikulum Sarjana 2026 PDF p. 219: Magang 'diambil bersamaan dengan mata kuliah kerja praktik'; p. 167: 'satu paket pengambilan dengan mata kuliah wajib Kerja Praktik'.",
    limits: "Unstarred same-semester pairs from the official tables keep their warning (law 2).",
  },
  model: (plan, trace) =>
    snapshots(trace).map((s) =>
      facts(plan).kurikulum === "2026" &&
      facts(plan).internshipCourse &&
      !internshipPair(facts(plan), s).some((c) => c?.passed)
        ? { sameSemester: true, warned: false }
        : null,
    ),
  check: (plan, trace, owed) =>
    differs(
      "plan",
      "magang with kerja praktik",
      snapshots(trace).map((s, i) => (owed[i] ? seenInternship(facts(plan), s) : null)),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "Kerja Praktik a semester early",
      law: "magang with kerja praktik",
      history: { constructed: "2026 credited internship" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => ({
          ...s,
          courses: s.courses.map((c) =>
            c.id === getAcademicRules("2026").scheduling.practicalWorkId
              ? { ...c, semester: c.semester - 1 }
              : c,
          ),
        })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-earliest-semester",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, each open elective and interest course with an official semester sits in the first semester of its offering pattern (its official semester, stepping by electiveSemesterStep, from the current semester on, and with moves from where it was moved to and where it sat without them) that in the finished plan is not reserved, fits within 24 credits, and follows its prerequisites; with none, in the pattern's last semester, or semester 8 when the pattern has gone by.",
    authority: `${decision}: an elective left after the target while a semester inside it has room is a bug. CONTEXT.md:14: 'pilihan target selesai 7 atau 8 semester'.`,
    limits: "Electives with no official semester are not checked: no source gives their offering.",
  },
  model: (plan, trace) =>
    snapshots(trace).map((s) =>
      owedPlacement(facts(plan), s).map(({ id, semester }) => ({ id, semester })),
    ),
  check: (plan, trace, owed) =>
    differs(
      "plan",
      "earliest semester",
      snapshots(trace).map((s, i) =>
        (owed[i] ?? []).map(({ id }) => ({
          id,
          semester: s.courses.find((c) => c.id === id)?.semester,
        })),
      ),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "an elective one step late",
      law: "earliest semester",
      history: { constructed: "2026 credited internship" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => {
          const late = s.courses.find((c) => c.kind === "elective" && c.semester < 7);
          return {
            ...s,
            courses: s.courses.map((c) => (c === late ? { ...c, semester: c.semester + 1 } : c)),
          };
        }),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-swap-keeps-prerequisites",
  owns: [
    "src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap",
    "src/routes/_public/roadmap/-shared/replacements.ts#offeredReplacements",
  ],
  law: {
    statement:
      "For every valid planning input and every chain of replacements the elective dialog offers, each swap adds no missing or out-of-order prerequisite to the plan.",
    authority:
      "ElectiveReplacement.tsx: 'The plan's credits and prerequisites will be recalculated'.",
    limits: "A swap may still leave the plan short of the credit minimum; law 2 warns about it.",
  },
  model: (_plan, trace) =>
    snapshots(trace)
      .slice(1)
      .map(() => []),
  check: (_plan, trace, owed) => {
    const seen = snapshots(trace);
    return (
      differs(
        "plan",
        "swap keeps prerequisites",
        seen.slice(1).map((s, i) => (seen[i] ? addedBreaks(seen[i], s) : [])),
        owed,
      ) ?? pass
    );
  },
  calibrations: [
    {
      name: "a swap that orphans a link",
      law: "swap keeps prerequisites",
      history: { constructed: "swap to a lighter elective" },
      corrupt: (trace) =>
        replace(trace, 1, (s) => ({
          ...s,
          relations: [
            ...s.relations,
            { source: "nowhere", target: s.courses[0]?.id ?? "", timing: "before" },
          ],
        })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-elective-selection",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, the planned electives (by the course each swap replaced) are the electives the student passed, then the elective options ranked by the chosen interest (preferredElectives for a specialization, any placement in its lab for a laboratory), then official semester (none counts as 5), then code, taken in up to three passes until the plan reaches the curriculum's credit minimum: first those with an unblocked semester up to the target that fits within 24 credits and follows their prerequisites, then (when target < 8) those that fit by semester 8, then remaining options with a semester by 8 after their prerequisites. Moves change none of them.",
    authority: `${decision}: the elective picker's ranking is the intended rule; preferredElectives in packages/curriculum names each 2026 specialization's picks; target-fit passes prevent electives from spilling past the graduation target when an earlier or target semester has room.`,
    limits: "Which swaps a student makes afterwards is laws 5 and 7.",
  },
  model: (plan, trace) => snapshots(trace).map((s) => owedElectives(facts(plan), s)),
  check: (_plan, trace, owed) =>
    differs(
      "plan",
      "elective selection",
      snapshots(trace).map((s) =>
        s.courses
          .filter((c) => c.kind === "elective")
          .map((c) => c.originalId)
          .sort(),
      ),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "the last elective dropped",
      law: "elective selection",
      history: { constructed: "2026 credited internship" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => {
          const last = s.courses.filter((c) => c.kind === "elective").at(-1);
          return { ...s, courses: s.courses.filter((c) => c !== last) };
        }),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-dialog-offers-every-swap",
  owns: ["src/routes/_public/roadmap/-shared/replacements.ts#offeredReplacements"],
  law: {
    statement:
      "For every valid planning input, swap chain, and planned elective, the elective dialog offers exactly the elective options that are not planned and whose prerequisites stay planned, and nothing when another planned course requires that elective. For a student partway through, it offers no course outside that list; law 5 holds back those that would break a prerequisite.",
    authority: `${decision}: the dialog must not silently hide a valid replacement.`,
    limits: "The offer's order is not checked.",
  },
  model: (plan, trace) => {
    const seen = plans(trace);
    return offers(trace).map((o, i) => {
      const s = seen[i];
      return Option.isSome(o) && s && Option.isSome(s)
        ? owedOffer(facts(plan), s.value, o.value.replaced)
        : null;
    });
  },
  check: (plan, trace, owed) =>
    differs(
      "offer",
      "dialog offers every swap",
      offers(trace).map((o, i) =>
        owed[i] && Option.isSome(o) ? seenOffer(facts(plan), o.value.offered, owed[i]) : null,
      ),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "one valid replacement hidden",
      law: "dialog offers every swap",
      history: { constructed: "swap to a lighter elective" },
      corrupt: (trace) =>
        trace.map((o) => {
          if (o.checkpoint !== "offer") return o;
          const decoded = decodeOffer(o.value);
          return Option.isSome(decoded)
            ? { ...o, value: { ...decoded.value, offered: decoded.value.offered.slice(1) } }
            : o;
        }),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-internship-credits",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, a 2021 plan with an internship gives the internship's activity (the exposure activity when the exposure is the internship) 20 recommended credits, and every other activity in every plan carries none.",
    authority:
      "planner.test.ts: the 2021 internship activity's recommendedCredits is 20; activities.ts: 'Recommended: 20 internship credits'.",
    limits: "The 4–20 credit conversion range needs program approval and is not modeled.",
  },
  model: (plan, trace) => snapshots(trace).map((s) => owedActivityCredits(facts(plan), s)),
  check: (_plan, trace, owed) =>
    differs(
      "plan",
      "internship credits",
      snapshots(trace).map((s) => s.activities.map(({ id, credits }) => ({ id, credits }))),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "the 20 credits missing",
      law: "internship credits",
      history: { constructed: "2021 internship" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => ({
          ...s,
          activities: s.activities.map((a) => ({ ...a, credits: 0 })),
        })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-swap-takes-effect",
  owns: [
    "src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap",
    "src/routes/_public/roadmap/-shared/replacements.ts#replaceElective",
  ],
  law: {
    statement:
      "For every swap the dialog offers, the plan contains the offered course and not the replaced one.",
    authority:
      "Decision by sultandevin (GitHub sultandevin), 2026-12-26: every swap the dialog offers takes effect.",
    limits:
      "Each swap is judged on the plan right after it. Swaps in a link the dialog never offered may be ignored.",
  },
  model: (_plan, trace) =>
    snapshots(trace).map((s) => s.swap && { offered: true, replaced: false }),
  check: (_plan, trace, owed) =>
    differs("plan", "swap takes effect", snapshots(trace).map(seenSwap), owed) ?? pass,
  calibrations: [
    {
      name: "a swap that changed nothing",
      law: "swap takes effect",
      history: { constructed: "swap to a lighter elective" },
      corrupt: (trace) => {
        const [before] = snapshots(trace);
        return replace(trace, 1, (s) => ({ ...s, courses: before?.courses ?? [] }));
      },
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-taken-prerequisites",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input and swap chain, the plan's prerequisite links are the edition's links, except each link whose source the student took without passing and whose printed rule accepts that: every link in 2021, and the starred links of the semester tables in 2026.",
    authority:
      "Kurikulum 2021 rev. 2023, printed p. 258: a prerequisite 'harus telah diikuti oleh mahasiswa sampai dengan ujian akhir'. Kurikulum Sarjana 2026, printed p. 170: '*) Mata kuliah prasyarat sudah pernah diambil sebelumnya (tidak harus lulus)'. Decision by sultandevin (GitHub sultandevin), 2026-12-26: plan a failed course by these rules.",
    limits:
      "The 2026 book says nothing about unstarred links, so they keep needing a pass. Links a moderator adds in 2026 need a pass too. Whether the student stayed until the final exam, which 2021 asks for, is not known.",
  },
  model: (plan, trace) => snapshots(trace).map(() => owedLinks(facts(plan))),
  check: (_plan, trace, owed) =>
    differs(
      "plan",
      "taken prerequisites",
      snapshots(trace).map((s) => s.relations.map(relationKey).sort()),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "the course still blocks what it no longer should",
      law: "taken prerequisites",
      history: { constructed: "2026 semester 4 with Kecerdasan Artifisial taken but not passed" },
      corrupt: (trace) =>
        replace(trace, 0, (s) => ({ ...s, relations: [...editionOf("2026").relations] })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "roadmap-moves-only-later",
  owns: ["src/routes/_public/roadmap/-shared/planner.ts#buildRoadmap"],
  law: {
    statement:
      "For every valid planning input with moves and every swap chain, each open course the student moved sits in the semester they named or later, and no open course sits earlier than the same answers put it without the moves.",
    authority:
      "Decision by sultandevin (GitHub sultandevin), 2026-12-26: a course can be moved later in the roadmap, and the plan changes with it.",
    limits:
      "Thesis stages, the internship and the Kerja Praktik beside it follow the target and the activity, so moving them does nothing. How far a required course behind the moved one goes is in moves.test.ts. A course that only one of the two plans holds has nothing to compare.",
  },
  model: (_plan, trace) => snapshots(trace).map(() => []),
  check: (plan, trace, owed) =>
    differs(
      "plan",
      "moves only later",
      snapshots(trace).map((s) => seenTooEarly(facts(plan), s)),
      owed,
    ) ?? pass,
  calibrations: [
    {
      name: "another course pulled forward into the gap",
      law: "moves only later",
      history: {
        constructed: "2021 semester 5 with a required course moved out of a full semester",
      },
      corrupt: (trace) =>
        replace(trace, 0, (s) => {
          const late = s.courses.find((c) => !c.passed && c.kind === "elective" && c.semester > 6);
          return {
            ...s,
            courses: s.courses.map((c) => (c === late ? { ...c, semester: 5 } : c)),
          };
        }),
    },
  ],
});
