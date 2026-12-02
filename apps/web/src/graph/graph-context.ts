import { createContext } from "react";
import type { XYPosition } from "@xyflow/react";
import type { RoutingResult } from "./connection-routing.worker";

export const ConnectionPaths = createContext<RoutingResult>(new Map());

export const GraphOrigin = createContext<XYPosition>({ x: 0, y: 0 });
