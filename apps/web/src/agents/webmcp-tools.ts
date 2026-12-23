import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import {
  courseLabels,
  creditsFor,
  matches,
  requirementText,
  semesterLabel,
} from "@/courses/course-utils";
import { courseDetailsQuery, curriculumCatalogQuery, expandCatalog } from "@/curriculum/queries";
import { browseArchive, loadExamCourse, paperLinks } from "@/routes/_public/exam/-shared/archive";
import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import { validateRoadmapSearch } from "@/routes/_public/roadmap/-shared/search";
import { canonicalUrl } from "@/seo/site";
import { webMcpToolSchemas } from "./webmcp-schemas";
import type { WebMcpModelContext, WebMcpToolDefinition } from "./webmcp.d";

function resolveEdition(
  catalog: readonly CurriculumEdition[],
  requestedId: unknown,
): CurriculumEdition | undefined {
  if (typeof requestedId === "string" && requestedId.trim()) {
    return catalog.find((edition) => edition.curriculum.id === requestedId.trim());
  }
  return catalog.at(-1);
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

function getSchema(name: string) {
  const schema = webMcpToolSchemas.find((entry) => entry.name === name);
  if (!schema) throw new Error(`Unknown WebMCP tool schema: ${name}`);
  return schema;
}

export function getWebMcpModelContext(): WebMcpModelContext | null {
  if (
    typeof document !== "undefined" &&
    typeof document.modelContext?.registerTool === "function"
  ) {
    return document.modelContext;
  }
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.modelContext?.registerTool === "function"
  ) {
    return navigator.modelContext;
  }
  return null;
}

function buildSearchCoursesTool(queryClient: QueryClient): WebMcpToolDefinition {
  const schema = getSchema("search_courses");
  return {
    name: schema.name,
    description: schema.description,
    inputSchema: schema.inputSchema,
    annotations: { readOnlyHint: schema.readOnlyHint },
    execute: async (input) => {
      const query = typeof input.query === "string" ? input.query.trim() : "";
      if (!query) return { error: "Parameter 'query' must be a non-empty string." };
      const limit =
        typeof input.limit === "number" && Number.isFinite(input.limit)
          ? Math.min(50, Math.max(1, Math.trunc(input.limit)))
          : 15;
      const catalog = expandCatalog(await queryClient.ensureQueryData(curriculumCatalogQuery()));
      const edition = resolveEdition(catalog, input.curriculum);
      if (!edition) {
        return {
          error: `Unknown curriculum edition '${String(input.curriculum)}'.`,
          availableCurricula: catalog.map((item) => item.curriculum.id),
        };
      }
      const matched = edition.curriculum.all.filter((course) => matches(course, query));
      return {
        curriculum: edition.curriculum.id,
        edition: edition.curriculum.edition,
        totalMatches: matched.length,
        courses: matched
          .slice(0, limit)
          .map((course) => summarizeCourse(edition.curriculum.id, course)),
      };
    },
  };
}

function buildGetCourseTool(queryClient: QueryClient): WebMcpToolDefinition {
  const schema = getSchema("get_course");
  return {
    name: schema.name,
    description: schema.description,
    inputSchema: schema.inputSchema,
    annotations: { readOnlyHint: schema.readOnlyHint },
    execute: async (input) => {
      const courseId = typeof input.courseId === "string" ? input.courseId.trim() : "";
      if (!courseId) return { error: "Parameter 'courseId' must be a non-empty string." };
      const catalog = expandCatalog(await queryClient.ensureQueryData(curriculumCatalogQuery()));
      const edition = resolveEdition(catalog, input.curriculum);
      if (!edition) {
        return {
          error: `Unknown curriculum edition '${String(input.curriculum)}'.`,
          availableCurricula: catalog.map((item) => item.curriculum.id),
        };
      }
      const courseById = new Map(edition.curriculum.all.map((item) => [item.id, item]));
      const course = edition.curriculum.all.find(
        (item) => item.id === courseId || item.code.toLowerCase() === courseId.toLowerCase(),
      );
      if (!course) {
        return {
          error: `Course '${courseId}' not found in curriculum '${edition.curriculum.id}'.`,
        };
      }

      const prerequisites = edition.relations
        .filter((relation) => relation.target === course.id)
        .map((relation) => {
          const source = courseById.get(relation.source);
          return {
            id: relation.source,
            code: source?.code ?? null,
            title: source?.title ?? relation.source,
            timing: relation.timing,
          };
        });
      const unlocks = edition.relations
        .filter((relation) => relation.source === course.id)
        .map((relation) => {
          const target = courseById.get(relation.target);
          return {
            id: relation.target,
            code: target?.code ?? null,
            title: target?.title ?? relation.target,
            timing: relation.timing,
          };
        });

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
        prerequisites,
        unlocks,
        syllabusSummary,
      };
    },
  };
}

function buildFindExamPapersTool(): WebMcpToolDefinition {
  const schema = getSchema("find_exam_papers");
  return {
    name: schema.name,
    description: schema.description,
    inputSchema: schema.inputSchema,
    annotations: { readOnlyHint: schema.readOnlyHint },
    execute: async (input) => {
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
    },
  };
}

function buildOpenRoadmapTool(router: AnyRouter): WebMcpToolDefinition {
  const schema = getSchema("open_roadmap");
  return {
    name: schema.name,
    description: schema.description,
    inputSchema: schema.inputSchema,
    annotations: { readOnlyHint: schema.readOnlyHint },
    execute: async (input) => {
      const search = validateRoadmapSearch(input);
      await router.navigate({
        to: "/roadmap",
        search,
      });
      return {
        navigatedTo: "/roadmap",
        url: canonicalUrl("/roadmap", {
          kurikulum: search.kurikulum,
          minat: search.minat,
          iup: search.iup,
          paparan: search.paparan,
          magang: search.magang,
          durasi: search.durasi,
          lulus: String(search.lulus),
          semesterPaparan: String(search.semesterPaparan),
        }),
      };
    },
  };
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
