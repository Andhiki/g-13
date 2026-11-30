import { expect, test } from "bun:test";
import type { Course, Curriculum } from "./contracts/model";
import { registry } from "./registry-data";
import { getUnlockStatus, listCurricula } from "./index";
import {
  computeUnlockStatus,
  parseCreditRequirement,
  parsePassedCourses,
  passedCredits,
} from "./unlock";

const base = registry["2021"].curriculum;
const placement = base.core[0].placements[0];

function course(id: string, title: string, prerequisiteRaw = "", credits = 3): Course {
  return {
    ...base.core[0],
    id,
    code: id,
    title,
    placements: [{ ...placement, prerequisiteRaw, credits }],
  };
}

function curriculum(...all: Course[]): Curriculum {
  return { ...base, all, core: all, electives: [] };
}

const algorithms = course("alg", "Algoritma", "", 4);
const math = course("math", "Matematika", "", 3);
const lab = course("lab", "Praktikum Algoritma", "Algoritma*");
const data = course("data", "Struktur Data", "Algoritma\nMatematika");
const thesis = course("thesis", "Skripsi", "60 SKS, tanpa nilai E");
const chained = course("chained", "Praktikum Lanjut", "Struktur Data*");
const sample = curriculum(algorithms, math, lab, data, thesis, chained);

test("before prerequisites block until passed and list what is missing", () => {
  const none = computeUnlockStatus(sample, true, new Set());
  expect(none.get("alg")?.state).toBe("available");
  expect(none.get("data")).toMatchObject({ state: "blocked", missing: ["alg", "math"] });

  const some = computeUnlockStatus(sample, true, new Set(["alg"]));
  expect(some.get("alg")?.state).toBe("passed");
  expect(some.get("data")).toMatchObject({ state: "blocked", missing: ["math"] });
  expect(computeUnlockStatus(sample, true, new Set(["alg", "math"])).get("data")?.state).toBe(
    "available",
  );
});

test("a starred prerequisite can be taken together unless it is blocked itself", () => {
  const none = computeUnlockStatus(sample, true, new Set());
  expect(none.get("lab")).toMatchObject({ state: "available", missing: [], takeWith: ["alg"] });
  expect(none.get("chained")).toMatchObject({ state: "blocked", missing: ["data"], takeWith: [] });

  const ready = computeUnlockStatus(sample, true, new Set(["alg", "math"]));
  expect(ready.get("chained")).toMatchObject({ state: "available", takeWith: ["data"] });

  // Without the concurrent rule, a star is an ordinary prerequisite.
  expect(computeUnlockStatus(sample, false, new Set()).get("lab")).toMatchObject({
    state: "blocked",
    missing: ["alg"],
  });
});

test("credit requirements block until passed credits reach them; other text is a note", () => {
  const short = computeUnlockStatus(sample, true, new Set(["alg", "math"]));
  expect(short.get("thesis")).toMatchObject({
    state: "blocked",
    missing: [],
    credits: { required: 60, passed: 7 },
    notes: ["tanpa nilai E"],
  });

  const many = Array.from({ length: 20 }, (_, i) => course(`c${i}`, `Kuliah ${i}`));
  const enough = curriculum(...many, thesis);
  const status = computeUnlockStatus(enough, true, new Set(many.map((item) => item.id)));
  expect(status.get("thesis")).toMatchObject({
    state: "available",
    credits: { required: 60, passed: 60 },
  });
});

test("credit requirement text is read in both source formats", () => {
  expect(parseCreditRequirement("60 SKS")).toBe(60);
  expect(parseCreditRequirement("96 sks")).toBe(96);
  expect(parseCreditRequirement("sks >= 60")).toBe(60);
  expect(parseCreditRequirement("Kalkulus 2 (3 SKS)")).toBeNull();
  expect(parseCreditRequirement("tanpa nilai E")).toBeNull();
});

test("stored progress keeps only known course IDs and survives bad input", () => {
  expect([...parsePassedCourses('["alg","gone",3,"math"]', sample)]).toEqual(["alg", "math"]);
  expect(parsePassedCourses("not json", sample).size).toBe(0);
  expect(parsePassedCourses('{"alg":true}', sample).size).toBe(0);
  expect(parsePassedCourses(null, sample).size).toBe(0);
  expect(passedCredits(sample, new Set(["alg", "math", "gone"]))).toBe(7);
});

test("every real curriculum resolves: nothing passed vs everything passed", () => {
  for (const item of listCurricula()) {
    const none = getUnlockStatus(item.id, new Set());
    expect(none.size).toBe(item.all.length);
    expect([...none.values()].some((status) => status.state === "available")).toBe(true);
    expect([...none.values()].some((status) => status.state === "blocked")).toBe(true);
    for (const status of none.values()) {
      if (status.state === "blocked") {
        expect(status.missing.length > 0 || status.credits !== null).toBe(true);
      }
    }

    const all = getUnlockStatus(item.id, new Set(item.all.map((entry) => entry.id)));
    expect([...all.values()].every((status) => status.state === "passed")).toBe(true);
  }
});

test("real credit rules are recognised instead of shown as notes", () => {
  for (const item of listCurricula()) {
    const statuses = [...getUnlockStatus(item.id, new Set()).values()];
    expect(statuses.some((status) => status.credits?.required === 60)).toBe(true);
    expect(statuses.flatMap((status) => status.notes).some((note) => /sks/i.test(note))).toBe(
      false,
    );
  }
});
