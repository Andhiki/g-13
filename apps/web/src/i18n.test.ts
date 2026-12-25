import { expect, test } from "bun:test";
import { loadMessages } from "@g13/i18n/messages";
import { messageNamespace } from "./i18n";
import type { ExamCourseSummary } from "./routes/_public/exam/-shared/contracts";
import { browseArchive } from "./routes/_public/exam/-shared/archive";

test("exam courses are searchable in either language", async () => {
  const messages = await loadMessages("en", "exam");
  const displayName = (course: ExamCourseSummary) => messages[course.name];
  const english = browseArchive({ location: [], query: "programming", displayName, locale: "en" });
  const indonesian = browseArchive({
    location: [],
    query: "pemrograman",
    displayName,
    locale: "en",
  });
  expect(english.entries.length).toBeGreaterThan(0);
  expect(indonesian.entries.length).toBeGreaterThan(0);
});

test("namespace selection follows case-insensitive routes and trailing slashes", () => {
  for (const namespace of [
    "compare",
    "roadmap",
    "exam",
    "resources",
    "alumni",
    "lecturers",
    "faq",
    "privacy",
  ] as const) {
    expect(messageNamespace(`/${namespace}`)).toBe(namespace);
    expect(messageNamespace(`/${namespace.toUpperCase()}/`)).toBe(namespace);
  }
  expect(messageNamespace("/pra-krs")).toBe("praKrs");
  expect(messageNamespace("/PRA-KRS/")).toBe("praKrs");
  expect(messageNamespace("/")).toBe("common");
  expect(messageNamespace("/missing-route")).toBe("common");
});
