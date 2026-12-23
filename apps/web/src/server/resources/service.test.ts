import { ResourceId } from "@g13/domain/resources";
import { testActor } from "../actor.test-support";
import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { listPublicResources } from "./repository";
import { createTestPlatformProxy } from "@/test/database";
import { databaseRunners } from "../database.test-support";
import { validateInput } from "../validation";
import { ReorderResourcesInput, ResourceFields } from "./schemas";
import type { CreateResourceInput } from "./schemas";
import {
  changeResourceLifecycle,
  createResource,
  inspectResources,
  reorderResources,
  updateResource,
} from "./service";

const forbiddenResult = { data: null, error: "FORBIDDEN" };
const unavailableResult = { data: null, error: "CONFLICT" };

function resourceFields(overrides: Partial<CreateResourceInput> = {}): CreateResourceInput {
  return {
    titleId: "Template LaTeX Skripsi DIKE UGM",
    titleEn: "DIKE UGM Skripsi LaTeX template",
    descriptionId: "Template proposal dan skripsi yang siap dipakai.",
    descriptionEn: "A ready-to-use proposal and thesis template.",
    url: "https://github.com/vityasyyy/template-skripsi-dike-ugm",
    ...overrides,
  };
}

it("enforces RBAC, CRUD, drag ordering, soft delete, restore, and public visibility for resources", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const { run, result } = databaseRunners(createDatabase(platform.env.DB));
    const admin = testActor("admin", "admin");
    const maintainer = testActor("maintainer", "maintainer");
    const forbidden = testActor("visitor", "user");

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await result(inspectResources(actor))).toEqual(forbiddenResult);
      expect(await result(createResource(actor, resourceFields()))).toEqual(forbiddenResult);
    }

    // New resources append after the current maximum and get stable slug ids.
    const first = await run(createResource(maintainer, resourceFields()));
    const second = await run(
      createResource(
        admin,
        resourceFields({
          titleId: "roadmap.sh",
          titleEn: "roadmap.sh",
          descriptionId: "Panduan jalur karier teknologi.",
          descriptionEn: "A guide to technology career paths.",
          url: "https://roadmap.sh",
        }),
      ),
    );
    const third = await run(
      createResource(
        admin,
        resourceFields({
          titleId: "CS50’s Introduction to Computer Science",
          titleEn: "CS50’s Introduction to Computer Science",
          descriptionId: "Kursus ilmu komputer pengantar dari Harvard.",
          descriptionEn: "Harvard's introductory computer science course.",
          url: "https://cs50.harvard.edu/x/",
        }),
      ),
    );
    expect(first.id).toBe(ResourceId.make("dike-ugm-skripsi-latex-template"));
    expect(second.id).toBe(ResourceId.make("roadmap-sh"));
    expect(third.id).toBe(ResourceId.make("cs50-s-introduction-to-computer-science"));

    const activeList = await run(inspectResources(maintainer, 0, "active"));
    expect(activeList.rows.map((row) => row.id)).toEqual([first.id, second.id, third.id]);
    expect(activeList.rows.map((row) => row.sortOrder)).toEqual([0, 1, 2]);
    expect(activeList.hasRows).toEqual({ active: true, deleted: false });
    const match = await run(inspectResources(admin, 0, "active", "KARIER TEKNOLOGI"));
    expect(match.rows.map(({ id }) => id)).toEqual([second.id]);
    expect(match.hasNext).toBe(false);
    const timestampsBefore = new Map(
      activeList.rows.map((row) => [row.id, row.updatedAt.getTime()]),
    );

    // The public read keeps editorial order and never exposes timestamps.
    const publicRows = await run(listPublicResources);
    expect(publicRows.map((row) => row.id)).toEqual([first.id, second.id, third.id]);
    expect(publicRows[0]).toEqual({
      id: first.id,
      titleId: resourceFields().titleId,
      titleEn: resourceFields().titleEn,
      descriptionId: resourceFields().descriptionId,
      descriptionEn: resourceFields().descriptionEn,
      url: resourceFields().url,
    });

    // Drag ordering shifts only the rows between the old and new position.
    expect(
      await result(
        reorderResources(maintainer, {
          movedId: third.id,
          orderedIds: [third.id, first.id, second.id],
        }),
      ),
    ).toEqual({
      data: { movedId: third.id, orderedIds: [third.id, first.id, second.id] },
      error: null,
    });
    const afterReorder = await run(inspectResources(maintainer));
    expect(afterReorder.rows.map((row) => row.id)).toEqual([third.id, first.id, second.id]);
    expect(afterReorder.rows.map((row) => row.sortOrder)).toEqual([0, 1, 2]);
    for (const row of afterReorder.rows) {
      const before = timestampsBefore.get(row.id);
      if (row.id === third.id) {
        expect(row.updatedAt.getTime()).toBeGreaterThanOrEqual(before!);
      } else {
        // Shifted rows keep their content timestamp; only the dragged row is touched.
        expect(row.updatedAt.getTime()).toBe(before!);
      }
    }
    expect((await run(listPublicResources)).map((row) => row.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);

    // Editing only touches copy and links; the drag order stays put.
    expect(
      await result(
        updateResource(maintainer, {
          resourceId: first.id,
          ...resourceFields({ descriptionEn: "Updated copy." }),
        }),
      ),
    ).toEqual({ data: { resourceId: first.id }, error: null });
    const afterEdit = await run(inspectResources(maintainer));
    expect(afterEdit.rows.map((row) => row.id)).toEqual([third.id, first.id, second.id]);
    expect(afterEdit.rows.find((row) => row.id === first.id)?.descriptionEn).toBe("Updated copy.");

    // Soft delete hides the row from the public list and files it under deleted.
    expect(
      await result(changeResourceLifecycle(admin, { resourceId: first.id, action: "delete" })),
    ).toEqual({ data: { resourceId: first.id, action: "delete" }, error: null });
    expect((await run(listPublicResources)).map((row) => row.id)).toEqual([third.id, second.id]);
    const deletedList = await run(inspectResources(admin, 0, "deleted"));
    expect(deletedList.rows.map((row) => row.id)).toEqual([first.id]);
    expect(deletedList.hasRows).toEqual({ active: true, deleted: true });

    // Deleted rows cannot be edited or deleted twice.
    expect(
      await result(
        updateResource(admin, {
          resourceId: first.id,
          ...resourceFields({ titleEn: "Changed" }),
        }),
      ),
    ).toEqual(unavailableResult);
    expect(
      await result(changeResourceLifecycle(admin, { resourceId: first.id, action: "delete" })),
    ).toEqual(unavailableResult);

    // Restoring brings the row back in its stored order; restoring twice is unavailable.
    expect(
      await result(
        changeResourceLifecycle(maintainer, { resourceId: first.id, action: "restore" }),
      ),
    ).toEqual({ data: { resourceId: first.id, action: "restore" }, error: null });
    expect((await run(listPublicResources)).map((row) => row.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
    expect(
      await result(
        changeResourceLifecycle(maintainer, { resourceId: first.id, action: "restore" }),
      ),
    ).toEqual(unavailableResult);

    // Mutating or reordering a nonexistent resource is unavailable, not forbidden.
    expect(
      await result(
        updateResource(admin, {
          resourceId: ResourceId.make("missing"),
          ...resourceFields({ titleEn: "Missing" }),
        }),
      ),
    ).toEqual(unavailableResult);
    expect(
      await result(
        changeResourceLifecycle(admin, {
          resourceId: ResourceId.make("missing"),
          action: "delete",
        }),
      ),
    ).toEqual(unavailableResult);
    expect(
      await result(
        reorderResources(admin, {
          movedId: second.id,
          orderedIds: [second.id, ResourceId.make("missing")],
        }),
      ),
    ).toEqual(unavailableResult);

    // Non-maintainers cannot use lifecycle, mutation, or reorder endpoints either.
    expect(
      await result(changeResourceLifecycle(forbidden, { resourceId: second.id, action: "delete" })),
    ).toEqual(forbiddenResult);
    expect(
      await result(
        updateResource(forbidden, {
          resourceId: second.id,
          ...resourceFields({ titleEn: "Forbidden" }),
        }),
      ),
    ).toEqual(forbiddenResult);
    expect(
      await result(
        reorderResources(forbidden, {
          movedId: second.id,
          orderedIds: [second.id, third.id],
        }),
      ),
    ).toEqual(forbiddenResult);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("keeps deleted rows' order slots when reordering the active page", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const { run, result } = databaseRunners(createDatabase(platform.env.DB));
    const admin = testActor("admin", "admin");
    const alpha = await run(
      createResource(
        admin,
        resourceFields({ titleId: "Alpha", titleEn: "Alpha", url: "https://alpha.example" }),
      ),
    );
    const beta = await run(
      createResource(
        admin,
        resourceFields({ titleId: "Beta", titleEn: "Beta", url: "https://beta.example" }),
      ),
    );
    const gamma = await run(
      createResource(
        admin,
        resourceFields({ titleId: "Gamma", titleEn: "Gamma", url: "https://gamma.example" }),
      ),
    );

    await result(changeResourceLifecycle(admin, { resourceId: beta.id, action: "delete" }));
    expect(
      await result(
        reorderResources(admin, {
          movedId: gamma.id,
          orderedIds: [gamma.id, alpha.id],
        }),
      ),
    ).toEqual({
      data: { movedId: gamma.id, orderedIds: [gamma.id, alpha.id] },
      error: null,
    });

    // Only the dragged rows swap slots; the deleted row keeps its place between them.
    expect((await run(listPublicResources)).map((row) => row.id)).toEqual([gamma.id, alpha.id]);
    const deleted = await run(inspectResources(admin, 0, "deleted"));
    expect(deleted.rows.map((row) => row.id)).toEqual([beta.id]);

    await result(changeResourceLifecycle(admin, { resourceId: beta.id, action: "restore" }));
    expect((await run(listPublicResources)).map((row) => row.id)).toEqual([
      gamma.id,
      beta.id,
      alpha.id,
    ]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("validates bilingual copy, normalizes links, and validates reorder payloads", () => {
  expect(validateInput(ResourceFields, resourceFields()).success).toBe(true);

  const normalized = (url: string) => {
    const result = validateInput(ResourceFields, resourceFields({ url }));
    if (!result.success) throw new Error(result.issues[0]?.message);
    return result.value.url;
  };
  expect(normalized("  example.com/path/  ")).toBe("https://example.com/path/");
  expect(normalized("http://example.com/")).toBe("https://example.com");
  expect(normalized("https://example.com/")).toBe("https://example.com");
  expect(normalized("https://example.com/foo/")).toBe("https://example.com/foo/");
  expect(normalized("https://example.com/?q=1")).toBe("https://example.com?q=1");
  expect(normalized("//example.com")).toBe("https://example.com");

  for (const url of ["/exam", "https://", "ftp://example.com", "mailto:test@example.com"]) {
    expect(validateInput(ResourceFields, resourceFields({ url })).success, url).toBe(false);
  }

  expect(validateInput(ResourceFields, resourceFields({ titleId: "   " })).success).toBe(false);
  expect(validateInput(ResourceFields, resourceFields({ titleEn: "" })).success).toBe(false);
  expect(validateInput(ResourceFields, resourceFields({ descriptionId: "" })).success).toBe(false);
  expect(validateInput(ResourceFields, resourceFields({ descriptionEn: "   " })).success).toBe(
    false,
  );

  expect(
    validateInput(ReorderResourcesInput, { movedId: ResourceId.make("cs50"), orderedIds: ["cs50"] })
      .success,
  ).toBe(true);
  expect(
    validateInput(ReorderResourcesInput, { movedId: ResourceId.make("cs50"), orderedIds: [] })
      .success,
  ).toBe(false);
  expect(
    validateInput(ReorderResourcesInput, {
      movedId: ResourceId.make("cs50"),
      orderedIds: ["cs50", "cs50"],
    }).success,
  ).toBe(false);
  expect(
    validateInput(ReorderResourcesInput, {
      movedId: ResourceId.make("cs50"),
      orderedIds: ["cs50", ""],
    }).success,
  ).toBe(false);
  expect(
    validateInput(ReorderResourcesInput, {
      movedId: ResourceId.make("cs50"),
      orderedIds: ["roadmap"],
    }).success,
  ).toBe(false);
  expect(validateInput(ReorderResourcesInput, { orderedIds: ["cs50"] }).success).toBe(false);
});

it("creates resources whose titles run past D1's 50-byte LIKE pattern limit", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const { run } = databaseRunners(createDatabase(platform.env.DB));
    const admin = testActor("admin", "admin");
    const titleEn = "Complete guide to writing your undergraduate thesis at UGM";
    const id = "complete-guide-to-writing-your-undergraduate-thesis-at-ugm";
    const create = () => run(createResource(admin, resourceFields({ titleEn })));
    expect((await create()).id).toBe(ResourceId.make(id));
    expect((await create()).id).toBe(ResourceId.make(`${id}-2`));
  } finally {
    await platform.dispose();
  }
}, 30_000);
