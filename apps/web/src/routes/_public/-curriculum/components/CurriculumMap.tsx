import "@xyflow/react/dist/style.css";
import type { CurriculumId } from "@g13/domain/curricula";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { Link } from "@tanstack/react-router";
import {
  Background,
  BackgroundVariant,
  ViewportPortal,
  useReactFlow,
  useStore,
  useOnViewportChange,
} from "@xyflow/react";
import type { Edge, NodeTypes } from "@xyflow/react";
import { FancyButton } from "@/ui/fancy-button";
import { EdgeRouting } from "@/graph/EdgeRouting";
import { routedEdgeTypes } from "@/graph/edge-types";
import { CourseNode, LaneNode } from "@/graph/MapNodes";
import { GraphOrigin } from "@/graph/graph-context";
import { MotionGraph } from "@/graph/MotionGraph";
import { GraphFocus } from "@/graph/GraphFocus";
import { ZoomControls } from "@/graph/ZoomControls";
import { LANE_X, LANE_STEP, LANE_WIDTH } from "@/graph/model";
import type { MapNode } from "@/graph/model";
import { courseLayout } from "@/courses/layout";
import { isCore } from "@/courses/course-utils";
import { mapConnections } from "@/graph/map-connections";

const nodeTypes: NodeTypes = { course: CourseNode, lane: LaneNode };

function ViewportFocus({
  active,
  navigation,
  curriculum,
  resetVersion,
  selectedId,
  stage,
  title,
}: {
  active: boolean;
  navigation: { semester: number } | null;
  curriculum: CurriculumId;
  resetVersion: number;
  selectedId: string | null;
  stage: RefObject<HTMLDivElement | null>;
  title: RefObject<HTMLDivElement | null>;
}) {
  const { setCenter, setViewport } = useReactFlow();
  return (
    <GraphFocus
      selectedId={selectedId}
      navigation={navigation}
      resetKey={`${curriculum}:${resetVersion}`}
      onSemester={(semester) => {
        const reducedMotion =
          !active || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        void setCenter(LANE_X + (semester - 1) * LANE_STEP + LANE_WIDTH / 2, 420, {
          zoom: 0.72,
          duration: reducedMotion ? 0 : 600,
        });
      }}
      onOverview={() => {
        const heading = title.current;
        if (!heading || !stage.current) return;
        const phone = window.matchMedia(courseLayout.phoneQuery).matches;
        const bounds = stage.current.getBoundingClientRect();
        const left = Math.max(24, bounds.width * 0.075);
        const zoom = Math.min(phone ? 0.8 : 1.2, (bounds.width - left - 24) / heading.offsetWidth);
        void setViewport({
          x: left - (LANE_X + 12) * zoom,
          y: bounds.height / 3 - heading.offsetTop * zoom,
          zoom,
        });
      }}
    />
  );
}

/** Where each semester lane sits, and how far down its core courses reach. */
function semesterBoundsOf(nodes: MapNode[]) {
  const bounds: { semester: number; x: number; bottom: number }[] = [];
  for (let semester = 1; semester <= 8; semester++) {
    if (!nodes.some((node) => node.id === `lane-semester-${semester}`)) continue;
    const x = LANE_X + (semester - 1) * LANE_STEP;
    const bottom = Math.max(
      140,
      ...nodes.flatMap((node) =>
        node.type === "course" &&
        isCore(node.data.course) &&
        node.position.x >= x &&
        node.position.x < x + LANE_WIDTH
          ? [node.position.y + courseLayout.cardHeight]
          : [],
      ),
    );
    bounds.push({ semester, x, bottom });
  }
  return bounds;
}

function SemesterViewport({
  enabled,
  nodes,
  onVisibleSemesters,
}: {
  enabled: boolean;
  nodes: MapNode[];
  onVisibleSemesters: (semesters: number[]) => void;
}) {
  const flow = useReactFlow<MapNode>();
  const origin = useContext(GraphOrigin);
  const width = useStore((state) => state.width);
  const height = useStore((state) => state.height);
  const semesterBounds = semesterBoundsOf(nodes);
  const lastVisible = useRef<string | null>(null);
  const update = useCallback(() => {
    const viewport = flow.getViewport();
    const semesters: number[] = [];
    const top = width < 1100 ? 116 : 76;
    const laneWidth = LANE_WIDTH * viewport.zoom;
    for (const { semester, x, bottom } of semesterBounds) {
      const left = viewport.x + (x + origin.x) * viewport.zoom;
      if (
        Math.min(width, left + laneWidth) - Math.max(0, left) >= laneWidth / 2 &&
        viewport.y + (bottom + origin.y) * viewport.zoom > top &&
        viewport.y + (100 + origin.y) * viewport.zoom < height
      ) {
        semesters.push(semester);
      }
    }
    const key = semesters.join(",");
    if (lastVisible.current !== key) {
      lastVisible.current = key;
      onVisibleSemesters(semesters);
    }
  }, [flow, onVisibleSemesters, origin.x, origin.y, semesterBounds, width, height]);
  useOnViewportChange({ onChange: enabled ? update : undefined });
  useEffect(() => {
    if (!enabled) return;
    lastVisible.current = null;
    // Reports which semesters React Flow's viewport shows, measured after it renders.
    // react-doctor-disable-next-line react-doctor/no-pass-data-to-parent
    update();
  }, [enabled, update]);
  return null;
}

function MapTitleFallback({ selectedId }: { selectedId: string | null }) {
  const { text } = useLocale();
  const { viewportInitialized } = useReactFlow();
  if (viewportInitialized || selectedId !== null) return null;
  return (
    <div className="pointer-events-none absolute top-1/3 left-[max(24px,7.5vw)] right-6 z-1 flex flex-col items-start gap-4">
      <Typography as="h1" variant="graphTitle" color="strong" className="m-0">
        {text("Everything CS UGM")}
      </Typography>
      <span className="pointer-events-auto">
        <FancyButton.Root asChild>
          <Link to="/roadmap" search={{ lulus: 8, semesterPaparan: 6 }}>
            {text("Build your own roadmap")}
          </Link>
        </FancyButton.Root>
      </span>
    </div>
  );
}

function MapTitle({
  selectedId,
  title,
}: {
  selectedId: string | null;
  title: RefObject<HTMLDivElement | null>;
}) {
  const { text } = useLocale();
  const origin = useContext(GraphOrigin);
  return (
    <ViewportPortal>
      {selectedId === null && (
        <div
          ref={title}
          data-map-title
          className="absolute -top-[144px] flex flex-col items-start gap-4 max-[650px]:-top-[104px]"
          style={{ left: LANE_X + 12 + origin.x, transform: `translateY(${origin.y}px)` }}
        >
          <Typography as="h1" variant="graphTitle" color="strong" className="m-0 whitespace-nowrap">
            {text("Everything CS UGM")}
          </Typography>
          <span className="pointer-events-auto nodrag nopan">
            <FancyButton.Root asChild>
              <Link to="/roadmap" search={{ lulus: 8, semesterPaparan: 6 }}>
                {text("Build your own roadmap")}
              </Link>
            </FancyButton.Root>
          </span>
        </div>
      )}
    </ViewportPortal>
  );
}

export function CurriculumMap({
  stage,
  active,
  navigation,
  resetVersion,
  onReset,
  onVisibleSemesters,
  close,
  curriculum,
  selectedId,
  nodes,
  edges,
}: {
  stage: RefObject<HTMLDivElement | null>;
  active: boolean;
  navigation: { semester: number } | null;
  resetVersion: number;
  onReset: () => void;
  onVisibleSemesters: (semesters: number[]) => void;
  close: () => void;
  curriculum: CurriculumId;
  selectedId: string | null;
  nodes: MapNode[];
  edges: Edge[];
}) {
  const { text } = useLocale();
  const title = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const revealedEdges = mapConnections(edges, selectedId, hoveredId);
  return (
    <EdgeRouting>
      <MotionGraph<MapNode>
        active={active}
        selectedId={selectedId}
        resetKey={`${curriculum}:${resetVersion}`}
        navigation={navigation}
        key={curriculum}
        className="absolute! inset-0 z-0 bg-transparent!"
        proOptions={{ hideAttribution: true }}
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
        nodes={nodes}
        edges={revealedEdges}
        edgeTypes={routedEdgeTypes}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: 10, y: 0, zoom: 0.8 }}
        minZoom={0.05}
        maxZoom={1.35}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        onlyRenderVisibleElements
        panOnScroll
        zoomOnScroll={false}
        zoomOnDoubleClick={false}
        fitView={false}
        aria-label={text("UGM Computer Science curriculum map")}
      >
        <ViewportFocus
          active={active}
          stage={stage}
          title={title}
          navigation={navigation}
          curriculum={curriculum}
          resetVersion={resetVersion}
          selectedId={selectedId}
        />
        <ZoomControls active={active} onReset={onReset} selected={selectedId !== null} />
        <SemesterViewport
          enabled={active && selectedId === null}
          nodes={nodes}
          onVisibleSemesters={onVisibleSemesters}
        />
        <MapTitleFallback selectedId={selectedId} />
        <MapTitle selectedId={selectedId} title={title} />
        <Background
          className="bg-bg-weak-25"
          variant={BackgroundVariant.Dots}
          color="var(--color-stroke-sub-300)"
          gap={24}
          size={1.2}
        />
      </MotionGraph>
    </EdgeRouting>
  );
}
