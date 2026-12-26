import "@xyflow/react/dist/style.css";
import { useState } from "react";
import type { ReactNode } from "react";
import { Background, BackgroundVariant, ReactFlowProvider } from "@xyflow/react";
import type { Edge, Node, NodeTypes, Viewport } from "@xyflow/react";
import { RoutedEdge } from "./EdgeRouting";
import { MotionGraph } from "./MotionGraph";
import { mapConnections } from "./map-connections";

const edgeTypes = { routed: RoutedEdge };

export function CourseGraph<N extends Node>({
  graphKey,
  active = true,
  selectedId,
  resetKey,
  navigation,
  nodes,
  edges,
  nodeTypes,
  defaultViewport,
  ariaLabel,
  className,
  backgroundClassName,
  backgroundSize = 1,
  onClose,
  children,
}: {
  graphKey: string;
  active?: boolean;
  selectedId: string | null;
  resetKey: string;
  navigation: { semester: number } | null;
  nodes: N[];
  edges: Edge[];
  nodeTypes: NodeTypes;
  defaultViewport: Viewport;
  ariaLabel: string;
  className?: string;
  backgroundClassName?: string;
  backgroundSize?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const revealedEdges = mapConnections(edges, selectedId, hoveredId);

  return (
    <ReactFlowProvider>
      <MotionGraph<N>
        key={graphKey}
        active={active}
        selectedId={selectedId}
        resetKey={resetKey}
        navigation={navigation}
        className={className ?? "absolute! inset-0"}
        nodes={nodes}
        edges={revealedEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onPaneClick={onClose}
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
        defaultViewport={defaultViewport}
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
        aria-label={ariaLabel}
      >
        {children}
        <Background
          className={backgroundClassName}
          variant={BackgroundVariant.Dots}
          color="var(--color-stroke-sub-300)"
          gap={24}
          size={backgroundSize}
        />
      </MotionGraph>
    </ReactFlowProvider>
  );
}
