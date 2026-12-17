import { RiRefreshLine } from "@remixicon/react";
import { withCourseFocus } from "@/graph/graph-builder";
import { useLocale } from "@/useLocale";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { RefObject, ReactNode } from "react";
import { Background, BackgroundVariant, useOnViewportChange, useReactFlow } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import { ZoomControls } from "@/graph/ZoomControls";
import { MotionGraph } from "@/graph/MotionGraph";
import { GraphFocus } from "@/graph/GraphFocus";
import { EdgeRouting } from "@/graph/EdgeRouting";
import { routedEdgeTypes } from "@/graph/edge-types";
import { CourseNode, LaneNode } from "@/graph/MapNodes";
import { mapConnections } from "@/graph/map-connections";
import { LANE_X, LANE_STEP, LANE_WIDTH } from "@/graph/model";
import { courseLayout } from "@/courses/layout";
import type { Roadmap } from "../-shared/planner";
import { getRoadmapGraph } from "../-shared/graph-layout";
import type { ActivityNode, TitleNode, RoadmapNode } from "../-shared/graph-layout";

const RoadmapTitleContext = createContext<{
  heading: RefObject<HTMLHeadingElement | null>;
  restart: () => void;
  shareLink: ReactNode;
} | null>(null);

function RoadmapTitle({ data }: NodeProps<TitleNode>) {
  const { text } = useLocale("roadmap");
  const title = useContext(RoadmapTitleContext);
  return (
    <div className="w-[540px]">
      <Typography
        ref={title?.heading}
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
      <div className="nodrag nopan mt-4 flex items-center gap-3">
        <Button.Root
          variant="primary"
          mode="filled"
          className="pointer-events-auto"
          onClick={title?.restart}
        >
          <RiRefreshLine className="size-5" />
          {text("Try again")}
        </Button.Root>
        {title?.shareLink}
      </div>
    </div>
  );
}
function RoadmapFocus({
  selectedId,
  navigation,
  heading,
  stage,
  resetVersion,
}: {
  resetVersion: number;
  heading: RefObject<HTMLHeadingElement | null>;
  stage: RefObject<HTMLElement | null>;
  selectedId: string | null;
  navigation: { semester: number } | null;
}) {
  const { setViewport, setCenter, getNode } = useReactFlow();
  return (
    <GraphFocus
      selectedId={selectedId}
      navigation={navigation}
      resetKey={`roadmap:${resetVersion}`}
      onSemester={(semester) => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        void setCenter(LANE_X + (semester - 1) * LANE_STEP + LANE_WIDTH / 2, 420, {
          zoom: 0.72,
          duration: reducedMotion ? 0 : 600,
        });
      }}
      onOverview={() => {
        const titleElement = heading.current;
        const title = getNode("roadmap-title");
        if (!titleElement || !stage.current || !title) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const bounds = stage.current.getBoundingClientRect();
        const phone = window.matchMedia(courseLayout.phoneQuery).matches;
        const left = Math.max(24, bounds.width * 0.075);
        const zoom = Math.min(
          phone ? 0.8 : 1.2,
          (bounds.width - left - 24) / titleElement.offsetWidth,
        );
        void setViewport(
          {
            x: left - title.position.x * zoom,
            y: bounds.height / 3 - title.position.y * zoom,
            zoom,
          },
          { duration: reducedMotion ? 0 : 1000 },
        );
      }}
    />
  );
}

// Same tab-over-body shape and 24px gap as course cards; the primary border keeps activities apart.
function ActivityCards({ data }: NodeProps<ActivityNode>) {
  const { text } = useLocale("roadmap");
  return (
    <div style={{ width: courseLayout.cardWidth }} className="flex flex-col gap-6">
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
            <Typography as="h3" variant="label" className="mb-1 mt-0">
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

function computeFocusLayout(graphNodes: RoadmapNode[], selectedId: string | null) {
  const selectedCourse = graphNodes.find(
    (node) => node.id === selectedId && node.type === "course",
  );
  const focusIds = new Set<string>();
  const focusPositions = new Map<string, { x: number; y: number }>();
  if (!selectedCourse || selectedCourse.type !== "course") return { focusIds, focusPositions };
  focusIds.add(selectedCourse.id);
  focusPositions.set(selectedCourse.id, selectedCourse.position);
  for (const [side, ids] of [
    ["source", selectedCourse.data.incoming],
    ["target", selectedCourse.data.outgoing],
  ] as const) {
    const neighbors = ids
      .map((id) => graphNodes.find((node) => node.id === id))
      .filter((node): node is RoadmapNode => node?.type === "course")
      .sort((a, b) => a.position.y - b.position.y);
    neighbors.forEach((neighbor, index) => {
      focusIds.add(neighbor.id);
      focusPositions.set(neighbor.id, {
        x: selectedCourse.position.x + (side === "source" ? -LANE_STEP : LANE_STEP),
        y: selectedCourse.position.y + (index - (neighbors.length - 1) / 2) * 120,
      });
    });
  }
  return { focusIds, focusPositions };
}

function RoadmapFlowCanvas({
  plan,
  target,
  resetVersion,
  selectedId,
  navigation,
  nodes,
  edges,
  semesters,
  heading,
  stage,
  close,
  onReset,
  onVisibleSemesters,
  setHoveredId,
}: {
  plan: Roadmap;
  target: number;
  resetVersion: number;
  selectedId: string | null;
  navigation: { semester: number } | null;
  nodes: RoadmapNode[];
  edges: ReturnType<typeof mapConnections>;
  semesters: number[];
  heading: RefObject<HTMLHeadingElement | null>;
  stage: RefObject<HTMLElement | null>;
  close: () => void;
  onReset: () => void;
  onVisibleSemesters: (semesters: number[]) => void;
  setHoveredId: (id: string | null) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <MotionGraph<RoadmapNode>
      selectedId={selectedId}
      resetKey={`roadmap:${resetVersion}`}
      navigation={navigation}
      className="absolute! inset-0"
      key={`${target}:${plan.activities.map((a) => a.semester).join()}`}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={routedEdgeTypes}
      onPaneClick={close}
      onNodeMouseEnter={(_, node) => {
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          setHoveredId(node.type === "course" ? node.id : null);
        }
      }}
      onNodeMouseLeave={() => setHoveredId(null)}
      onFocusCapture={(event) =>
        setHoveredId(event.target.closest<HTMLElement>("[data-course]")?.dataset.course ?? null)
      }
      onBlurCapture={() => setHoveredId(null)}
      defaultViewport={{ x: 10, y: 0, zoom: 0.68 }}
      minZoom={0.05}
      maxZoom={1.35}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      zoomOnDoubleClick={false}
      panOnScroll
      zoomOnScroll={false}
      fitView={false}
      proOptions={{ hideAttribution: true }}
      aria-label={text("Course roadmap by semester")}
    >
      <RoadmapFocus
        resetVersion={resetVersion}
        heading={heading}
        stage={stage}
        selectedId={selectedId}
        navigation={navigation}
      />
      <RoadmapSemesterViewport
        stage={stage}
        semesters={semesters}
        enabled={selectedId === null}
        onVisibleSemesters={onVisibleSemesters}
      />
      <ZoomControls className="right-12!" selected={selectedId !== null} onReset={onReset} />
      <Background
        variant={BackgroundVariant.Dots}
        color="var(--color-stroke-sub-300)"
        gap={24}
        size={1}
      />
    </MotionGraph>
  );
}

export function RoadmapGraph({
  plan,
  restart,
  shareLink,
  target,
  summary,
  selectedId,
  choose,
  close,
  onReset,
  navigation,
  onVisibleSemesters,
}: {
  plan: Roadmap;
  restart: () => void;
  shareLink: ReactNode;
  target: number;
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
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const stage = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const graph = useMemo(
    () => getRoadmapGraph({ plan, target, summary, text }, language),
    [plan, target, summary, text, language],
  );
  const { semesters } = graph;
  const { focusIds, focusPositions } = useMemo(
    () => computeFocusLayout(graph.nodes, selectedId),
    [graph, selectedId],
  );
  const nodes = useMemo(
    () =>
      graph.nodes.map((node): RoadmapNode => {
        if (selectedId !== null && (node.type !== "course" || !focusIds.has(node.id)))
          return { ...node, hidden: true };
        if (node.type !== "course") return node;
        return withCourseFocus(
          node,
          selectedId,
          choose,
          selectedId !== null ? focusPositions.get(node.id) : undefined,
        );
      }),
    [graph, selectedId, choose, focusIds, focusPositions],
  );
  const edges = useMemo(
    () =>
      graph.edges
        .filter(
          (edge) => selectedId === null || (focusIds.has(edge.source) && focusIds.has(edge.target)),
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
            zIndex: focused ? 3 : 0,
          };
        }),
    [graph, selectedId, focusIds],
  );
  const revealedEdges = useMemo(
    () => mapConnections(edges, selectedId, hoveredId),
    [edges, selectedId, hoveredId],
  );
  const titleContext = useMemo(
    () => ({ heading, restart, shareLink }),
    [heading, restart, shareLink],
  );
  return (
    <section
      ref={stage}
      className="absolute inset-0 overflow-hidden bg-bg-weak-25"
      aria-label={text("Personal roadmap graph")}
    >
      <RoadmapTitleContext.Provider value={titleContext}>
        <EdgeRouting>
          <RoadmapFlowCanvas
            plan={plan}
            target={target}
            resetVersion={resetVersion}
            selectedId={selectedId}
            navigation={navigation}
            nodes={nodes}
            edges={revealedEdges}
            semesters={semesters}
            heading={heading}
            stage={stage}
            close={close}
            onReset={() => {
              onReset();
              setResetVersion((version) => version + 1);
            }}
            onVisibleSemesters={onVisibleSemesters}
            setHoveredId={setHoveredId}
          />
        </EdgeRouting>
      </RoadmapTitleContext.Provider>
    </section>
  );
}

function RoadmapSemesterViewport({
  stage,
  semesters,
  enabled,
  onVisibleSemesters,
}: {
  stage: RefObject<HTMLElement | null>;
  semesters: number[];
  enabled: boolean;
  onVisibleSemesters: (semesters: number[]) => void;
}) {
  const lastVisible = useRef<string | null>(null);
  const update = useCallback(() => {
    const root = stage.current;
    if (!root) return;
    const bounds = root.getBoundingClientRect();
    const next = semesters.filter((term) => {
      const lane = root.querySelector(`[data-id="semester-${term}"]`);
      if (!lane) return false;
      const box = lane.getBoundingClientRect();
      return Math.min(bounds.right, box.right) - Math.max(bounds.left, box.left) >= box.width / 2;
    });
    const key = next.join(",");
    if (lastVisible.current !== key) {
      lastVisible.current = key;
      onVisibleSemesters(next);
    }
  }, [onVisibleSemesters, semesters, stage]);

  useOnViewportChange({ onChange: enabled ? update : undefined });

  useEffect(() => {
    if (!enabled) return;
    lastVisible.current = null;
    // Reports which semester lanes are on screen, measured from the DOM after render.
    // react-doctor-disable-next-line react-doctor/no-pass-data-to-parent
    update();
  }, [enabled, update]);

  return null;
}
