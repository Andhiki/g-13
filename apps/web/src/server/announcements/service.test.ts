import { AnnouncementId } from "@g13/domain/announcements";
import { expect, it } from "bun:test";
import { authUser } from "@g13/db/schema/auth";
import {
  errorResult,
  expectForbiddenForRoles,
  nonAdminRoles,
  testActor,
} from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import type { DatabaseRunners } from "../database.test-support";
import { makeAuthUser } from "../fixtures.test-support";
import { validateInput } from "../validation";
import type { AnnouncementConflict } from "./errors";
import { resolveAnnouncementStatus } from "./schedule";
import { AnnouncementFields } from "./schemas";
import {
  changeAnnouncementLifecycle,
  createAnnouncement,
  getActiveAnnouncements,
  inspectAnnouncements,
  updateAnnouncement,
} from "./service";

const day = 24 * 60 * 60 * 1000;
const admin = testActor("admin-1", "admin");

type CreateAnnouncementInput = Parameters<typeof createAnnouncement>[1];

function createBulletin(input: Partial<CreateAnnouncementInput> = {}): CreateAnnouncementInput {
  return {
    titleId: "Jadwal UTS sudah terbit",
    titleEn: "Midterm schedule is out",
    bodyId: "Cek arsip ujian untuk soal UTS tahun-tahun sebelumnya.",
    bodyEn: "Check the exam archive for past midterm papers.",
    ctaHref: "/exam",
    ctaOpenInNewTab: false,
    ctaLabelId: "Buka arsip",
    ctaLabelEn: "Open archive",
    startsAt: Date.now() - day,
    endsAt: null,
    countdownAt: null,
    variant: "primary",
    enabled: true,
    ...input,
  };
}

type ScheduleConflicts = { conflicts: AnnouncementConflict[] };

function isWritten<T extends object>(data: T): data is Exclude<T, ScheduleConflicts> {
  return !("conflicts" in data);
}

/** A write's data, failing the test when it reported schedule conflicts instead. */
function written<T extends object>(data: T): Exclude<T, ScheduleConflicts> {
  if (!isWritten(data)) throw new Error("Expected the write to succeed without conflicts");
  return data;
}

function decodedFields(input: unknown) {
  const decoded = validateInput(AnnouncementFields, input);
  if (!decoded.success) throw new Error(decoded.issues[0]?.message);
  return decoded.value;
}

function withAnnouncementTest(
  use: (
    ctx: DatabaseRunners & {
      seedBulletin: (input?: Partial<CreateAnnouncementInput>) => Promise<{ id: AnnouncementId }>;
    },
  ) => Promise<void>,
) {
  return withTestDatabase(async (db, runners) => {
    await db
      .insert(authUser)
      .values(makeAuthUser("admin-1", { name: "Admin One", role: "admin", createdAt: new Date() }));
    const seedBulletin = async (input: Partial<CreateAnnouncementInput> = {}) =>
      written(await runners.run(createAnnouncement(admin, createBulletin(input))));
    await use({ ...runners, seedBulletin });
  });
}

it(
  "enforces RBAC, CRUD, countdown behavior, toggles, and public visibility for announcements",
  () =>
    withAnnouncementTest(async ({ run, result, seedBulletin }) => {
      const maintainer = testActor("maintainer", "maintainer");
      const now = Date.now();

      await expectForbiddenForRoles(
        nonAdminRoles,
        (actor) => result(inspectAnnouncements(actor)),
        (actor) => result(createAnnouncement(actor, createBulletin())),
      );

      // A live, enabled announcement is publicly visible right away.
      const created = await seedBulletin({
        countdownAt: now + day,
        variant: "error",
        ctaOpenInNewTab: true,
      });
      expect(created.id).toBeTruthy();
      const live = await run(getActiveAnnouncements, { now });
      expect(live.map((row) => row.id)).toEqual([created.id]);
      expect(live[0]?.variant).toBe("error");
      expect(live[0]?.ctaOpenInNewTab).toBe(true);
      expect(live[0]?.countdownAt?.getTime()).toBe(now + day);
      expect(
        (await run(getActiveAnnouncements, { now: now + 2 * day })).map((row) => row.id),
      ).toEqual([created.id]);

      // An expiry before the start is rejected.
      expect(
        await result(
          createAnnouncement(admin, createBulletin({ startsAt: now, endsAt: now - day })),
        ),
      ).toEqual(errorResult("INVALID_INPUT"));

      // Editing keeps the announcement live with new copy.
      expect(
        await result(
          updateAnnouncement(admin, {
            announcementId: created.id,
            ...createBulletin({ titleId: "Jadwal UTS diperbarui", variant: "neutral" }),
          }),
        ),
      ).toEqual({ data: { announcementId: created.id }, error: null });
      const afterEdit = await run(getActiveAnnouncements, { now });
      expect(afterEdit[0]).toMatchObject({
        titleId: "Jadwal UTS diperbarui",
        variant: "neutral",
        ctaOpenInNewTab: false,
        countdownAt: null,
      });

      // Disabling hides it from the public banner and files it under disabled.
      expect(
        await result(
          changeAnnouncementLifecycle(admin, {
            announcementId: created.id,
            action: "disable",
          }),
        ),
      ).toEqual({
        data: { announcementId: created.id, action: "disable" },
        error: null,
      });
      expect(await run(getActiveAnnouncements, { now })).toEqual([]);
      const disabledList = await run(inspectAnnouncements(admin, 0, "disabled"));
      expect(disabledList.rows.map((row) => row.id)).toEqual([created.id]);
      expect((await run(inspectAnnouncements(admin, 0, "live"))).rows).toEqual([]);

      const match = await run(inspectAnnouncements(admin, 0, "disabled", "UTS diperbarui"));
      expect(match.rows.map(({ id }) => id)).toEqual([created.id]);
      expect(match.hasNext).toBe(false);
      expect((await run(inspectAnnouncements(admin, 0, "live", "UTS diperbarui"))).rows).toEqual(
        [],
      );

      // Re-enabling brings it back live.
      expect(
        await result(
          changeAnnouncementLifecycle(admin, {
            announcementId: created.id,
            action: "enable",
          }),
        ),
      ).toEqual({ data: { announcementId: created.id, action: "enable" }, error: null });
      expect((await run(getActiveAnnouncements, { now })).length).toBe(1);

      // The CTA is optional: an empty link is stored as null and the banner renders without one.
      const withoutCta = await seedBulletin({
        confirmedConflictIds: [created.id],
        ctaHref: "",
        ctaOpenInNewTab: true,
        ctaLabelId: "",
        ctaLabelEn: "",
        startsAt: now - day,
        endsAt: now + day,
      });
      const rowsWithNoCta = await run(getActiveAnnouncements, { now });
      expect(rowsWithNoCta.find((row) => row.id === withoutCta.id)?.ctaOpenInNewTab).toBe(false);
      expect(rowsWithNoCta.find((row) => row.id === withoutCta.id)?.ctaHref).toBeNull();

      // Empty CTA link is a valid form value, so the optional field is actually optional.
      expect(validateInput(AnnouncementFields, createBulletin({ ctaHref: "" })).success).toBe(true);
      expect(
        validateInput(AnnouncementFields, createBulletin({ ctaHref: "not-a-link" })).success,
      ).toBe(false);
      expect(decodedFields(createBulletin({ countdownAt: null })).countdownAt).toBeNull();
      expect(decodedFields({ ...createBulletin(), countdownAt: undefined }).countdownAt).toBeNull();
      expect(validateInput(AnnouncementFields, createBulletin({ countdownAt: now })).success).toBe(
        true,
      );
      expect(validateInput(AnnouncementFields, createBulletin({ countdownAt: 0 })).success).toBe(
        false,
      );
      await result(
        changeAnnouncementLifecycle(admin, {
          announcementId: withoutCta.id,
          action: "delete",
        }),
      );

      // Mutating a nonexistent announcement is unavailable, not forbidden.
      expect(
        await result(
          updateAnnouncement(admin, {
            announcementId: AnnouncementId.make("missing"),
            ...createBulletin(),
          }),
        ),
      ).toEqual(errorResult("CONFLICT"));
      expect(
        await result(
          changeAnnouncementLifecycle(maintainer, {
            announcementId: AnnouncementId.make("missing"),
            action: "delete",
          }),
        ),
      ).toEqual(errorResult("FORBIDDEN"));
      expect(
        await result(
          changeAnnouncementLifecycle(admin, {
            announcementId: AnnouncementId.make("missing"),
            action: "delete",
          }),
        ),
      ).toEqual(errorResult("CONFLICT"));

      // Deleting removes it everywhere.
      expect(
        await result(
          changeAnnouncementLifecycle(admin, {
            announcementId: created.id,
            action: "delete",
          }),
        ),
      ).toEqual({ data: { announcementId: created.id, action: "delete" }, error: null });
      expect(await run(getActiveAnnouncements, { now })).toEqual([]);
      const { hasRows } = await run(inspectAnnouncements(admin));
      expect(hasRows).toEqual({ live: false, scheduled: false, expired: false, disabled: false });
    }),
  30_000,
);

it(
  "schedules announcements by start and expiry windows",
  () =>
    withAnnouncementTest(async ({ run, seedBulletin }) => {
      const now = Date.now();
      const scheduled = await seedBulletin({ startsAt: now + day, endsAt: now + 2 * day });
      const expiring = await seedBulletin({ startsAt: now - day, endsAt: now + day });
      const expired = await seedBulletin({ startsAt: now - 2 * day, endsAt: now - day });

      // Nothing is public at its scheduled slot beyond the future one or ended ones.
      expect((await run(getActiveAnnouncements, { now })).map((row) => row.id)).toEqual([
        expiring.id,
      ]);

      const before = await run(inspectAnnouncements(admin, 0, "scheduled"));
      expect(before.rows.map((row) => row.id)).toEqual([scheduled.id]);

      const during = await run(getActiveAnnouncements, { now: now + day / 2 });
      expect(during.map((row) => row.id)).toEqual([expiring.id]);

      const afterEverything = await run(getActiveAnnouncements, { now: now + 2 * day });
      expect(afterEverything).toEqual([]);

      const expiredList = await run(inspectAnnouncements(admin, 0, "expired"));
      expect(expiredList.rows.map((row) => row.id)).toEqual([expired.id]);
    }),
  30_000,
);

it(
  "uses the same inclusive-start and exclusive-end instant for public and dashboard schedules",
  () =>
    withAnnouncementTest(async ({ run, seedBulletin }) => {
      const now = Date.now();
      const startsNow = await seedBulletin({ startsAt: now, endsAt: now + day });
      const endsNow = await seedBulletin({ startsAt: now - day, endsAt: now });

      const publicRows = await run(getActiveAnnouncements, { now });
      const liveRows = (await run(inspectAnnouncements(admin, 0, "live", ""), { now })).rows;
      const expiredRows = (await run(inspectAnnouncements(admin, 0, "expired", ""), { now })).rows;
      const { hasRows } = await run(inspectAnnouncements(admin, 0, "live", ""), { now });

      expect(publicRows.map(({ id }) => id)).toEqual([startsNow.id]);
      expect(liveRows.map(({ id }) => id)).toEqual([startsNow.id]);
      expect(expiredRows.map(({ id }) => id)).toEqual([endsNow.id]);
      expect(hasRows).toEqual({ live: true, scheduled: false, expired: true, disabled: false });
      expect(liveRows.map((row) => resolveAnnouncementStatus(row, now))).toEqual(["live"]);
      expect(expiredRows.map((row) => resolveAnnouncementStatus(row, now))).toEqual(["expired"]);
    }),
  30_000,
);

it(
  "requires confirmation for every overlapping enabled window before replacing announcements",
  () =>
    withAnnouncementTest(async ({ run, result, seedBulletin }) => {
      const now = Date.now();
      const first = await seedBulletin({
        titleEn: "First",
        startsAt: now - day,
        endsAt: now + day,
      });
      const second = await seedBulletin({ titleEn: "Second", startsAt: now + day, endsAt: null });
      const replacement = createBulletin({ startsAt: now, endsAt: null });
      const conflicts = [
        {
          id: first.id,
          titleEn: "First",
          startsAt: new Date(now - day),
          endsAt: new Date(now + day),
        },
        { id: second.id, titleEn: "Second", startsAt: new Date(now + day), endsAt: null },
      ].sort((a, b) => a.id.localeCompare(b.id));
      const blocked = { data: { conflicts }, error: null };
      expect(await result(createAnnouncement(admin, replacement))).toEqual(blocked);

      const draft = await seedBulletin({ startsAt: now, endsAt: null, enabled: false });
      expect(
        await result(
          updateAnnouncement(admin, {
            ...replacement,
            announcementId: draft.id,
            confirmedConflictIds: [first.id],
          }),
        ),
      ).toEqual(blocked);
      const enable = { announcementId: draft.id, action: "enable" as const };
      expect(await result(changeAnnouncementLifecycle(admin, enable))).toEqual(blocked);
      expect(
        await result(
          changeAnnouncementLifecycle(admin, {
            ...enable,
            confirmedConflictIds: [first.id],
          }),
        ),
      ).toEqual(blocked);
      expect((await run(getActiveAnnouncements, { now })).map(({ id }) => id)).toEqual([first.id]);
      expect((await run(getActiveAnnouncements, { now: now + day })).map(({ id }) => id)).toEqual([
        second.id,
      ]);

      written(
        await run(
          changeAnnouncementLifecycle(admin, {
            ...enable,
            confirmedConflictIds: conflicts.map(({ id }) => id),
          }),
        ),
      );
      expect((await run(getActiveAnnouncements, { now })).map(({ id }) => id)).toEqual([draft.id]);
      expect((await run(getActiveAnnouncements, { now: now + day })).map(({ id }) => id)).toEqual([
        draft.id,
      ]);
      const successor = await seedBulletin({
        startsAt: now,
        endsAt: null,
        confirmedConflictIds: [draft.id],
      });
      written(
        await run(
          updateAnnouncement(admin, {
            ...replacement,
            announcementId: draft.id,
            confirmedConflictIds: [successor.id],
          }),
        ),
      );
      expect((await run(getActiveAnnouncements, { now })).map(({ id }) => id)).toEqual([draft.id]);
    }),
  30_000,
);

it(
  "allows only one of two concurrent overlapping enables to succeed without confirmation",
  () =>
    withAnnouncementTest(async ({ run, result, seedBulletin }) => {
      const first = await seedBulletin({ enabled: false });
      const second = await seedBulletin({ enabled: false });
      const results = await Promise.all(
        [first, second].map(({ id }) =>
          result(changeAnnouncementLifecycle(admin, { announcementId: id, action: "enable" })),
        ),
      );
      expect(results.filter(({ data }) => data && !("conflicts" in data))).toHaveLength(1);
      expect(results.filter(({ data }) => data && "conflicts" in data)).toHaveLength(1);
      expect(await run(getActiveAnnouncements, { now: Date.now() })).toHaveLength(1);
    }),
  30_000,
);

it("rejects invalid schedule edits without changing the published announcement", () =>
  withAnnouncementTest(async ({ run, result, seedBulletin }) => {
    const publicationCheckTime = Date.now();
    const originalStartsAt = publicationCheckTime - day;
    const originalEndsAt = publicationCheckTime + day;
    const originalAnnouncementInput = createBulletin({
      startsAt: originalStartsAt,
      endsAt: originalEndsAt,
    });
    const { id: announcementId } = await seedBulletin(originalAnnouncementInput);

    for (const invalidEndsAt of [originalStartsAt - 1, originalStartsAt]) {
      const scheduleUpdateResult = await result(
        updateAnnouncement(admin, {
          ...originalAnnouncementInput,
          announcementId,
          titleId: "Perubahan yang ditolak",
          endsAt: invalidEndsAt,
        }),
      );
      expect(scheduleUpdateResult).toEqual(errorResult("INVALID_INPUT"));
    }

    const activeAnnouncementIds = (
      await run(getActiveAnnouncements, { now: publicationCheckTime })
    ).map((announcement) => announcement.id);
    expect(activeAnnouncementIds).toEqual([announcementId]);
    const [publishedAnnouncement] = (await run(inspectAnnouncements(admin, 0, "live"))).rows;
    expect(publishedAnnouncement).toMatchObject({
      id: announcementId,
      titleId: originalAnnouncementInput.titleId,
      startsAt: new Date(originalStartsAt),
      endsAt: new Date(originalEndsAt),
    });
  }));
