import { canonicalUrl, siteOrigin } from "@/seo/site";
import { webMcpToolSchemas } from "./webmcp-schemas";

const ardManifestPath = "/.well-known/ai-catalog.json";
export const ardLinkHeader = `<${ardManifestPath}>; rel="ai-catalog"`;

const ardCacheHeaders = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "CDN-Cache-Control": "max-age=86400, stale-if-error=86400",
  Link: ardLinkHeader,
};

/**
 * Agentic Resource Discovery (ARD) v0.91 manifest describing CS UGM's public
 * LLM documents, machine-readable endpoints, sitemap, and WebMCP tools.
 *
 * Served identically at `/.well-known/ai-catalog.json` and `/.well-known/ard.json`.
 */
export function buildArdManifest() {
  const hostPublisher = new URL(siteOrigin).hostname;
  return {
    specVersion: "0.91",
    host: {
      displayName: "CS UGM — Everything CS UGM",
      identifier: siteOrigin,
      documentationUrl: canonicalUrl("/llms.txt"),
    },
    entries: [
      {
        identifier: `urn:air:${hostPublisher}:llms-txt`,
        displayName: "CS UGM llms.txt",
        type: "application/markdown",
        url: canonicalUrl("/llms.txt"),
        description:
          "Concise Markdown guide to CS UGM (UGM Computer Science): curricula, prerequisites, study roadmap planner, exam archive, FAQ, lecturer reviews, and alumni.",
        tags: ["documentation", "llms-txt", "ugm", "computer-science"],
        representativeQueries: [
          "What is CS UGM and what guides are available?",
          "Where can I find UGM Computer Science curriculum and exam resources?",
          "Give me an overview of the unofficial UGM Ilkom student guide.",
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:llms-full-txt`,
        displayName: "CS UGM Full Reference (llms-full.txt)",
        type: "application/markdown",
        url: canonicalUrl("/llms-full.txt"),
        description:
          "Complete Markdown export of every UGM Computer Science curriculum edition with course codes, credits, semesters, categories, prerequisites, full FAQ, and exam archive index.",
        tags: ["curriculum", "prerequisites", "faq", "exams", "llms-full-txt"],
        representativeQueries: [
          "List all courses and prerequisites in the UGM Computer Science 2026 curriculum.",
          "What are the graduation SKS requirements and thesis stages for CS UGM?",
          "Which years of past exam papers are available for Basis Data?",
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:curriculum-api`,
        displayName: "CS UGM Curriculum Catalog API",
        type: "application/json",
        url: canonicalUrl("/api/curriculum"),
        description:
          "Public read-only JSON endpoint returning all curriculum editions, course placements, academic planning rules, and prerequisite graph edges.",
        capabilities: ["curriculum_catalog", "prerequisite_graph", "academic_rules"],
        tags: ["api", "json", "curriculum", "prerequisites"],
        representativeQueries: [
          "Fetch the structured JSON catalog of UGM CS 2021 and 2026 curricula.",
          "Get prerequisite graph relations for Computer Science courses at UGM.",
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:alumni-api`,
        displayName: "CS UGM Alumni Directory API",
        type: "application/json",
        url: canonicalUrl("/api/alumni"),
        description:
          "Public read-only JSON endpoint returning the CS UGM alumni directory entries.",
        capabilities: ["alumni_directory"],
        tags: ["api", "json", "alumni"],
        representativeQueries: [
          "Where do UGM Computer Science alumni work?",
          "Fetch the CS UGM alumni directory JSON data.",
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:sitemap`,
        displayName: "CS UGM XML Sitemap",
        type: "application/xml",
        url: canonicalUrl("/sitemap.xml"),
        description:
          "XML sitemap enumerating public pages, curriculum course detail URLs, exam archive course pages, and lecturer review profiles.",
        tags: ["sitemap", "xml", "urls"],
        representativeQueries: [
          "List all indexable canonical URLs on CS UGM.",
          "Find deep links for CS UGM courses and exam archive pages.",
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:webmcp-tools`,
        displayName: "CS UGM WebMCP Tools",
        type: "application/mcp-server-card+json",
        description:
          "Browser-native WebMCP tools exposed on CS UGM pages for searching courses, inspecting course details and prerequisites, finding past exam papers, and opening the study roadmap planner.",
        capabilities: webMcpToolSchemas.map((tool) => tool.name),
        tags: ["webmcp", "tools", "search", "roadmap", "exams"],
        representativeQueries: [
          "Search UGM Computer Science courses by keyword, code, or prerequisite.",
          "Look up prerequisites and credits for a specific CS UGM course.",
          "Find past UTS and UAS exam papers for a UGM CS course.",
          "Open the UGM CS study roadmap planner with my preferences.",
        ],
        data: {
          name: "cs-ugm-webmcp",
          description:
            "Interactive WebMCP tools registered via document.modelContext / navigator.modelContext on public CS UGM pages.",
          url: canonicalUrl("/"),
          tools: webMcpToolSchemas.map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema,
          })),
        },
      },
    ],
  };
}

/** The manifest response both well-known URLs serve. */
export function ardResponse() {
  return Response.json(buildArdManifest(), {
    headers: {
      ...ardCacheHeaders,
      "Content-Type": "application/ai-catalog+json; charset=utf-8",
    },
  });
}
