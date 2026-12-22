import { describe, expect, test } from "bun:test";
import { resolveAnnouncementCopy } from "./announcement-copy";
import type { AnnouncementCopySource } from "./announcement-copy";

const baseAnnouncement: AnnouncementCopySource = {
  titleId: "Jadwal UTS",
  titleEn: "Midterm schedule",
  bodyId: "Jadwal UTS sudah terbit, cek arsip ujian.",
  bodyEn: "Midterm schedule is out, check the exam archive.",
  ctaHref: "/exam",
  ctaOpenInNewTab: false,
  ctaLabelId: "Buka arsip",
  ctaLabelEn: "Open archive",
};

describe("resolveAnnouncementCopy", () => {
  test("picks Indonesian and English titles, bodies, and CTA labels", () => {
    expect(resolveAnnouncementCopy(baseAnnouncement, "id", "Learn more")).toEqual({
      title: "Jadwal UTS",
      body: "Jadwal UTS sudah terbit, cek arsip ujian.",
      ctaHref: "/exam",
      ctaLabel: "Buka arsip",
      ctaOpenInNewTab: false,
    });

    expect(resolveAnnouncementCopy(baseAnnouncement, "en", "Learn more")).toEqual({
      title: "Midterm schedule",
      body: "Midterm schedule is out, check the exam archive.",
      ctaHref: "/exam",
      ctaLabel: "Open archive",
      ctaOpenInNewTab: false,
    });
  });

  test("returns no CTA when href is null or blank", () => {
    expect(
      resolveAnnouncementCopy({ ...baseAnnouncement, ctaHref: null }, "id", "Learn more"),
    ).toEqual({
      title: "Jadwal UTS",
      body: "Jadwal UTS sudah terbit, cek arsip ujian.",
      ctaHref: null,
      ctaLabel: null,
      ctaOpenInNewTab: false,
    });

    expect(
      resolveAnnouncementCopy({ ...baseAnnouncement, ctaHref: "   " }, "en", "Learn more"),
    ).toEqual({
      title: "Midterm schedule",
      body: "Midterm schedule is out, check the exam archive.",
      ctaHref: null,
      ctaLabel: null,
      ctaOpenInNewTab: false,
    });
  });

  test("falls back to the default CTA label when the active language label is blank", () => {
    expect(
      resolveAnnouncementCopy(
        { ...baseAnnouncement, ctaLabelId: " ", ctaLabelEn: "Open archive" },
        "id",
        "Learn more",
      ),
    ).toEqual({
      title: "Jadwal UTS",
      body: "Jadwal UTS sudah terbit, cek arsip ujian.",
      ctaHref: "/exam",
      ctaLabel: "Learn more",
      ctaOpenInNewTab: false,
    });

    expect(
      resolveAnnouncementCopy(
        { ...baseAnnouncement, ctaLabelId: "Buka arsip", ctaLabelEn: null },
        "en",
        "Learn more",
      ),
    ).toEqual({
      title: "Midterm schedule",
      body: "Midterm schedule is out, check the exam archive.",
      ctaHref: "/exam",
      ctaLabel: "Learn more",
      ctaOpenInNewTab: false,
    });
  });
});
