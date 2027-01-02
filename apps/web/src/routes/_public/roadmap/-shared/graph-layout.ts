import type { Language } from "@g13/i18n";
import type { Node } from "@xyflow/react";
import { buildCourseGraph, createLaneNode, crossSemesterRelations } from "@/graph/graph-builder";
import type { CoursePlacement } from "@/graph/graph-builder";
import { LANE_X, LANE_STEP } from "@/graph/model";
import type { MapNode } from "@/graph/model";
import { roadmapSemesters } from "./semesters";
import type { Activity, Roadmap } from "./planner";

export type ActivityNode = Node<{ activities: Activity[] }, "activity">;
export type TitleNode = Node<{ title: string; summary: string }, "title">;
export type RoadmapNode = MapNode | ActivityNode | TitleNode;

function buildRoadmapGraph({
  plan,
  target,
  current,
  summary,
  text,
}: {
  plan: Roadmap;
  target: number;
  /** The student's current semester; absent for a plan from semester 1. */
  current?: number;
  summary: string;
  text: (key: string, values?: Record<string, unknown>) => string;
}) {
  const semesters = roadmapSemesters({ plan, target, current, text });
  const nodes: RoadmapNode[] = [
    {
      id: "roadmap-title",
      type: "title",
      position: { x: LANE_X + 12, y: 12 },
      data: { title: text("Personal Roadmap"), summary },
      selectable: false,
    },
  ];
  const ids = new Set(plan.courses.map((x) => x.course.id));
  const semesterOf = new Map<string, number>(
    plan.courses.map((item) => [item.course.id, item.semester]),
  );
  const relations = crossSemesterRelations(
    plan.relations.filter((x) => ids.has(x.source) && ids.has(x.target)),
    semesterOf,
  );
  const placements: CoursePlacement[] = [];
  const activityNodes: ActivityNode[] = [];
  for (const { semester, courses, activities, credits, suffix } of semesters) {
    const x = LANE_X + (semester - 1) * LANE_STEP;
    nodes.push(
      createLaneNode({
        id: `semester-${semester}`,
        title: text("roadmapSemester", {
          semester,
          credits,
          suffix,
        }),
        position: { x, y: 292 },
        style: { width: 270, height: 40 },
        active: semester === target || semester === current,
      }),
    );
    courses.forEach((item, index) => {
      placements.push({
        course: item.course,
        semester,
        position: { x: x + 12, y: 348 + index * 120 },
        className: `pointer-events-auto! roadmap-${item.kind} semester-${semester}`,
      });
    });
    // One node per semester so the cards stack by their real heights.
    if (activities.length > 0) {
      activityNodes.push({
        id: `activities-${semester}`,
        type: "activity",
        position: { x: x + 12, y: 348 + courses.length * 120 },
        data: { activities },
        className: `semester-${semester}`,
        zIndex: 2,
      });
    }
  }
  const { nodes: courseNodes, edges } = buildCourseGraph({
    placements,
    relations,
    selectedId: null,
    choose: () => {},
  });
  nodes.push(...courseNodes, ...activityNodes);
  for (const edge of edges) {
    edge.className = `semester-${semesterOf.get(edge.source)} semester-${semesterOf.get(edge.target)}`;
  }
  return { nodes, edges, semesters: semesters.map(({ semester }) => semester) };
}

const graphs = new WeakMap<Roadmap, Map<string, ReturnType<typeof buildRoadmapGraph>>>();

export function getRoadmapGraph(
  input: Parameters<typeof buildRoadmapGraph>[0],
  language: Language,
) {
  let prepared = graphs.get(input.plan);
  if (!prepared) {
    prepared = new Map();
    graphs.set(input.plan, prepared);
  }
  const key = JSON.stringify([language, input.target, input.summary]);
  let graph = prepared.get(key);
  if (!graph) {
    graph = buildRoadmapGraph(input);
    prepared.set(key, graph);
  }
  return graph;
}
