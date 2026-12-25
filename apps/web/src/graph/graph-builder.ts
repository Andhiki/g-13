import type { CurriculumCourse, PrerequisiteRelation } from "@g13/domain/curricula";
import type { CSSProperties } from "react";
import type { Edge } from "@xyflow/react";
import { isCore } from "@/courses/course-utils";
import { LANE_STEP } from "./model";
import type { CourseNodeData, LaneNodeData, MapCourseState, MapNode } from "./model";

export type CourseNode = Extract<MapNode, { type: "course" }>;
export type LaneNode = Extract<MapNode, { type: "lane" }>;

function courseSelectionState(
  courseId: string,
  selectedId: string | null,
  incoming: string[],
  outgoing: string[],
): MapCourseState {
  if (!selectedId) return null;
  if (courseId === selectedId) return "selected";
  if (outgoing.includes(selectedId)) return "prerequisite";
  if (incoming.includes(selectedId)) return "dependent";
  return "unrelated";
}

/** Filters out prerequisites that fall in the same semester as their target course. */
export function crossSemesterRelations(
  relations: readonly PrerequisiteRelation[],
  semesters: ReadonlyMap<string, number | null>,
): readonly PrerequisiteRelation[] {
  return relations.filter(({ source, target }) => {
    const sourceSemester = semesters.get(source);
    const targetSemester = semesters.get(target);
    return (
      sourceSemester === undefined ||
      sourceSemester === null ||
      targetSemester === undefined ||
      targetSemester === null ||
      sourceSemester !== targetSemester
    );
  });
}

export function createLaneNode(options: {
  id: string;
  title: string;
  position: { x: number; y: number };
  active?: boolean;
  style?: CSSProperties;
  className?: string;
  zIndex?: number;
  locked?: boolean;
}): LaneNode {
  const data: LaneNodeData = {
    kind: "lane",
    title: options.title,
    active: options.active ?? false,
  };
  return {
    id: options.id,
    type: "lane",
    position: options.position,
    ...(options.style ? { style: options.style } : null),
    ...(options.className ? { className: options.className } : null),
    ...(options.zIndex !== undefined ? { zIndex: options.zIndex } : null),
    data,
    selectable: false,
    ...(options.locked ? { draggable: false, connectable: false } : null),
  };
}

/** Updates a course node's focus state, click handler, and optional focused position. */
export function withCourseFocus(
  node: CourseNode,
  selectedId: string | null,
  choose: (id: string) => void,
  position?: { x: number; y: number },
): CourseNode {
  return {
    ...node,
    ...(position ? { position } : null),
    data: {
      ...node.data,
      choose,
      state: courseSelectionState(node.id, selectedId, node.data.incoming, node.data.outgoing),
    },
  };
}

/** Positions direct prerequisites to the left of `center` and dependents to the right, sorted by vertical position. */
export function focusNeighborPositions(
  center: { x: number; y: number },
  incoming: readonly string[],
  outgoing: readonly string[],
  yOf: (id: string) => number,
  rowStep = 120,
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  for (const [offset, ids] of [
    [-LANE_STEP, incoming],
    [LANE_STEP, outgoing],
  ] as const) {
    const sorted = [...ids].sort((left, right) => yOf(left) - yOf(right));
    sorted.forEach((id, index) => {
      positions.set(id, {
        x: center.x + offset,
        y: center.y + (index - (sorted.length - 1) / 2) * rowStep,
      });
    });
  }
  return positions;
}

export type CoursePlacement = {
  course: CurriculumCourse;
  position: { x: number; y: number };
  className?: string;
};

export function buildCourseGraph(options: {
  placements: CoursePlacement[];
  relations: readonly PrerequisiteRelation[];
  selectedId: string | null;
  choose: (id: string) => void;
  sortNeighborsByY?: boolean;
  coreIds?: ReadonlySet<string>;
  edgeType?: "default" | "routed";
  edgeStyle?: (relation: PrerequisiteRelation) => CSSProperties;
  edgeZIndex?: (relation: PrerequisiteRelation) => number;
}): { nodes: CourseNode[]; edges: Edge[] } {
  const { placements, relations, selectedId, choose } = options;
  const positions = new Map<string, (typeof placements)[number]["position"]>(
    placements.map(({ course, position }) => [course.id, position]),
  );
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const relation of relations) {
    outgoing.set(relation.source, [...(outgoing.get(relation.source) ?? []), relation.target]);
    incoming.set(relation.target, [...(incoming.get(relation.target) ?? []), relation.source]);
  }
  const byVerticalPosition = (left: string, right: string) =>
    (positions.get(left)?.y ?? 0) - (positions.get(right)?.y ?? 0);

  const nodes: CourseNode[] = placements.map(({ course, position, className }) => {
    const courseIncoming = incoming.get(course.id) ?? [];
    const courseOutgoing = outgoing.get(course.id) ?? [];
    if (options.sortNeighborsByY) {
      courseIncoming.sort(byVerticalPosition);
      courseOutgoing.sort(byVerticalPosition);
    }
    const data: CourseNodeData = {
      kind: "course",
      course,
      state: courseSelectionState(course.id, selectedId, courseIncoming, courseOutgoing),
      incoming: courseIncoming,
      outgoing: courseOutgoing,
      choose,
    };
    return {
      id: course.id,
      type: "course",
      position,
      data,
      className: className ?? "pointer-events-auto!",
      zIndex: 2,
    };
  });

  const coreIds =
    options.coreIds ??
    new Set(placements.filter(({ course }) => isCore(course)).map(({ course }) => course.id));
  const edgeType = options.edgeType ?? "routed";
  const edges: Edge[] = relations.map((relation) => ({
    id: `${relation.source}->${relation.target}`,
    type: edgeType,
    source: relation.source,
    target: relation.target,
    sourceHandle: "out",
    targetHandle: "in",
    data: {
      optional: !coreIds.has(relation.source) || !coreIds.has(relation.target),
    },
    ...(options.edgeStyle ? { style: options.edgeStyle(relation) } : null),
    ...(options.edgeZIndex ? { zIndex: options.edgeZIndex(relation) } : null),
  }));

  return { nodes, edges };
}

export function semesterShortcuts(lastSemester: number, onNavigate: (semester: number) => void) {
  return Object.fromEntries(
    Array.from({ length: Math.min(lastSemester, 8) }, (_, index) => [
      String(index + 1),
      { run: () => onNavigate(index + 1), description: "Go to semester {{v0}}" },
    ]),
  );
}
