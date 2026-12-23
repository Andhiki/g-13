import type { Language } from "@g13/i18n";
import { siteOrigin } from "./site";

const websiteId = `${siteOrigin}/#website`;
const organizationId = `${siteOrigin}/#organization`;
const schemaContext = "https://schema.org";

export const publisherLinks = [
  "https://github.com/Andhiki/g-13",
  "https://www.omahti.web.id",
  "https://himakom.ugm.ac.id/",
] as const;

export type BreadcrumbItem = { name: string; url: string };
export type FaqItem = { question: string; answer: string };

/**
 * Serializes a JSON-LD object safely for inline `<script type="application/ld+json">`,
 * escaping `<` so embedded text can never close the script element.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll("<", String.raw`\u003c`);
}

export function jsonLdScript(data: unknown) {
  return { type: "application/ld+json", children: serializeJsonLd(data) };
}

/** Site-wide `WebSite`, `Organization`, and primary navigation graph rendered in the root head. */
export function buildSiteGraphJsonLd({
  siteName,
  description,
  language,
  navigation,
}: {
  siteName: string;
  description: string;
  language: Language;
  navigation?: readonly BreadcrumbItem[];
}) {
  return {
    "@context": schemaContext,
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "OmahTI & HIMAKOM UGM",
        url: `${siteOrigin}/`,
        logo: {
          "@type": "ImageObject",
          url: `${siteOrigin}/icon-512.png`,
          width: 512,
          height: 512,
        },
        sameAs: [...publisherLinks],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: `${siteOrigin}/`,
        name: siteName,
        alternateName: ["Everything CS UGM", "Semua tentang Ilkom UGM", "g-13"],
        description,
        inLanguage: language,
        publisher: { "@id": organizationId },
      },
      ...(navigation?.map((item) => ({
        "@type": "SiteNavigationElement",
        name: item.name,
        url: item.url,
      })) ?? []),
    ],
  };
}

/** `BreadcrumbList` for every non-home public page. */
export function buildBreadcrumbListJsonLd(items: readonly BreadcrumbItem[]) {
  return {
    "@context": schemaContext,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** `FAQPage` built from the exact questions and answers shown on `/faq`. */
export function buildFaqPageJsonLd({
  url,
  language,
  items,
}: {
  url: string;
  language: Language;
  items: readonly FaqItem[];
}) {
  return {
    "@context": schemaContext,
    "@type": "FAQPage",
    url,
    inLanguage: language,
    isPartOf: { "@id": websiteId },
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

/** `Course` schema for a selected `?mk=` course on the curriculum map. */
export function buildCourseJsonLd({
  url,
  language,
  courseCode,
  name,
  description,
  numberOfCredits,
  prerequisiteNames,
}: {
  url: string;
  language: Language;
  courseCode: string;
  name: string;
  description: string;
  numberOfCredits?: number | null;
  prerequisiteNames?: readonly string[];
}) {
  const course: Record<string, unknown> = {
    "@context": schemaContext,
    "@type": "Course",
    url,
    name,
    description,
    inLanguage: language,
    provider: {
      "@type": "CollegeOrUniversity",
      name: "Universitas Gadjah Mada",
      sameAs: "https://ugm.ac.id",
    },
  };
  if (courseCode.trim()) course.courseCode = courseCode.trim();
  if (typeof numberOfCredits === "number" && Number.isFinite(numberOfCredits)) {
    course.numberOfCredits = numberOfCredits;
  }
  const prerequisites = (prerequisiteNames ?? []).filter((value) => value.trim().length > 0);
  if (prerequisites.length > 0) course.coursePrerequisites = prerequisites;
  return course;
}

/** `CollectionPage` schema for the exam archive and its course folders. */
export function buildCollectionPageJsonLd({
  url,
  language,
  name,
  description,
  numberOfItems,
}: {
  url: string;
  language: Language;
  name: string;
  description: string;
  numberOfItems?: number;
}) {
  const page: Record<string, unknown> = {
    "@context": schemaContext,
    "@type": "CollectionPage",
    url,
    name,
    description,
    inLanguage: language,
    isPartOf: { "@id": websiteId },
  };
  if (typeof numberOfItems === "number" && Number.isFinite(numberOfItems) && numberOfItems >= 0) {
    page.mainEntity = {
      "@type": "ItemList",
      numberOfItems,
    };
  }
  return page;
}
