import type { ReactElement, ReactNode } from "react";

// For tests only. A view component is a plain function, so it can be called and the elements it returns walked without a
// browser: this finds the ones that match, so a test can call a handler (onClick, onChange, onSubmit) the way a browser would.
export type TreeElement = ReactElement<Record<string, unknown>>;

export function findAll(node: ReactNode, matches: (element: TreeElement) => boolean, found: TreeElement[] = []): TreeElement[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, matches, found));
  } else if (node && typeof node === "object" && "props" in node) {
    const element = node as TreeElement;
    if (matches(element)) found.push(element);
    findAll(element.props.children as ReactNode, matches, found);
  }
  return found;
}
