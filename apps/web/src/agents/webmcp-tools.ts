import type {
  CurriculumCourse,
  CurriculumEdition,
  PrerequisiteRelation,
} from "@g13/domain/curricula";
import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import {
  courseLabels,
  creditsFor,
  searchCourses,
  requirementText,
  semesterLabel,
} from "@/courses/course-utils";
import { courseDetailsQuery, curriculumCatalogQuery, expandCatalog } from "@/curriculum/queries";
import { browseArchive, loadExamCourse, paperLinks } from "@/routes/_public/exam/-shared/archive";
import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import { buildRoadmapToolUrl } from "./roadmap-url";
import { canonicalUrl } from "@/seo/site";
import { webMcpToolSchemas } from "./webmcp-schemas";
import type { WebMcpToolDefinition } from "./webmcp.d";

async function loadEdition(
  queryClient: QueryClient,
  requestedId: unknown,
): Promise<
  | { edition: CurriculumEdition; error?: undefined }
  | { edition?: undefined; error: { error: string; availableCurricula: string[] } }
> {
  const catalog = expandCatalog(await queryClient.ensureQueryData(curriculumCatalogQuery()));
  const trimmed = typeof requestedId === "string" ? requestedId.trim() : "";
  const edition = trimmed
    ? catalog.find((entry) => entry.curriculum.id === trimmed)
    : catalog.at(-1);
  if (!edition) {
    return {
      error: {
        error: `Unknown curriculum edition '${String(requestedId)}'.`,
        availableCurricula: catalog.map((item) => item.curriculum.id),
      },
    };
  }
  return { edition };
}

function summarizeCourse(curriculumId: string, course: CurriculumCourse) {
  return {
    id: course.id,
    code: course.code,
    title: course.title,
    englishTitle: course.englishTitle,
    credits: creditsFor(course),
    semester: semesterLabel(course),
    categories: courseLabels(course),
    url: canonicalUrl("/", { kurikulum: curriculumId, mk: course.id }),
  };
}

function mapRelations(
  relations: readonly PrerequisiteRelation[],
  courseById: ReadonlyMap<string, CurriculumCourse>,
  matchKey: "source" | "target",
  courseId: string,
) {
  const relatedKey = matchKey === "target" ? "source" : "target";
  return relations.flatMap((relation) => {
    if (relation[matchKey] !== courseId) return [];
    const relatedId = relation[relatedKey];
    const related = courseById.get(relatedId);
    return [
      {
        id: relatedId,
        code: related?.code ?? null,
        title: related?.title ?? relatedId,
        timing: relation.timing,
      },
    ];
  });
}

function defineTool(name: string, execute: WebMcpToolDefinition["execute"]): WebMcpToolDefinition {
  const schema = webMcpToolSchemas.find((entry) => entry.name === name);
  if (!schema) throw new Error(`Unknown WebMCP tool schema: ${name}`);
  return {
    name: schema.name,
    description: schema.description,
    inputSchema: schema.inputSchema,
    annotations: { readOnlyHint: schema.readOnlyHint },
    execute,
  };
}

function buildSearchCoursesTool(queryClient: QueryClient): WebMcpToolDefinition {
  return defineTool("search_courses", async (input) => {
    const query = typeof input.query === "string" ? input.query.trim() : "";
    if (!query) return { error: "Parameter 'query' must be a non-empty string." };
    const limit =
      typeof input.limit === "number" && Number.isFinite(input.limit)
        ? Math.min(50, Math.max(1, Math.trunc(input.limit)))
        : 15;
    const loaded = await loadEdition(queryClient, input.curriculum);
    if (!loaded.edition) return loaded.error;
    const { edition } = loaded;
    const matched = searchCourses(edition.curriculum.all, query);
    return {
      curriculum: edition.curriculum.id,
      edition: edition.curriculum.edition,
      totalMatches: matched.length,
      courses: matched
        .slice(0, limit)
        .map((course) => summarizeCourse(edition.curriculum.id, course)),
    };
  });
}

function buildGetCourseTool(queryClient: QueryClient): WebMcpToolDefinition {
  return defineTool("get_course", async (input) => {
    const courseId = typeof input.courseId === "string" ? input.courseId.trim() : "";
    if (!courseId) return { error: "Parameter 'courseId' must be a non-empty string." };
    const loaded = await loadEdition(queryClient, input.curriculum);
    if (!loaded.edition) return loaded.error;
    const { edition } = loaded;
    const courseById = new Map(edition.curriculum.all.map((item) => [item.id, item]));
    const course = edition.curriculum.all.find(
      (item) => item.id === courseId || item.code.toLowerCase() === courseId.toLowerCase(),
    );
    if (!course) {
      return {
        error: `Course '${courseId}' not found in curriculum '${edition.curriculum.id}'.`,
      };
    }

    let syllabusSummary: string | null;
    try {
      const details = await queryClient.ensureQueryData(
        courseDetailsQuery(
          CurriculumId.make(edition.curriculum.id),
          CurriculumCourseId.make(course.id),
        ),
      );
      syllabusSummary = details.syllabus?.description ?? null;
    } catch {
      syllabusSummary = null;
    }

    return {
      curriculum: edition.curriculum.id,
      ...summarizeCourse(edition.curriculum.id, course),
      placements: course.placements.map((placement) => ({
        section: placement.section,
        label: placement.label,
        group: placement.group,
        semester: placement.semester,
        credits: placement.credits,
        prerequisiteRaw: placement.prerequisiteRaw,
      })),
      prerequisiteText: requirementText(course),
      prerequisites: mapRelations(edition.relations, courseById, "target", course.id),
      unlocks: mapRelations(edition.relations, courseById, "source", course.id),
      syllabusSummary,
    };
  });
}

function buildFindExamPapersTool(): WebMcpToolDefinition {
  return defineTool("find_exam_papers", async (input) => {
    const rawCourse = typeof input.course === "string" ? input.course.trim() : "";
    if (!rawCourse) return { error: "Parameter 'course' must be a non-empty string." };
    const requestedYear =
      typeof input.year === "string" && input.year.trim() ? input.year.trim() : undefined;

    const direct = examCourses.find((entry) => entry.id === rawCourse);
    const matchesList = direct
      ? [{ id: direct.id, name: direct.name }]
      : browseArchive({ location: [], query: rawCourse, catalog: examCourses })
          .entries.filter((entry) => entry.kind === "folder")
          .slice(0, 10)
          .map((entry) => ({ id: entry.id, name: entry.name }));

    if (matchesList.length === 0) {
      return { query: rawCourse, courses: [] };
    }

    const topMatch = matchesList[0];
    const loaded = await loadExamCourse(topMatch.id, examCourses);
    const years = loaded
      ? loaded.years
          .filter((year) => !requestedYear || year.name === requestedYear)
          .map((year) => ({
            year: year.name,
            papers: year.papers.map((paper) => ({
              id: paper.id,
              name: paper.name,
              exam: paper.exam,
              ...paperLinks(paper),
            })),
          }))
      : [];

    return {
      query: rawCourse,
      selectedCourse: {
        id: topMatch.id,
        name: topMatch.name,
        url: canonicalUrl("/exam", { course: topMatch.id }),
        years,
      },
      otherMatches: matchesList.slice(1).map((match) => ({
        ...match,
        url: canonicalUrl("/exam", { course: match.id }),
      })),
    };
  });
}

function buildOpenRoadmapTool(router: AnyRouter): WebMcpToolDefinition {
  return defineTool("open_roadmap", async (input) => {
    const { search, url } = buildRoadmapToolUrl(input);
    await router.navigate({ to: "/roadmap", search });
    return { navigatedTo: "/roadmap", url };
  });
}

export function createWebMcpTools({
  queryClient,
  router,
}: {
  queryClient: QueryClient;
  router: AnyRouter;
}): WebMcpToolDefinition[] {
  return [
    buildSearchCoursesTool(queryClient),
    buildGetCourseTool(queryClient),
    buildFindExamPapersTool(),
    buildOpenRoadmapTool(router),
  ];
}
