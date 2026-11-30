import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { thesisFieldLinks } from "@g13/db/schema/thesis-fields";
import { theses, thesisKeywords, thesisSupervisors } from "@g13/db/schema/theses";
import { createTestPlatformProxy } from "@/test/database";
import { seedThesisFixtures, thesisFixtures } from "./fixtures";
import { getThesisDetail, getThesesIndex, getThesisSitemap } from "./read.service";

it("returns only published theses, withholds unconsented content, and keeps supervisor fallbacks", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seedThesisFixtures(db);

    const index = await getThesesIndex(db);
    expect(index.items.map((item) => item.slug)).toEqual([
      thesisFixtures.full.id,
      thesisFixtures.noAbstractConsent.id,
      thesisFixtures.metadataOnly.id,
    ]);
    expect(index.years).toEqual([2026, 2025, 2024]);
    expect(index.types).toEqual(["skripsi"]);
    expect(index.fields).toEqual([
      {
        id: "lab-rpld-rekayasa-perangkat-lunak-dan-data",
        name: "Lab RPLD (Rekayasa Perangkat Lunak dan Data)",
        lab: "Lab RPLD",
      },
      { id: "lab-sc-sistem-cerdas", name: "Lab SC (Sistem Cerdas)", lab: "Lab SC" },
    ]);
    expect(index.items[0]?.fields).toEqual([
      {
        id: "lab-rpld-rekayasa-perangkat-lunak-dan-data",
        name: "Lab RPLD (Rekayasa Perangkat Lunak dan Data)",
        lab: "Lab RPLD",
      },
      { id: "lab-sc-sistem-cerdas", name: "Lab SC (Sistem Cerdas)", lab: "Lab SC" },
    ]);
    expect(index.items[1]?.fields).toEqual([
      {
        id: "lab-rpld-rekayasa-perangkat-lunak-dan-data",
        name: "Lab RPLD (Rekayasa Perangkat Lunak dan Data)",
        lab: "Lab RPLD",
      },
    ]);
    expect(index.items[2]?.fields).toEqual([]);
    expect(JSON.stringify(index)).not.toContain("Abstrak ini tidak boleh");
    expect(JSON.stringify(index)).not.toContain("This abstract must not");
    expect(JSON.stringify(index)).not.toContain("ayu.contoh@example.com");

    expect(index.items[0]?.supervisors).toEqual([
      { name: "Dr. Nur Rokhman", lecturerId: "nur-rokhman", role: "main" },
      { name: "Dr. Pembimbing Eksternal", lecturerId: null, role: "co" },
    ]);
    expect(index.items[1]?.supervisors).toEqual([
      { name: "Dr. Nur Rokhman", lecturerId: "nur-rokhman", role: null },
    ]);
    expect(index.items[2]?.supervisors).toEqual([
      { name: "Dr. Dosen Terhapus, M.Kom.", lecturerId: null, role: null },
    ]);

    const full = await getThesisDetail(db, thesisFixtures.full.id);
    expect(full?.abstract).toContain("Penelitian ini");
    expect(full?.abstractEn).toContain("This study");
    expect(full?.contact).toEqual({ channel: "email", value: "ayu.contoh@example.com" });
    expect(full?.repositoryUrl).toBe(thesisFixtures.full.repositoryUrl);

    const noConsent = await getThesisDetail(db, thesisFixtures.noAbstractConsent.id);
    expect(noConsent?.abstract).toBeNull();
    expect(noConsent?.abstractEn).toBeNull();
    expect(noConsent?.contact).toBeNull();

    const metadataOnly = await getThesisDetail(db, thesisFixtures.metadataOnly.id);
    expect(metadataOnly?.supervisors).toEqual([
      { name: "Dr. Dosen Terhapus, M.Kom.", lecturerId: null, role: null },
    ]);

    expect(await getThesisDetail(db, "missing")).toBeNull();
    expect(await getThesisDetail(db, thesisFixtures.draft.id)).toBeNull();
    expect(await getThesisDetail(db, thesisFixtures.hidden.id)).toBeNull();
    expect(await getThesisDetail(db, thesisFixtures.deleted.id)).toBeNull();

    const sitemap = await getThesisSitemap(db);
    expect(sitemap.map((entry) => entry.slug)).toEqual([
      thesisFixtures.full.id,
      thesisFixtures.noAbstractConsent.id,
      thesisFixtures.metadataOnly.id,
    ]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("keeps every published thesis and its relations past D1's 100-parameter limit", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seedThesisFixtures(db);

    const count = 120;
    const bulkIds = Array.from(
      { length: count },
      (_, i) => `bulk-thesis-${String(i).padStart(3, "0")}`,
    );
    for (const [i, id] of bulkIds.entries()) {
      await db.insert(theses).values({
        ...thesisFixtures.metadataOnly,
        id,
        title: `Bulk Thesis ${String(i).padStart(3, "0")}`,
        authorName: `Penulis ${i}`,
        year: 2020,
      });
      await db
        .insert(thesisSupervisors)
        .values({ thesisId: id, position: 0, lecturerId: null, name: `Dosen ${i}`, role: null });
      await db.insert(thesisKeywords).values({ thesisId: id, keyword: `kata-${i}` });
      await db.insert(thesisFieldLinks).values({
        thesisId: id,
        fieldId: i % 2 ? "lab-sc-sistem-cerdas" : "lab-rpld-rekayasa-perangkat-lunak-dan-data",
      });
    }

    const index = await getThesesIndex(db);
    const slugs = index.items.map((item) => item.slug);
    expect(slugs).toHaveLength(count + 3);
    expect(slugs).toEqual(expect.arrayContaining(bulkIds));
    for (const hiddenId of [
      thesisFixtures.draft.id,
      thesisFixtures.hidden.id,
      thesisFixtures.deleted.id,
    ]) {
      expect(slugs).not.toContain(hiddenId);
    }
    for (const [i, id] of bulkIds.entries()) {
      const item = index.items.find((entry) => entry.slug === id);
      expect(item?.supervisors).toEqual([{ name: `Dosen ${i}`, lecturerId: null, role: null }]);
      expect(item?.keywords).toEqual([`kata-${i}`]);
      expect(item?.fields.map((field) => field.id)).toEqual([
        i % 2 ? "lab-sc-sistem-cerdas" : "lab-rpld-rekayasa-perangkat-lunak-dan-data",
      ]);
    }
    // Relations of draft, hidden and deleted theses never reach the directory.
    const keywords = index.items.flatMap((item) => item.keywords);
    const supervisorNames = index.items.flatMap((item) => item.supervisors.map((s) => s.name));
    for (const keyword of ["draf", "tersembunyi", "terhapus"])
      expect(keywords).not.toContain(keyword);
    for (const name of ["Dosen Draf", "Dosen Tersembunyi", "Dosen Terhapus"]) {
      expect(supervisorNames).not.toContain(name);
    }
  } finally {
    await platform.dispose();
  }
}, 60_000);
