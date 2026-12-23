import { validateRoadmapSearch } from "@/routes/_public/roadmap/-shared/search";
import { stringifyRouterSearch } from "@/search";
import { siteOrigin } from "@/seo/site";

/** Builds the shareable `/roadmap` URL returned by the `open_roadmap` WebMCP tool. */
export function buildRoadmapToolUrl(input: Record<string, unknown>): {
  search: ReturnType<typeof validateRoadmapSearch>;
  url: string;
} {
  const search = validateRoadmapSearch(input);
  const isDefaultEmpty = !search.kurikulum && search.lulus === 8 && search.semesterPaparan === 6;
  const query = isDefaultEmpty ? "" : stringifyRouterSearch(search);
  return { search, url: `${siteOrigin}/roadmap${query}` };
}
