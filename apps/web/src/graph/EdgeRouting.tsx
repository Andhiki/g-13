import { useContext } from "react";
import { BaseEdge } from "@xyflow/react";
import type { Edge, EdgeProps } from "@xyflow/react";
import { ConnectionPaths } from "./graph-context";

export function RoutedEdge(
  props: EdgeProps<Edge<{ visible: boolean; charging: boolean; moving: boolean; active: boolean }>>,
) {
  const paths = useContext(ConnectionPaths);
  const path = paths.get(props.id)?.path;
  const { opacity = 1, ...style } = props.style ?? {};
  if (!path || props.data?.visible === false) return null;
  const hidden = Boolean(props.data?.moving);
  return (
    <g
      style={{
        opacity: hidden ? 0 : Number(opacity),
        transition: hidden || props.data?.active === false ? "none" : "opacity 150ms ease-out",
      }}
      className="motion-reduce:transition-none"
    >
      <BaseEdge
        id={props.id}
        path={path}
        interactionWidth={props.interactionWidth}
        className="transition-[stroke,stroke-width,opacity] duration-150 motion-reduce:transition-none"
        style={style}
      />
      {props.data?.charging && (
        <path
          d={path}
          pathLength={1}
          className="pointer-events-none animate-[course-connection-charge_9s_linear_infinite] fill-none stroke-[3] [stroke-linecap:round] [stroke-dasharray:0.012_0.988] motion-reduce:hidden"
          style={{
            stroke: "var(--color-text-strong-950)",
            animationPlayState:
              props.data.moving || props.data.active === false ? "paused" : "running",
          }}
        />
      )}
    </g>
  );
}
