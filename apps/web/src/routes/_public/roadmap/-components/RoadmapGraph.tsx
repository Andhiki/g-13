import { focusNeighborPositions, withCourseFocus } from "@/graph/graph-builder";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useCallback, useRef, useState } from "react";
import type { RefObject } from "react";
import type { NodeProps } from "@xyflow/react";
import { CourseGraph } from "@/graph/CourseGraph";
import { ZoomControls } from "@/graph/ZoomControls";
import { GraphFocus, useVisibleSemesters } from "@/graph/GraphFocus";
import { CourseNode, LaneNode } from "@/graph/MapNodes";
import { courseLayout } from "@/courses/layout";
import type { Roadmap } from "../-shared/planner";
import { getRoadmapGraph } from "../-shared/graph-layout";
import type { ActivityNode, TitleNode, RoadmapNode } from "../-shared/graph-layout";

function RoadmapTitle({ data }: NodeProps<TitleNode>) {
  const { text } = useLocale("roadmap");
  return (
    <div className="w-[540px]">
      <Typography
        data-roadmap-title
        as="h1"
        variant="graphTitle"
        color="strong"
        className="m-0 whitespace-nowrap"
      >
        {text(data.title)}
      </Typography>
      <Typography as="p" variant="paragraph" color="muted" className="mb-0 mt-3">
        {data.summary}
      </Typography>
    </div>
  );
}

// Same tab-over-body shape and 24px gap as course cards; the primary border keeps activities apart.
function ActivityCards({ data }: NodeProps<ActivityNode>) {
  const { text } = useLocale("roadmap");
  return (
    <div
      data-activities
      style={{ width: courseLayout.cardWidth }}
      className="flex flex-col gap-6 transition-opacity duration-150 motion-reduce:transition-none"
    >
      {data.activities.map((activity) => (
        <div key={activity.id} className="flex flex-col">
          <div className="relative z-10 -mb-px h-[25px] self-start rounded-t-lg border border-b-0 border-primary-base bg-bg-white-0 px-3 pt-[3px]">
            <Typography as="span" variant="caption" color="muted">
              {activity.recommendedCredits > 0
                ? text("{{v0}} credits", { v0: activity.recommendedCredits })
                : text(activity.id === "graduation" ? "Milestone" : "Activity")}
            </Typography>
          </div>
          <div
            style={{ minHeight: courseLayout.cardHeight - 24 }}
            className="rounded-[0_8px_8px_8px] border border-primary-base bg-bg-white-0 px-3 pt-2.5 pb-2.5 text-text-strong-950"
          >
            <Typography as="h2" variant="label" className="mb-1 mt-0">
              {text(activity.title)}
            </Typography>
            <Typography as="p" variant="caption" color="muted" className="m-0">
              {text(activity.detail)}
            </Typography>
          </div>
        </div>
      ))}
    </div>
  );
}

const nodeTypes = {
  course: CourseNode,
  lane: LaneNode,
  activity: ActivityCards,
  title: RoadmapTitle,
};

const roadmapOverview = {
  titleSelector: "[data-roadmap-title]",
  anchor: (
    _title: HTMLElement,
    getNode: (id: string) => { position: { x: number; y: number } } | undefined,
  ) => getNode("roadmap-title")?.position ?? null,
  duration: 1000,
};

function RoadmapSemesterViewport({
  stageRef,
  semesters,
  enabled,
  onVisibleSemesters,
}: {
  stageRef: RefObject<HTMLElement | null>;
  semesters: number[];
  enabled: boolean;
  onVisibleSemesters: (semesters: number[]) => void;
}) {
  const measure = useCallback(() => {
    const root = stageRef.current;
    if (!root) return [];
    const bounds = root.getBoundingClientRect();
    return semesters.filter((term) => {
      const lane = root.querySelector(`[data-id="semester-${term}"]`);
      if (!lane) return false;
      const box = lane.getBoundingClientRect();
      return Math.min(bounds.right, box.right) - Math.max(bounds.left, box.left) >= box.width / 2;
    });
  }, [semesters, stageRef]);
  useVisibleSemesters(enabled, measure, onVisibleSemesters);
  return null;
}

export function RoadmapGraph({
  active,
  plan,
  target,
  current,
  summary,
  selectedId,
  choose,
  close,
  onReset,
  navigation,
  onVisibleSemesters,
}: {
  active: boolean;
  plan: Roadmap;
  target: number;
  current?: number;
  summary: string;
  selectedId: string | null;
  choose: (id: string) => void;
  close: () => void;
  onReset: () => void;
  navigation: { semester: number } | null;
  onVisibleSemesters: (semesters: number[]) => void;
}) {
  const { text, language } = useLocale("roadmap");
  const [resetVersion, setResetVersion] = useState(0);
  const stage = useRef<HTMLElement>(null);
  const graph = getRoadmapGraph({ plan, target, current, summary, text }, language);
  const selectedCourse = graph.nodes.find(
    (node) => node.id === selectedId && node.type === "course",
  );
  const focusPositions = new Map<string, { x: number; y: number }>();
  if (selectedCourse?.type === "course") {
    const courseNodes = new Map(
      graph.nodes
        .filter((node): node is Extract<RoadmapNode, { type: "course" }> => node.type === "course")
        .map((node) => [node.id, node]),
    );
    focusPositions.set(selectedCourse.id, selectedCourse.position);
    for (const [id, position] of focusNeighborPositions(
      selectedCourse.position,
      selectedCourse.data.incoming.filter((id) => courseNodes.has(id)),
      selectedCourse.data.outgoing.filter((id) => courseNodes.has(id)),
      (id) => courseNodes.get(id)?.position.y ?? 0,
    )) {
      focusPositions.set(id, position);
    }
  }
  const nodes = graph.nodes.map((node): RoadmapNode => {
    if (selectedId !== null && (node.type !== "course" || !focusPositions.has(node.id))) {
      return { ...node, hidden: true };
    }
    if (node.type !== "course") return node;
    return withCourseFocus(
      node,
      selectedId,
      choose,
      selectedId !== null ? focusPositions.get(node.id) : undefined,
    );
  });
  const edges = graph.edges
    .filter(
      (edge) =>
        selectedId === null || (focusPositions.has(edge.source) && focusPositions.has(edge.target)),
    )
    .map((edge) => {
      const focused = selectedId === edge.source || selectedId === edge.target;
      return {
        ...edge,
        style: {
          ...edge.style,
          stroke: focused ? "var(--color-primary-base)" : "var(--color-text-soft-400)",
          strokeWidth: focused ? 2.2 : 1.2,
        },
      };
    });
  const resetKey = `roadmap:${resetVersion}`;

  return (
    <section
      ref={stage}
      className="absolute inset-0 overflow-hidden bg-bg-weak-25"
      aria-label={text("Personal roadmap graph")}
    >
      <CourseGraph<RoadmapNode>
        active={active}
        graphKey={`${target}:${plan.activities.map((a) => a.semester).join()}`}
        selectedId={selectedId}
        resetKey={resetKey}
        navigation={navigation}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: 10, y: 0, zoom: 0.68 }}
        ariaLabel={text("Course roadmap by semester")}
        onClose={close}
      >
        <GraphFocus
          active={active}
          resetKey={resetKey}
          stage={stage}
          selectedId={selectedId}
          navigation={navigation}
          overview={roadmapOverview}
        />
        <RoadmapSemesterViewport
          stageRef={stage}
          semesters={graph.semesters}
          enabled={active && selectedId === null}
          onVisibleSemesters={onVisibleSemesters}
        />
        <ZoomControls
          active={active}
          className={selectedId === null ? "right-24!" : "right-12!"}
          selected={selectedId !== null}
          onReset={() => {
            onReset();
            setResetVersion((version) => version + 1);
          }}
        />
      </CourseGraph>
    </section>
  );
}
