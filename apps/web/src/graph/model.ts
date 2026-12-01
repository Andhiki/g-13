import type { Node } from "@xyflow/react";
import type { Course, UnlockState } from "@g13/curriculum";

export type MapCourseState = "selected" | "prerequisite" | "dependent" | "unrelated" | null;
export type CourseNodeData = {
  kind: "course";
  course: Course;
  state: MapCourseState;
  /** Unlock state from the student's progress, shown when highlighting and nothing is selected. */
  progress?: UnlockState | null;
  /** Set while the student ticks passed courses: tapping the card toggles instead of opening it. */
  mark?: { passed: boolean; toggle: (id: string) => void } | null;
  incoming: string[];
  outgoing: string[];
  choose: (id: string) => void;
};
export type LaneNodeData = {
  kind: "lane";
  title: string;
  active: boolean;
  /** Set on semester lanes while marking: ticks or unticks that semester's required courses. */
  bulk?: { allPassed: boolean; run: () => void } | null;
};
export type MapNode = Node<CourseNodeData, "course"> | Node<LaneNodeData, "lane">;

export const LANE_X = 48;
export const LANE_STEP = 360;
export const LANE_WIDTH = 270;
