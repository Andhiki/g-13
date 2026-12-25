import { Children, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

// The asChild part's props land on the single child element. Narrowing with isValidElement keeps
// the render contract explicit and fails loudly for invalid composition.
export function childElementOf(
  children: ReactNode,
  name: string,
): ReactElement<Record<string, unknown>> {
  const nodes = Children.toArray(children);
  const [node] = nodes;
  if (nodes.length !== 1 || !isValidElement<Record<string, unknown>>(node)) {
    throw new Error(`${name} with asChild takes exactly one child element.`);
  }
  return node;
}

export function asChildRender(asChild: boolean | undefined, children: ReactNode, name: string) {
  return asChild
    ? { render: childElementOf(children, name), children: undefined }
    : { render: undefined, children };
}

// Legacy Radix focus callbacks fired with a cancelable event and delegated focus to the caller when
// prevented. The closest ui-sdk equivalent is initialFocus/finalFocus: run the callback, and when
// prevented, treat whatever it focused as the focus target.
export function focusTargetAfterCallback(
  handler: (event: Event) => void,
  type: string,
): () => HTMLElement | null {
  return () => {
    const event = new Event(type, { cancelable: true });
    handler(event);
    if (event.defaultPrevented) {
      return document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    return null;
  };
}
