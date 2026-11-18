import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { StockButtonsView } from "@/components/stock-buttons";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";
import type { StockTab } from "@/lib/inventory";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof StockButtonsView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return { tab: "materials", materials: [aMaterial()], suppliers: [aSupplier()], open: null, onOpen: () => {}, onClose: () => {}, ...overrides };
}

const labels = (tab: StockTab) => [...renderToStaticMarkup(<StockButtonsView {...props({ tab })} />).matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((match) => match[1]);

// The buttons in the header: the design's two, and where something can be added, a third.
describe("StockButtonsView", () => {
  it("has the design's Manual adjustment and Record purchase on every tab, in that order", () => {
    for (const tab of ["materials", "movements", "low-stock", "report", "suppliers"] as const) {
      const shown = labels(tab);

      expect(shown.slice(-2), tab).toEqual(["Manual adjustment", "Record purchase"]);
    }
  });

  it("adds New material on the Materials tab only", () => {
    expect(labels("materials")).toEqual(["New material", "Manual adjustment", "Record purchase"]);
    expect(labels("movements")).toEqual(["Manual adjustment", "Record purchase"]);
    expect(labels("low-stock")).toEqual(["Manual adjustment", "Record purchase"]);
    expect(labels("report")).toEqual(["Manual adjustment", "Record purchase"]);
  });

  it("adds New supplier on the Suppliers tab only", () => {
    expect(labels("suppliers")).toEqual(["New supplier", "Manual adjustment", "Record purchase"]);
    expect(labels("materials")).not.toContain("New supplier");
  });

  it("draws Record purchase dark and the others as outlines, as the design does", () => {
    const html = renderToStaticMarkup(<StockButtonsView {...props()} />);

    expect(html).toMatch(/bg-espresso-900[^>]*>Record purchase</);
    expect(html).toMatch(/border-espresso-900\/30[^>]*>Manual adjustment</);
    expect(html).toMatch(/border-espresso-900\/30[^>]*>New material</);
  });

  it("opens the dialog of the button that was pressed", () => {
    const onOpen = vi.fn();
    const tree = StockButtonsView(props({ tab: "materials", onOpen }));
    const press = (text: string) => findAll(tree, (element) => element.type === "button" && element.props.children === text)[0].props.onClick as () => void;

    press("New material")();
    press("Manual adjustment")();
    press("Record purchase")();

    expect(onOpen.mock.calls.map((call) => call[0])).toEqual(["material", "adjustment", "purchase"]);

    const suppliers = StockButtonsView(props({ tab: "suppliers", onOpen }));
    (findAll(suppliers, (element) => element.type === "button" && element.props.children === "New supplier")[0].props.onClick as () => void)();
    expect(onOpen).toHaveBeenLastCalledWith("supplier");
  });

  it("draws no dialog while none is open", () => {
    expect(renderToStaticMarkup(<StockButtonsView {...props()} />)).not.toContain("<dialog");
  });
});
