import { describe, expect, test } from "bun:test";
import { buildRobotsTxt } from "./robots";
import { siteOrigin } from "./site";

describe("buildRobotsTxt", () => {
  test("allows public content and read-only JSON APIs while blocking private paths", () => {
    const body = buildRobotsTxt();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Content-Signal: search=yes, ai-input=yes");
    expect(body).toContain("Allow: /");
    expect(body).toContain("Allow: /api/curriculum");
    expect(body).toContain("Allow: /api/alumni");
    expect(body).toContain("Disallow: /dashboard");
    expect(body).toContain("Disallow: /__e2e");
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
    expect(body).not.toContain("csugm.andhiki.tech");
  });

  test("disallows everything on staging", () => {
    expect(buildRobotsTxt({ staging: true })).toBe("User-agent: *\nDisallow: /\n");
  });
});
