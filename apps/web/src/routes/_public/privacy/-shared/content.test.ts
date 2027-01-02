import { describe, expect, test } from "bun:test";
import { loadMessages } from "@g13/i18n/messages";
import { publicPageHead } from "@/seo/head";
import { siteOrigin } from "@/seo/site";
import {
  cookieEntries,
  GITHUB_ISSUES_URL,
  localStorageEntries,
  PRIVACY_EFFECTIVE_DATE_KEY,
  privacySections,
  retentionEntries,
  SECURITY_ADVISORIES_URL,
  SECURITY_POLICY_URL,
  serviceDisclosures,
  sessionStorageEntries,
  TURNSTILE_PRIVACY_ADDENDUM_URL,
} from "./content";

describe("privacy disclosure content", () => {
  test("every structured copy key exists in both Indonesian and English privacy messages", async () => {
    const id = await loadMessages("id", "privacy");
    const en = await loadMessages("en", "privacy");
    const keys = [
      PRIVACY_EFFECTIVE_DATE_KEY,
      ...privacySections.map((section) => section.title),
      ...serviceDisclosures.flatMap((service) => [
        service.name,
        service.description,
        ...("link" in service && service.link ? [service.link.label] : []),
      ]),
      ...cookieEntries.flatMap((entry) => [entry.purpose, entry.lifetime]),
      ...localStorageEntries.flatMap((entry) => [entry.purpose, entry.lifetime]),
      ...sessionStorageEntries.flatMap((entry) => [entry.purpose, entry.lifetime]),
      ...retentionEntries.flatMap((entry) => [entry.item, entry.rule]),
    ];

    for (const key of keys) {
      expect(en[key], `missing en key: ${key}`).toBe(key);
      expect(id[key]?.trim(), `missing id translation: ${key}`).toBeTruthy();
    }
  });

  test("lists all verified cookie, localStorage, and sessionStorage keys and required external references", () => {
    expect(cookieEntries.map((entry) => entry.key)).toEqual([
      "g13-language",
      "better-auth.session_token",
      "better-auth.state",
      "g13-auth-origin",
    ]);
    expect(localStorageEntries.map((entry) => entry.key)).toEqual([
      "curriculum-theme",
      "g13-theme-light",
      "g13-theme-dark",
      "g13-blur",
      "g13-cursor",
      "g13-dismissed-announcements",
      "g13-star-nudge",
      "cs-courses:roadmap",
      "cs-courses:puzzle",
      "lecturer-review-browser-id",
      "lecturer-pending-reviews:<lecturerId>",
    ]);
    expect(sessionStorageEntries.map((entry) => entry.key)).toEqual([
      "tsr-scroll-restoration-v1_3",
      "tanstack_router_reload:<error>",
      "lecturer-review-draft:<lecturerId>",
    ]);

    expect(TURNSTILE_PRIVACY_ADDENDUM_URL).toBe(
      "https://www.cloudflare.com/trust-hub/privacy-and-compliance/",
    );
    expect(SECURITY_POLICY_URL).toContain("/SECURITY.md");
    expect(SECURITY_ADVISORIES_URL).toContain("/security/advisories/new");
    expect(GITHUB_ISSUES_URL).toContain("/issues");
  });

  test("builds canonical SEO head tags for /privacy", async () => {
    const common = await loadMessages("id", "common");
    const head = publicPageHead({
      pathname: "/privacy",
      title: "Pemberitahuan Privasi · Semua tentang Ilkom UGM",
      description:
        common[
          "How Everything CS UGM handles browser storage, cookies, review rate-limit hashing, Turnstile, moderation services, retention, and contact channels."
        ],
      common,
      breadcrumbs: [
        { name: "Beranda", url: `${siteOrigin}/` },
        { name: "Pemberitahuan Privasi", url: `${siteOrigin}/privacy` },
      ],
    });

    expect(head.links).toEqual([{ rel: "canonical", href: `${siteOrigin}/privacy` }]);
    expect(head.meta.find((tag) => tag.property === "og:url")?.content).toBe(
      `${siteOrigin}/privacy`,
    );
  });
});
