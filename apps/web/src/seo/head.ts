import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { courseTitle } from "@g13/i18n";
import type { Language } from "@g13/i18n";
import type { Messages } from "@g13/i18n/messages";
import { creditsFor } from "@/courses/course-utils";
import { canonicalUrl, siteOrigin } from "./site";
import {
  buildBreadcrumbListJsonLd,
  buildCourseJsonLd,
  buildSiteGraphJsonLd,
  jsonLdScript,
} from "./structured-data";
import type { BreadcrumbItem } from "./structured-data";

const socialPreviewImage = {
  url: `${siteOrigin}/social-preview.png`,
  width: "1895",
  height: "1174",
  type: "image/png",
} as const;

const seoDefaults = {
  brandKey: "Everything CS UGM",
  homeTitleKey: "Everything CS UGM: Curriculum, Roadmap & Exam Archive",
  homeDescriptionKey:
    "Explore the 2021 and 2026 UGM Computer Science curricula: course prerequisites, syllabi, study roadmaps, exam archives, lecturer reviews, and alumni.",
  imageAltKey:
    "Everything CS UGM preview — curriculum map, prerequisites, roadmap, and exam archive",
} as const;

export const isNoIndexEnvironment =
  import.meta.env.MODE === "staging" || import.meta.env.MODE === "local-e2e";

export function formatMessage(
  messages: Messages | undefined,
  key: string,
  values?: Record<string, string | number>,
): string {
  const template = messages?.[key] ?? key;
  if (!values) return template;
  return template.replaceAll(/\{\{(\w+)\}\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

export function ogLocale(language: Language): { locale: string; alternate: string } {
  return language === "en"
    ? { locale: "en_US", alternate: "id_ID" }
    : { locale: "id_ID", alternate: "en_US" };
}

export function pageTitle(page: string, brand: string): string {
  return `${page} · ${brand}`;
}

export function brandName(common?: Messages): string {
  return formatMessage(common, seoDefaults.brandKey);
}

type HeadMetaTag = {
  charSet?: string;
  title?: string;
  name?: string;
  property?: string;
  content?: string;
};

function socialMetaTags({
  title,
  description,
  url,
  imageAlt,
}: {
  title: string;
  description: string;
  url?: string;
  imageAlt?: string;
}): HeadMetaTag[] {
  return [
    ...(url ? [{ property: "og:url", content: url }] : []),
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    ...(imageAlt ? [{ property: "og:image:alt", content: imageAlt }] : []),
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
}

/** Root head metadata, icons, manifest, and site-wide JSON-LD. */
export function rootSeoHead({ language, common }: { language: Language; common?: Messages }) {
  const brand = brandName(common);
  const title = formatMessage(common, seoDefaults.homeTitleKey);
  const description = formatMessage(common, seoDefaults.homeDescriptionKey);
  const imageAlt = formatMessage(common, seoDefaults.imageAltKey);
  const { locale, alternate } = ogLocale(language);

  const meta: HeadMetaTag[] = [
    { charSet: "utf8" },
    {
      name: "viewport",
      content:
        "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
    },
    ...(isNoIndexEnvironment ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: brand },
    { property: "og:locale", content: locale },
    { property: "og:locale:alternate", content: alternate },
    { property: "og:image", content: socialPreviewImage.url },
    { property: "og:image:width", content: socialPreviewImage.width },
    { property: "og:image:height", content: socialPreviewImage.height },
    { property: "og:image:type", content: socialPreviewImage.type },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: socialPreviewImage.url },
    { name: "twitter:image:alt", content: imageAlt },
    ...socialMetaTags({ title, description, imageAlt }),
  ];

  return {
    meta,
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [
      jsonLdScript(
        buildSiteGraphJsonLd({
          siteName: brand,
          description,
          language,
          navigation: [
            {
              name: formatMessage(common, "Curriculum Comparison"),
              url: canonicalUrl("/compare"),
            },
            { name: formatMessage(common, "Personal Roadmap"), url: canonicalUrl("/roadmap") },
            { name: formatMessage(common, "Exam Archive"), url: canonicalUrl("/exam") },
            { name: formatMessage(common, "Lecturers & Reviews"), url: canonicalUrl("/lecturers") },
            { name: formatMessage(common, "Helpful Resources"), url: canonicalUrl("/resources") },
            { name: formatMessage(common, "Academic FAQ"), url: canonicalUrl("/faq") },
            { name: formatMessage(common, "Meet Our Alumni"), url: canonicalUrl("/alumni") },
          ],
        }),
      ),
    ],
  };
}

export type PublicPageHeadInput = {
  pathname: string;
  search?: Record<string, unknown>;
  title: string;
  description: string;
  common?: Messages;
  breadcrumbs?: readonly BreadcrumbItem[];
  jsonLd?: readonly unknown[];
};

/** Head tags for every indexable public page: canonical, OG/Twitter, and structured data. */
export function publicPageHead({
  pathname,
  search,
  title,
  description,
  common,
  breadcrumbs,
  jsonLd = [],
}: PublicPageHeadInput) {
  const url = canonicalUrl(pathname, search);
  const scripts = [
    ...(breadcrumbs && breadcrumbs.length > 0
      ? [jsonLdScript(buildBreadcrumbListJsonLd(breadcrumbs))]
      : []),
    ...jsonLd.map(jsonLdScript),
  ];

  const meta: HeadMetaTag[] = [
    { title },
    { name: "description", content: description },
    ...socialMetaTags({
      title,
      description,
      url,
      imageAlt: common ? formatMessage(common, seoDefaults.imageAltKey) : undefined,
    }),
  ];

  return {
    meta,
    links: [{ rel: "canonical", href: url }],
    ...(scripts.length > 0 ? { scripts } : null),
  };
}

/** Head tags for private or utility pages such as `/dashboard`. */
export function noIndexPageHead(page: string, common?: Messages) {
  const brand = brandName(common);
  const title = common ? pageTitle(page, brand) : page;
  return {
    meta: [{ title }, { name: "robots", content: "noindex, nofollow" }],
  };
}

/** Builds home page metadata, including course title, description, and `Course` JSON-LD for `?mk=`. */
export function buildHomeHead({
  language,
  common,
  search,
  edition,
  course,
}: {
  language: Language;
  common?: Messages;
  search?: Record<string, unknown>;
  edition?: CurriculumEdition;
  course?: CurriculumCourse;
}) {
  const brand = brandName(common);
  if (!edition || !course) {
    const validKurikulum =
      edition && typeof search?.kurikulum === "string" && search.kurikulum === edition.curriculum.id
        ? search.kurikulum
        : undefined;
    return publicPageHead({
      pathname: "/",
      search: validKurikulum ? { kurikulum: validKurikulum } : undefined,
      title: formatMessage(common, seoDefaults.homeTitleKey),
      description: formatMessage(common, seoDefaults.homeDescriptionKey),
      common,
    });
  }

  const name = courseTitle(course, language);
  const code = course.code.trim();
  const editionLabel = edition.curriculum.edition;
  const credits = creditsFor(course);
  const courseById = new Map(edition.curriculum.all.map((entry) => [entry.id, entry]));
  const prerequisiteNames = [
    ...new Set(
      edition.relations
        .filter((relation) => relation.target === course.id)
        .map((relation) => courseById.get(relation.source))
        .filter((entry): entry is CurriculumCourse => entry !== undefined)
        .map((entry) => courseTitle(entry, language)),
    ),
  ];

  const pageLabel = code
    ? formatMessage(common, "{{code}} {{name}} (Curriculum {{edition}})", {
        code,
        name,
        edition: editionLabel,
      })
    : formatMessage(common, "{{name}} (Curriculum {{edition}})", {
        name,
        edition: editionLabel,
      });

  const description =
    credits !== null
      ? formatMessage(
          common,
          "Course details for {{code}} {{name}} in the {{edition}} UGM Computer Science curriculum: {{credits}} SKS, prerequisites, and syllabus.",
          { code: code || name, name: code ? name : "", edition: editionLabel, credits },
        )
          .replaceAll(/\s{2,}/g, " ")
          .trim()
      : formatMessage(
          common,
          "Course details for {{name}} in the {{edition}} UGM Computer Science curriculum: prerequisites and syllabus.",
          { name, edition: editionLabel },
        );

  const url = canonicalUrl("/", { kurikulum: edition.curriculum.id, mk: course.id });

  return publicPageHead({
    pathname: "/",
    search: { kurikulum: edition.curriculum.id, mk: course.id },
    title: pageTitle(pageLabel, brand),
    description,
    common,
    jsonLd: [
      buildCourseJsonLd({
        url,
        language,
        courseCode: code,
        name,
        description,
        numberOfCredits: credits,
        prerequisiteNames,
      }),
    ],
  });
}

export function homeBreadcrumb(common?: Messages): BreadcrumbItem {
  return { name: formatMessage(common, "Home"), url: canonicalUrl("/") };
}
