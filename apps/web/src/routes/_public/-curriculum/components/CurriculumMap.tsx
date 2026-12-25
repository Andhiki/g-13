import type { CurriculumId } from "@g13/domain/curricula";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useCallback, useContext, useRef, useState } from "react";
import type { RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { ViewportPortal, useReactFlow, useStore } from "@xyflow/react";
import type { Edge, NodeTypes } from "@xyflow/react";
import { FancyButton } from "@/ui/fancy-button";
import { CourseGraph } from "@/graph/CourseGraph";
import { CourseNode, LaneNode } from "@/graph/MapNodes";
import { GraphOrigin } from "@/graph/graph-context";
import { GraphFocus, useVisibleSemesters } from "@/graph/GraphFocus";
import { ZoomControls } from "@/graph/ZoomControls";
import { LANE_X, LANE_STEP, LANE_WIDTH } from "@/graph/model";
import type { MapNode } from "@/graph/model";
import { courseLayout } from "@/courses/layout";
import { isCore } from "@/courses/course-utils";

const nodeTypes: NodeTypes = { course: CourseNode, lane: LaneNode };

const curriculumOverview = {
  titleSelector: "[data-map-title]",
  anchor: (title: HTMLElement) => ({ x: LANE_X + 12, y: title.offsetTop }),
};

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
  const measure = useCallback(() => {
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
    return semesters;
  }, [flow, origin.x, origin.y, semesterBounds, width, height]);
  useVisibleSemesters(enabled, measure, onVisibleSemesters);
  return null;
}

function MapTitleFallback({ selectedId }: { selectedId: string | null }) {
  const { text } = useLocale();
  if (selectedId !== null) return null;
  return (
    <div className="pointer-events-none absolute top-1/3 left-[max(24px,7.5vw)] z-1 flex origin-top-left scale-[1.2] flex-col items-start gap-4 group-data-[overview-ready=true]/map:hidden max-[650px]:scale-[0.8]">
      <Typography as="h1" variant="graphTitle" color="strong" className="m-0 whitespace-nowrap">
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

function MapTitle({ selectedId }: { selectedId: string | null }) {
  const { text } = useLocale();
  const origin = useContext(GraphOrigin);
  return (
    <ViewportPortal>
      {selectedId === null && (
        <div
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
  const resetKey = `${curriculum}:${resetVersion}`;
  const mapRef = useRef<HTMLDivElement>(null);
  const [startedWithSelection] = useState(selectedId !== null);
  const setOverviewReady = useCallback((ready: boolean) => {
    if (mapRef.current) mapRef.current.dataset.overviewReady = ready ? "true" : "false";
  }, []);
  return (
    <div
      ref={mapRef}
      data-overview-ready={startedWithSelection ? "true" : "false"}
      className="group/map absolute inset-0 bg-bg-weak-25 data-[overview-ready=false]:[&_.react-flow__background]:invisible data-[overview-ready=false]:[&_.react-flow__panel]:invisible data-[overview-ready=false]:[&_.react-flow__viewport]:invisible"
    >
      <CourseGraph<MapNode>
        graphKey={curriculum}
        active={active}
        selectedId={selectedId}
        resetKey={resetKey}
        navigation={navigation}
        className="absolute! inset-0 z-0 bg-transparent!"
        backgroundClassName="bg-bg-weak-25"
        backgroundSize={1.2}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: 10, y: 0, zoom: 0.8 }}
        ariaLabel={text("UGM Computer Science curriculum map")}
        onClose={close}
      >
        <GraphFocus
          active={active}
          stage={stage}
          navigation={navigation}
          resetKey={resetKey}
          selectedId={selectedId}
          overview={curriculumOverview}
          onOverviewReady={setOverviewReady}
        />
        <ZoomControls active={active} onReset={onReset} selected={selectedId !== null} />
        <SemesterViewport
          enabled={active && selectedId === null}
          nodes={nodes}
          onVisibleSemesters={onVisibleSemesters}
        />
        <MapTitleFallback selectedId={selectedId} />
        <MapTitle selectedId={selectedId} />
      </CourseGraph>
    </div>
  );
}
