import type { Plugin } from "vite";

/**
 * The edge routing worker only computes paths, but `@tisoap/react-flow-smart-edge` ships its router
 * and its React components in one file, so the worker also carried React, React Flow and D3. In
 * the worker those two imports resolve to these stand-ins: the path helpers are React Flow's own,
 * and the component parts are never called. An import missing here fails the build.
 */
const standIns: Record<string, (flowSystem: string) => string> = {
  "@xyflow/react": (flowSystem) => `
export { getBezierPath, Position } from ${JSON.stringify(flowSystem)};
export const BaseEdge = null, BezierEdge = null, SimpleBezierEdge = null, SmoothStepEdge = null;
export const StepEdge = null, StraightEdge = null;
export const useNodes = null, useReactFlow = null, useStore = null;`,
  react: () => `
export const createContext = () => null;
export const useCallback = null, useContext = null, useEffect = null, useMemo = null;
export const useRef = null, useState = null, useSyncExternalStore = null;`,
  "react/jsx-runtime": () => `export const Fragment = null, jsx = null, jsxs = null;`,
};

const prefix = "\0routing-worker:";

export function routingWorkerImports(): Plugin {
  return {
    name: "g13:routing-worker-imports",
    enforce: "pre",
    async resolveId(id, importer) {
      if (id in standIns) return prefix + id;
      if (!id.startsWith("d3-")) return undefined;
      // The path helpers use none of D3, which otherwise stays for the prototypes it patches.
      const d3 = await this.resolve(id, importer, { skipSelf: true });
      return d3 && { ...d3, moduleSideEffects: false };
    },
    async load(id) {
      if (!id.startsWith(prefix)) return undefined;
      const flow = await this.resolve("@xyflow/react", undefined, { skipSelf: true });
      const system = flow && (await this.resolve("@xyflow/system", flow.id, { skipSelf: true }));
      if (!system) throw new Error("Could not find @xyflow/system beside @xyflow/react");
      return { code: standIns[id.slice(prefix.length)](system.id), moduleSideEffects: false };
    },
  };
}
