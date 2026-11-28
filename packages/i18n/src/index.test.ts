import { expect, test } from "bun:test";
import { createInstance } from "i18next";
import { courseTitle, i18nOptions, resolveLanguage } from "./index";
import { loadMessages, type MessageNamespace } from "./messages";

const namespaces: MessageNamespace[] = [
  "common",
  "roadmap",
  "exam",
  "resources",
  "alumni",
  "lecturers",
  "notifications",
  "faq",
];
for (const namespace of namespaces) {
  test(`${namespace} has matching ID/EN keys and interpolation values`, async () => {
    const id = await loadMessages("id", namespace);
    const en = await loadMessages("en", namespace);
    const idKeys = Object.keys(id).sort();
    const enKeys = Object.keys(en).sort();
    expect(idKeys).toEqual(enKeys);
    for (const [language, messages] of [
      ["id", id],
      ["en", en],
    ] as const) {
      const instance = createInstance();
      await instance.init({
        ...i18nOptions,
        lng: language,
        resources: { [language]: { [namespace]: messages } },
      });
      for (const [key, value] of Object.entries(messages)) {
        const values = Object.fromEntries(
          [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => [match[1], 2]),
        );
        const translated = instance.t(key, { ...values, ns: namespace, keySeparator: false });
        expect(String(translated), `${language}/${namespace}: ${key}`).toBe(
          value.replace(/\{\{\w+\}\}/g, "2"),
        );
      }
    }
    for (const key of Object.keys(id)) {
      expect(en[key].trim()).not.toBe("");
      expect(id[key].match(/\{\{\w+\}\}/g)?.sort() ?? []).toEqual(
        en[key].match(/\{\{\w+\}\}/g)?.sort() ?? [],
      );
    }
  });
}

// UI copy is keyed by its English source text. Namespaces that also hold
// Indonesian data values (common, exam, roadmap) or dotted IDs
// (notifications) are left out; see the README.
const englishKeyedNamespaces: MessageNamespace[] = ["alumni", "faq", "lecturers", "resources"];
for (const namespace of englishKeyedNamespaces) {
  test(`${namespace} keys are their English source text`, async () => {
    const en = await loadMessages("en", namespace);
    for (const [key, value] of Object.entries(en)) expect(value, key).toBe(key);
  });
}

test("language cookies win over weighted browser language preferences", () => {
  expect(resolveLanguage("id", "en-US,en;q=0.9")).toBe("id");
  expect(resolveLanguage("en", "id")).toBe("en");
  expect(resolveLanguage(undefined, "fr, en-GB;q=0.8,id;q=0.9")).toBe("id");
  expect(resolveLanguage("invalid", "fr,en-US;q=0.8,id;q=0.2")).toBe("en");
  expect(resolveLanguage(undefined, "en;q=0,id;q=bogus")).toBe("id");
  expect(resolveLanguage(undefined, "fr")).toBe("id");
});

test("course names use the requested language with an Indonesian fallback", () => {
  const course = { title: "Basis Data", englishTitle: "Database" };
  expect(courseTitle(course, "id")).toBe("Basis Data");
  expect(courseTitle(course, "en")).toBe("Database");
  expect(courseTitle({ ...course, englishTitle: " " }, "en")).toBe("Basis Data");
});

test("API consumers can create independent instances from shared resources", async () => {
  const id = createInstance();
  const en = createInstance();
  await Promise.all([
    id.init({ ...i18nOptions, lng: "id" }),
    en.init({ ...i18nOptions, lng: "en" }),
  ]);
  await en.changeLanguage("id");
  expect(id.language).toBe("id");
});

test("message loads share the in-flight promise and loaded resources by language and namespace", async () => {
  const first = loadMessages("en", "exam");
  expect(loadMessages("en", "exam")).toBe(first);
  const messages = await first;
  expect(loadMessages("en", "exam")).toBe(first);
  expect(await loadMessages("en", "exam")).toBe(messages);
  expect(await loadMessages("id", "exam")).not.toBe(messages);
});
