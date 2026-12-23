export type WebMcpToolSchema = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnlyHint: boolean;
};

/**
 * Pure JSON Schema definitions for CS UGM's imperative WebMCP tools.
 * Shared between runtime registration and the ARD manifest.
 */
export const webMcpToolSchemas: readonly WebMcpToolSchema[] = [
  {
    name: "search_courses",
    description:
      "Search UGM Computer Science courses by title, English title, code, group, or prerequisite text across the 2021 and 2026 curricula.",
    readOnlyHint: true,
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Search term matching course title, code, specialization group, or prerequisite.",
        },
        curriculum: {
          type: "string",
          description:
            'Curriculum edition id (for example "2026" or "2021"). Defaults to the latest edition.',
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description: "Maximum number of matching courses to return (default 15).",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_course",
    description:
      "Get details, credits, semesters, category, placements, syllabus summary, prerequisites, and dependent courses for a UGM Computer Science course.",
    readOnlyHint: true,
    inputSchema: {
      type: "object",
      properties: {
        courseId: {
          type: "string",
          description:
            "Course identifier within the curriculum edition (returned by search_courses).",
        },
        curriculum: {
          type: "string",
          description:
            'Curriculum edition id (for example "2026" or "2021"). Defaults to the latest edition.',
        },
      },
      required: ["courseId"],
      additionalProperties: false,
    },
  },
  {
    name: "find_exam_papers",
    description:
      "Search the Himakom UGM past exam archive by course name or slug and return available exam years and paper links (UTS/UAS).",
    readOnlyHint: true,
    inputSchema: {
      type: "object",
      properties: {
        course: {
          type: "string",
          description:
            'Course name, alias (for example "basdat"), or exam course id to search for.',
        },
        year: {
          type: "string",
          description: 'Optional academic year folder name to filter papers (for example "2023").',
        },
      },
      required: ["course"],
      additionalProperties: false,
    },
  },
  {
    name: "open_roadmap",
    description:
      "Navigate to the interactive CS UGM study roadmap planner with optional curriculum, specialization, IUP, internship, and graduation parameters.",
    readOnlyHint: false,
    inputSchema: {
      type: "object",
      properties: {
        kurikulum: {
          type: "string",
          description: 'Curriculum edition id (for example "2026" or "2021").',
        },
        minat: {
          type: "string",
          description: "Specialization or laboratory interest value.",
        },
        iup: {
          type: "string",
          enum: ["ya", "tidak"],
          description: "Whether the student is in the International Undergraduate Program (IUP).",
        },
        paparan: {
          type: "string",
          description: 'International exposure option (when iup is "ya").',
        },
        magang: {
          type: "string",
          enum: ["ya", "tidak"],
          description: "Whether the student plans to take an optional internship.",
        },
        durasi: {
          type: "string",
          description: 'Optional internship duration tier (when magang is "ya").',
        },
        lulus: {
          type: "integer",
          enum: [7, 8],
          description: "Target graduation semester (7 or 8).",
        },
        semesterPaparan: {
          type: "integer",
          enum: [6, 7],
          description: "Semester planned for international exposure (6 or 7).",
        },
      },
      additionalProperties: false,
    },
  },
];
