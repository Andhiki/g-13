import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import { ReactFlow, useReactFlow, useStore } from "@xyflow/react";
import type {
  Edge,
  Node,
  ReactFlowProps,
  ReactFlowState,
  Viewport,
  XYPosition,
} from "@xyflow/react";
import { ConnectionPaths, GraphOrigin } from "./graph-context";
import { getConnectionRoutes, routingRequest } from "./routing-cache";
import type { RoutingNode } from "./connection-routes";
import { revealViewport } from "./reveal-viewport";
import { courseLayout } from "../courses/layout";
import { prefersReducedMotion } from "../ui/media-query";

const duration = 400;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

function viewportSafeInsets(hasSelection: boolean) {
  const phone = window.matchMedia(courseLayout.phoneQuery).matches;
  const sheet = (innerHeight * courseLayout.sheetHeights[0]) / 100;
  return {
    phone,
    top: phone ? 128 : 96,
    detailsLeft: hasSelection && !phone ? courseLayout.detailsWidth + 24 : null,
    sheetHeight: hasSelection && phone ? sheet : 0,
  };
}

function focusViewport(nodes: Node[], selected: Node, width: number, height: number): Viewport {
  const { phone, top, detailsLeft, sheetHeight } = viewportSafeInsets(true);
  const left = detailsLeft ?? 16;
  const availableWidth = Math.max(1, width - left - 16);
  const availableHeight = Math.max(1, height - top - 24 - sheetHeight);
  const center = {
    x: selected.position.x + courseLayout.cardWidth / 2,
    y: selected.position.y + courseLayout.cardHeight / 2,
  };
  const radiusX = Math.max(
    ...nodes.map(
      (node) =>
        Math.abs(node.position.x + courseLayout.cardWidth / 2 - center.x) +
        courseLayout.cardWidth / 2,
    ),
  );
  const radiusY = Math.max(
    ...nodes.map(
      (node) =>
        Math.abs(node.position.y + courseLayout.cardHeight / 2 - center.y) +
        courseLayout.cardHeight / 2,
    ),
  );
  const zoom = Math.max(
    phone ? 0.65 : 0.05,
    Math.min(0.88, availableWidth / (radiusX * 2.24), availableHeight / (radiusY * 2.24)),
  );
  return {
    x: left + availableWidth / 2 - center.x * zoom,
    y: top + availableHeight / 2 - center.y * zoom,
    zoom,
  };
}

type NodeMeasurement = Omit<RoutingNode, "id" | "position">;

const defaultMeasurement: NodeMeasurement = {
  measured: { width: courseLayout.cardWidth, height: courseLayout.cardHeight },
  source: { x: courseLayout.cardWidth, y: courseLayout.cardHeight / 2 },
  target: { x: 0, y: courseLayout.cardHeight / 2 },
};

/** A node whose position changes in this transition, to follow its CSS transition clock. */
function findMovingNode<N extends Node>(targets: N[], startNodeById: Map<string, Node>) {
  return targets.find((node) => {
    const start = startNodeById.get(node.id);
    return (
      start &&
      Math.hypot(start.position.x - node.position.x, start.position.y - node.position.y) > 0.01
    );
  });
}

function snapshotLiveNodes<N extends Node>(
  nodes: N[],
  nodeElementById: Map<string | undefined, HTMLElement>,
  getInternalNode: ReturnType<typeof useReactFlow>["getInternalNode"],
) {
  return nodes.map((node) => {
    const domElement = nodeElementById.get(node.id);
    if (!domElement) return node;
    const style = getComputedStyle(domElement);
    const transform = new DOMMatrixReadOnly(style.transform);
    return {
      ...node,
      measured: getInternalNode(node.id)?.measured ?? node.measured,
      position: { x: transform.m41, y: transform.m42 },
      style: { ...node.style, opacity: Number(style.opacity), transition: "none" },
    };
  });
}

function measureGraphNode<N extends Node>(
  node: N,
  getInternalNode: ReturnType<typeof useReactFlow>["getInternalNode"],
  cache: Map<string, NodeMeasurement>,
): NodeMeasurement {
  const internal = getInternalNode(node.id);
  if (
    internal?.measured.width &&
    internal.measured.height &&
    (node.type !== "course" || internal.internals.handleBounds)
  ) {
    const width = internal.measured.width;
    const height = internal.measured.height;
    const output = internal.internals.handleBounds?.source?.find((handle) => handle.id === "out");
    const input = internal.internals.handleBounds?.target?.find((handle) => handle.id === "in");
    cache.set(node.id, {
      measured: { width, height },
      source: {
        x: output ? output.x + output.width : width,
        y: output ? output.y + output.height / 2 : height / 2,
      },
      target: { x: input ? input.x : 0, y: input ? input.y + input.height / 2 : height / 2 },
    });
  }
  return cache.get(node.id) ?? defaultMeasurement;
}

function buildRoutingNodes<N extends Node>(
  targets: N[],
  measure: (node: N) => NodeMeasurement,
): RoutingNode[] {
  return targets.flatMap((node): RoutingNode[] => {
    if (node.type === "lane") return [];
    const { measured, source, target } = measure(node);
    return [
      {
        id: node.id,
        position: node.position,
        measured,
        source: { x: node.position.x + source.x, y: node.position.y + source.y },
        target: { x: node.position.x + target.x, y: node.position.y + target.y },
      },
    ];
  });
}

function areNodesInitialized(state: ReactFlowState, isViewportReady: boolean) {
  if (isViewportReady) return true;
  if (state.nodeLookup.size === 0) return false;
  return Array.from(state.nodeLookup.values()).every(
    (node) =>
      node.hidden ||
      node.type === "lane" ||
      (node.measured.width &&
        node.measured.height &&
        (node.type !== "course" || node.internals.handleBounds !== undefined)),
  );
}

function buildTransitionNodes<N extends Node>(targets: N[], leaving: N[], animate: boolean): N[] {
  const transition = animate
    ? `transform ${duration}ms cubic-bezier(0.333333, 1, 0.666667, 1), opacity ${duration}ms cubic-bezier(0.333333, 1, 0.666667, 1)`
    : "none";
  const next: N[] = targets.map((node) => ({
    ...node,
    style: { ...node.style, opacity: 1, transition },
  }));
  if (!animate) return next;
  for (const node of leaving) {
    next.push({
      ...node,
      style: { ...node.style, opacity: 0, transition, pointerEvents: "none" },
    });
  }
  return next;
}

/** Marks the graph element while zoomed out, holding the mark still while anything moves. */
function useCompactNodes(element: HTMLDivElement | null, isMoving: boolean) {
  const compact = useStore((state) => state.transform[2] < 0.7);
  useLayoutEffect(() => {
    if (!element || isMoving) return;
    element.setAttribute("data-compact-nodes", String(compact));
  }, [element, compact, isMoving]);
  useLayoutEffect(
    () => () => {
      element?.removeAttribute("data-compact-nodes");
    },
    [element],
  );
}

function useMotionGraphRouting<N extends Node>({
  nodes,
  edges,
  selectedId,
  resetKey,
  navigation,
  isActive,
}: {
  nodes: N[];
  edges: Edge[];
  selectedId: string | null;
  resetKey: string;
  navigation: { semester: number } | null;
  isActive: boolean;
}) {
  const { getViewport, setViewport, getInternalNode, viewportInitialized } = useReactFlow();
  const [routes, setRoutes] = useState<Awaited<ReturnType<typeof getConnectionRoutes>>>(new Map());
  const [isViewportReady, setIsViewportReady] = useState(false);
  const nodesInitialized = useStore((state) => areNodesInitialized(state, isViewportReady));
  const element = useStore((state) => state.domNode);
  const width = useStore((state) => state.width);
  const height = useStore((state) => state.height);
  const [displayedNodes, setDisplayedNodes] = useState(nodes);
  const [origin, setOrigin] = useState<XYPosition>({ x: 0, y: 0 });
  const [isNodesMoving, setIsNodesMoving] = useState(false);
  const [isViewportMoving, setIsViewportMoving] = useState(false);
  useCompactNodes(element, isNodesMoving || isViewportMoving);
  const displayedNodesRef = useRef(displayedNodes);
  const nodeMeasurementsRef = useRef(new Map<string, NodeMeasurement>());
  const [routingError, setRoutingError] = useState<Error>();
  const animationStateRef = useRef({
    previous: { selectedId, resetKey, navigation, isActive },
    cameraMoving: false,
    inFlight: false,
    offset: { x: 0, y: 0 },
  });
  // Edges restyle on hover; routes are recomputed when nodes move, reading the edges then.
  const routeRequest = useEffectEvent((nodes: RoutingNode[]) => routingRequest(nodes, edges));

  useLayoutEffect(() => {
    if (!viewportInitialized || !nodesInitialized || !element) {
      animationStateRef.current.inFlight = false;
      return;
    }
    const before = animationStateRef.current.previous;
    const reset = before.resetKey !== resetKey || before.navigation !== navigation;
    const selectionChanged = before.selectedId !== selectedId;
    const returning = !reset && selectionChanged && selectedId === null;
    animationStateRef.current.previous = { selectedId, resetKey, navigation, isActive };
    if (reset) animationStateRef.current.offset = { x: 0, y: 0 };
    const nodeElementById = new Map(
      Array.from(element.querySelectorAll<HTMLElement>(".react-flow__node")).map((node) => [
        node.dataset.id,
        node,
      ]),
    );
    const snapshot =
      isActive && animationStateRef.current.inFlight
        ? snapshotLiveNodes(displayedNodesRef.current, nodeElementById, getInternalNode)
        : displayedNodesRef.current;
    displayedNodesRef.current = snapshot;
    setDisplayedNodes(snapshot);
    const startNodeById = new Map(snapshot.map((node) => [node.id, node]));
    const anchorId = selectedId ?? before.selectedId;
    const anchor = startNodeById.get(anchorId ?? "");
    const destination = nodes.find((node) => node.id === anchorId);
    if (!reset && selectionChanged && anchor && destination) {
      animationStateRef.current.offset = {
        x: anchor.position.x - destination.position.x,
        y: anchor.position.y - destination.position.y,
      };
    }
    setOrigin(animationStateRef.current.offset);
    const measure = (node: N) =>
      measureGraphNode(node, getInternalNode, nodeMeasurementsRef.current);
    const targets = nodes
      .filter((node) => !node.hidden)
      .map((node) => ({
        ...node,
        measured: measure(node).measured,
        position: {
          x: node.position.x + animationStateRef.current.offset.x,
          y: node.position.y + animationStateRef.current.offset.y,
        },
      }));
    const targetIds = new Set(targets.map((node) => node.id));
    const leaving = displayedNodesRef.current.filter((node) => !targetIds.has(node.id));
    const startViewport = getViewport();
    const selected = targets.find((node) => node.id === selectedId);
    const endViewport = selected ? focusViewport(targets, selected, width, height) : startViewport;
    animationStateRef.current.cameraMoving =
      selected !== undefined && !reset && before.isActive === isActive;
    if (!isActive) void setViewport(startViewport);
    const animate =
      isActive &&
      before.isActive &&
      !reset &&
      (selectionChanged || selectedId !== null || animationStateRef.current.inFlight) &&
      !prefersReducedMotion();
    animationStateRef.current.inFlight = animate;
    setIsNodesMoving(true);
    let frame = 0;
    let cancelled = false;
    let started = 0;
    let nodeProgress = 0;
    let routesReady = false;
    const movingNode = findMovingNode(targets, startNodeById);
    const movingElement = movingNode ? nodeElementById.get(movingNode.id) : undefined;
    let nodeAnimation: Animation | undefined;
    const render = (time: number) => {
      // Follow the CSS clock: React may commit card destinations after this loop starts.
      if (!nodeAnimation) {
        nodeAnimation = movingElement
          ?.getAnimations()
          .find(
            (animation) =>
              animation instanceof CSSTransition && animation.transitionProperty === "transform",
          );
      }
      const cssTime = nodeAnimation?.currentTime;
      const cssDuration = nodeAnimation?.effect?.getComputedTiming().duration;
      const animationDuration = typeof cssDuration === "number" ? cssDuration : duration;
      let elapsed = time - started;
      if (movingElement && (nodeAnimation || elapsed < duration)) {
        elapsed = typeof cssTime === "number" ? cssTime : 0;
      }
      nodeProgress = animate ? Math.max(nodeProgress, Math.min(1, elapsed / animationDuration)) : 1;
      const progress = nodeProgress;
      const t = ease(progress);
      if (animationStateRef.current.cameraMoving) {
        void setViewport({
          x: mix(startViewport.x, endViewport.x, t),
          y: mix(startViewport.y, endViewport.y, t),
          zoom: mix(startViewport.zoom, endViewport.zoom, t),
        });
      }
      // Every frame id is stored in `frame`, which the effect cleanup cancels.
      // react-doctor-disable-next-line react-doctor/effect-raf-loop-needs-cancel
      if (progress < 1) frame = requestAnimationFrame(render);
      else if (routesReady) {
        animationStateRef.current.inFlight = false;
        setIsNodesMoving(false);
        displayedNodesRef.current = targets;
        setDisplayedNodes(targets);
      }
    };
    const next = buildTransitionNodes(targets, leaving, animate);
    displayedNodesRef.current = next;
    setDisplayedNodes(next);
    started = performance.now();
    // react-doctor-disable-next-line react-doctor/effect-raf-loop-needs-cancel
    if (returning && animate) frame = requestAnimationFrame(render);
    else render(started);
    const request = routeRequest(buildRoutingNodes(targets, measure));
    getConnectionRoutes(JSON.stringify(request), request).then(
      (nextRoutes) => {
        if (cancelled) return;
        setRoutes(nextRoutes);
        setIsViewportReady(true);
        routesReady = true;
        cancelAnimationFrame(frame);
        if (animate) frame = requestAnimationFrame(render);
        else render(performance.now());
      },
      (error: unknown) => {
        if (!cancelled) setRoutingError(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [
    nodes,
    isActive,
    selectedId,
    resetKey,
    navigation,
    viewportInitialized,
    nodesInitialized,
    width,
    height,
    getViewport,
    setViewport,
    getInternalNode,
    element,
  ]);

  if (routingError) throw routingError;
  // A user pan or zoom stops the camera from following the selection.
  const stopCameraFollow = () => {
    animationStateRef.current.cameraMoving = false;
  };
  const isMoving = isNodesMoving && viewportInitialized && nodesInitialized && Boolean(element);
  return { displayedNodes, routes, isMoving, origin, stopCameraFollow, setIsViewportMoving };
}

/**
 * Pans to whatever the keyboard focuses inside the graph. React Flow scrolls its own container
 * back after the browser scrolls to a focused element, so focus would otherwise stay off screen.
 */
function useRevealFocus(selectedId: string | null) {
  const { getViewport, setViewport } = useReactFlow();
  return (event: FocusEvent<HTMLDivElement>) => {
    const { currentTarget: frame, target } = event;
    if (!target.closest(".react-flow__viewport") || !target.matches(":focus-visible")) return;
    const bounds = frame.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const offset = { x: frame.scrollLeft - bounds.left, y: frame.scrollTop - bounds.top };
    const { top, detailsLeft, sheetHeight } = viewportSafeInsets(selectedId !== null);
    const next = revealViewport(
      getViewport(),
      {
        left: rect.left + offset.x,
        top: rect.top + offset.y,
        right: rect.right + offset.x,
        bottom: rect.bottom + offset.y,
      },
      {
        left: detailsLeft ?? 24,
        top,
        right: bounds.width - 24,
        bottom: bounds.height - (sheetHeight > 0 ? sheetHeight + 24 : 80),
      },
    );
    if (!next) return;
    void setViewport(next, { duration: prefersReducedMotion() ? 0 : 200 });
  };
}

export function MotionGraph<N extends Node>({
  nodes,
  edges,
  selectedId,
  resetKey,
  navigation,
  active = true,
  onFocusCapture,
  ...props
}: ReactFlowProps<N, Edge> & {
  nodes: N[];
  edges: Edge[];
  selectedId: string | null;
  resetKey: string;
  navigation: { semester: number } | null;
  active?: boolean;
}) {
  const { displayedNodes, routes, isMoving, origin, stopCameraFollow, setIsViewportMoving } =
    useMotionGraphRouting({
      nodes,
      edges,
      selectedId,
      resetKey,
      navigation,
      isActive: active,
    });

  const revealFocus = useRevealFocus(selectedId);
  // The course details list the same connections by name, so the lines are only decoration there.
  const visibleEdges = edges.map((edge) => ({
    ...edge,
    data: { ...edge.data, moving: isMoving, active },
    domAttributes: { ...edge.domAttributes, "aria-hidden": true },
  }));
  return (
    <GraphOrigin.Provider value={origin}>
      <ConnectionPaths.Provider value={routes}>
        <ReactFlow<N, Edge>
          {...props}
          data-graph-active={active}
          // Course buttons take the focus themselves; React Flow's own node and edge stops do nothing.
          nodesFocusable={false}
          edgesFocusable={false}
          disableKeyboardA11y
          onFocusCapture={(event) => {
            revealFocus(event);
            onFocusCapture?.(event);
          }}
          onMoveEnd={() => setIsViewportMoving(false)}
          onMoveStart={(event) => {
            setIsViewportMoving(true);
            if (event) stopCameraFollow();
          }}
          nodes={displayedNodes}
          edges={visibleEdges}
        />
      </ConnectionPaths.Provider>
    </GraphOrigin.Provider>
  );
}
