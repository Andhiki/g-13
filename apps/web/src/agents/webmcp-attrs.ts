import type { FormHTMLAttributes } from "react";

/**
 * Returns WebMCP declarative attributes (`toolname`, `tooldescription`) typed as
 * form props so JSX lint rules allow standard DOM attributes not yet in React's list.
 */
export function webMcpFormProps(
  toolname: string,
  tooldescription: string,
): FormHTMLAttributes<HTMLFormElement> {
  return { toolname, tooldescription };
}
