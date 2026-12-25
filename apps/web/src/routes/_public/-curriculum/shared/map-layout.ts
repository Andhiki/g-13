import type { Curriculum, CurriculumCourse, PrerequisiteRelation } from "@g13/domain/curricula";
import { assignedCoreSemester, isCore } from "@/courses/course-utils";
import {
  buildCourseGraph,
  createLaneNode,
  crossSemesterRelations,
  focusNeighborPositions,
} from "@/graph/graph-builder";
import { LANE_X, LANE_STEP, LANE_WIDTH } from "@/graph/model";
import type { MapNode } from "@/graph/model";

// One collator for every sort: `localeCompare` with a locale is slow on phones.
const { compare: compareNames } = new Intl.Collator("id");
const CHOICE_COLUMNS = 8;
const CHOICE_ROWS = 6;
const ROW_STEP = 120;
const COURSE_X_OFFSET = 12;
const COURSE_Y_START = 156;

function swapCloserPairs(
  courses: CurriculumCourse[],
  rows: Map<string, number>,
  distance: (id: string, row: number) => number,
) {
  let improved = false;
  for (let a = 0; a < courses.length; a++) {
    for (let b = a + 1; b < courses.length; b++) {
      const first = courses[a],
        second = courses[b];
      if (first.id.startsWith("2021-slot-") !== second.id.startsWith("2021-slot-")) continue;
      if (
        distance(first.id, b) + distance(second.id, a) >=
        distance(first.id, a) + distance(second.id, b)
      ) {
        continue;
      }
      courses[a] = second;
      courses[b] = first;
      rows.set(first.id, b);
      rows.set(second.id, a);
      improved = true;
    }
  }
  return improved;
}

function shortenConnections(
  semesters: Map<number, CurriculumCourse[]>,
  relations: readonly PrerequisiteRelation[],
) {
  const rows = new Map<string, number>();
  for (const courses of semesters.values()) {
    courses.forEach((course, row) => rows.set(course.id, row));
  }
  const neighbors = new Map<string, string[]>();
  for (const { source, target } of relations) {
    if (!rows.has(source) || !rows.has(target)) continue;
    neighbors.set(source, [...(neighbors.get(source) ?? []), target]);
    neighbors.set(target, [...(neighbors.get(target) ?? []), source]);
  }
  for (const courses of semesters.values()) {
    courses.sort(
      (a, b) =>
        Number(a.id.startsWith("2021-slot-")) - Number(b.id.startsWith("2021-slot-")) ||
        Number(neighbors.has(b.id)) - Number(neighbors.has(a.id)),
    );
    courses.forEach((course, row) => rows.set(course.id, row));
  }
  const distance = (id: string, row: number) =>
    (neighbors.get(id) ?? []).reduce(
      (sum, neighbor) => sum + Math.abs(row - (rows.get(neighbor) ?? row)),
      0,
    );
  let improved = true;
  while (improved) {
    improved = false;
    for (const courses of semesters.values()) {
      if (swapCloserPairs(courses, rows, distance)) improved = true;
    }
  }
}

export function createMapLayout(data: Curriculum, relations: readonly PrerequisiteRelation[]) {
  const graphRelations = crossSemesterRelations(
    relations,
    new Map(data.all.map((course) => [course.id, assignedCoreSemester(course)])),
  );
  const lastSemester = Math.max(1, ...data.core.map((course) => assignedCoreSemester(course) ?? 0));
  const layoutCore = new Map<number, CurriculumCourse[]>();
  for (let term = 1; term <= lastSemester; term += 1) {
    const courses = data.all
      .filter((course) => assignedCoreSemester(course) === term)
      .sort((a, b) => compareNames(a.title, b.title));
    layoutCore.set(term, courses);
  }
  shortenConnections(layoutCore, graphRelations);
  const choiceGroups = new Map<string, CurriculumCourse[]>();
  // A required course without a semester has no lane, so it gets a group of its own.
  for (const course of data.all.filter((course) => assignedCoreSemester(course) === null)) {
    const group = isCore(course)
      ? "Semester unspecified"
      : (course.placements.find((item) => item.section !== "core" && item.group.trim())?.group ??
        "Miscellaneous");
    const grouped = choiceGroups.get(group) ?? [];
    grouped.push(course);
    choiceGroups.set(group, grouped);
  }
  const groupPriority = (group: string, courses: readonly CurriculumCourse[]) =>
    group.includes("MBKM") ? (courses.length > (CHOICE_COLUMNS - 1) * CHOICE_ROWS ? 2 : 1) : 0;
  const groups = [...choiceGroups].sort(
    ([a, aCourses], [b, bCourses]) =>
      groupPriority(a, aCourses) - groupPriority(b, bCourses) ||
      (a === "Miscellaneous" ? 1 : b === "Miscellaneous" ? -1 : compareNames(a, b)),
  );
  const choiceStartY =
    COURSE_Y_START +
    Math.max(0, ...[...layoutCore.values()].map((courses) => courses.length)) * ROW_STEP +
    80;

  const nodes: MapNode[] = [];
  const positions = new Map<string, { x: number; y: number }>();
  for (let term = 1; term <= lastSemester; term += 1) {
    const courses = layoutCore.get(term) ?? [];
    nodes.push(
      createLaneNode({
        id: "lane-semester-" + term,
        title: "Semester " + term,
        position: { x: LANE_X + (term - 1) * LANE_STEP, y: 100 },
        className: "w-[270px]! h-10!",
        zIndex: -1,
        locked: true,
      }),
    );
    courses.forEach((course, index) => {
      const position = {
        x: LANE_X + (term - 1) * LANE_STEP + COURSE_X_OFFSET,
        y: COURSE_Y_START + index * ROW_STEP,
      };
      positions.set(course.id, position);
    });
  }

  nodes.push(
    createLaneNode({
      id: "lane-choices",
      title: "Mata Kuliah Pilihan",
      position: { x: LANE_X, y: choiceStartY },
      style: { width: (CHOICE_COLUMNS - 1) * LANE_STEP + LANE_WIDTH, height: 40 },
      zIndex: -1,
      locked: true,
    }),
  );
  const choiceMembers = new Map<string, string[]>();
  let groupY = choiceStartY + 64;
  let column = 0;
  let rowHeight = 0;
  for (const [group, courses] of groups) {
    courses.sort((a, b) => compareNames(a.title, b.title));
    for (let offset = 0; offset < courses.length; offset += CHOICE_COLUMNS * CHOICE_ROWS) {
      const chunk = courses.slice(offset, offset + CHOICE_COLUMNS * CHOICE_ROWS);
      const columns = Math.ceil(chunk.length / CHOICE_ROWS);
      if (column + columns > CHOICE_COLUMNS) {
        groupY += 72 + rowHeight * ROW_STEP + 64;
        column = 0;
        rowHeight = 0;
      }
      const x = LANE_X + column * LANE_STEP;
      const id = `lane-choice-group-${group}${offset ? `-${offset}` : ""}`;
      choiceMembers.set(
        id,
        chunk.map((course) => course.id),
      );
      nodes.push(
        createLaneNode({
          id,
          title: group,
          position: { x, y: groupY },
          style: { width: (columns - 1) * LANE_STEP + LANE_WIDTH, height: 56 },
          zIndex: -1,
          locked: true,
        }),
      );
      chunk.forEach((course, index) => {
        positions.set(course.id, {
          x: x + COURSE_X_OFFSET + Math.floor(index / CHOICE_ROWS) * LANE_STEP,
          y: groupY + 72 + (index % CHOICE_ROWS) * ROW_STEP,
        });
      });
      column += columns;
      rowHeight = Math.max(rowHeight, Math.min(CHOICE_ROWS, chunk.length));
    }
  }

  return { data, graphRelations, nodes, positions, lastSemester, choiceMembers };
}

export function buildMap(
  layout: ReturnType<typeof createMapLayout>,
  selectedId: string | null,
  choose: (id: string) => void,
) {
  const { data, graphRelations, lastSemester } = layout;
  const focusedRelations = selectedId
    ? graphRelations.filter(
        (relation) => relation.source === selectedId || relation.target === selectedId,
      )
    : [];
  const focusedIds = new Set([
    selectedId,
    ...focusedRelations.flatMap((relation) => [relation.source, relation.target]),
  ]);
  const courses = selectedId ? data.all.filter((course) => focusedIds.has(course.id)) : data.all;
  const visibleIds = new Set<string>(courses.map((course) => course.id));
  const nodes = layout.nodes.filter((node) => {
    const members = layout.choiceMembers.get(node.id);
    return !members || members.some((id) => visibleIds.has(id));
  });
  const positions = new Map([...layout.positions].filter(([id]) => visibleIds.has(id)));
  const availableRelations = graphRelations.filter(
    (relation) => visibleIds.has(relation.source) && visibleIds.has(relation.target),
  );
  const center = selectedId ? positions.get(selectedId) : undefined;
  if (center && selectedId) {
    nodes.length = 0;
    const incoming = focusedRelations
      .filter((relation) => relation.source !== selectedId)
      .map((relation) => relation.source);
    const outgoing = focusedRelations
      .filter((relation) => relation.target !== selectedId)
      .map((relation) => relation.target);
    for (const [id, position] of focusNeighborPositions(
      center,
      incoming,
      outgoing,
      (id) => positions.get(id)?.y ?? 0,
      ROW_STEP,
    )) {
      positions.set(id, position);
    }
  }
  const connections = selectedId ? focusedRelations : availableRelations;
  const placements = courses.flatMap((course) => {
    const position = positions.get(course.id);
    return position ? [{ course, position }] : [];
  });
  const coreIds = new Set(data.all.filter(isCore).map((course) => course.id));
  const { nodes: courseNodes, edges } = buildCourseGraph({
    placements,
    relations: connections,
    selectedId,
    choose,
    sortNeighborsByY: true,
    coreIds,
    edgeType: "default",
    edgeZIndex: () => 3,
    edgeStyle: (relation) => ({
      stroke: selectedId
        ? relation.target === selectedId
          ? "var(--color-warning-dark)"
          : "var(--color-feature-dark)"
        : "var(--color-text-soft-400)",
      strokeWidth: selectedId ? 2.2 : 1.2,
    }),
  });
  nodes.push(...courseNodes);
  return { nodes, edges, positions, lastSemester };
}
