import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Pager } from "@/components/ui/pager";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

// The table of the v2 design (DS-v2-Components.dc.html, "Stepper, table, pager"), at the dashboard's density. Below 900 px of its page
// container the columns would run past the card and cut Status off, so every row stacks instead: the reference on its own line and
// the other fields wrapping beneath it (Handover, the consistency audit).
const STACK = "@max-[900px]/page:";

function table(waiting = false) {
  return renderToStaticMarkup(
    <Table>
      <THead>
        <tr>
          <Th>Reference</Th>
          <Th>Total</Th>
        </tr>
      </THead>
      <TBody>
        <Tr waiting={waiting}>
          <Td>ORD-000123</Td>
          <Td>Rs. 13,950</Td>
        </Tr>
      </TBody>
    </Table>,
  );
}

describe("Table", () => {
  it("is a real table with a light grey header of quiet headings in sentence case", () => {
    const html = table();

    expect(html).toContain("<table");
    expect(html).toContain("<thead");
    expect(html).toMatch(/<th[^>]*>Reference<\/th>/);
    expect(html).toMatch(/<th[^>]*text-ink-3[^>]*>/);
    expect(html).toContain("bg-paper-3");
    expect(html).not.toContain("uppercase");
  });

  it("scopes each heading to its column, so a screen reader reads a cell with its heading", () => {
    expect(table()).toMatch(/<th[^>]*scope="col"/);
  });

  it("rules each row with a hairline and tints a row on hover", () => {
    const html = table();

    expect(html).toContain("border-t border-line-1");
    expect(html).toContain("hover:bg-paper-2");
  });

  it("can tint a row that waits for the owner", () => {
    expect(table(true)).toMatch(/<tr[^>]*bg-amber-tint/);
    expect(table(false)).not.toMatch(/<tr[^>]*bg-amber-tint/);
  });

  it("stacks every row below 900 px of its page container: no header, a flow of fields, the first on its own line", () => {
    const html = table();

    expect(html).toContain(`${STACK}block`);
    expect(html).toContain(`${STACK}hidden`);
    expect(html).toContain(`${STACK}flex`);
    expect(html).toContain(`${STACK}flex-wrap`);
    expect(html).toContain(`${STACK}first:basis-full`);
  });

  it("scrolls inside its own box if it must, and never makes the page scroll sideways", () => {
    expect(table()).toContain("overflow-x-auto");
  });
});

describe("Pager", () => {
  it("has Newer and Older as quiet round buttons around the page number", () => {
    const html = renderToStaticMarkup(
      <Pager page={2} newer={{ href: "/admin/orders", label: "Newer orders" }} older={{ href: "/admin/orders?page=3", label: "Older orders" }} />,
    );

    expect(html).toMatch(/<a[^>]*href="\/admin\/orders"[^>]*>Newer orders<\/a>/);
    expect(html).toMatch(/<a[^>]*href="\/admin\/orders\?page=3"[^>]*>Older orders<\/a>/);
    expect(html).toContain("Page 2");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("border-line-1");
  });

  it("is 44 px high and has the one focus ring", () => {
    const html = renderToStaticMarkup(<Pager page={1} older={{ href: "/x?page=2", label: "Older" }} />);

    expect(html).toContain("h-action");
    expect(html).toContain("focus-visible:focus-ring");
  });

  it("shows only the way there is, and nothing at all on a single page", () => {
    const first = renderToStaticMarkup(<Pager page={1} older={{ href: "/x?page=2", label: "Older" }} />);
    const none = renderToStaticMarkup(<Pager page={1} />);

    expect(first).toContain("Older");
    expect(first).not.toContain("Newer");
    expect(none).toBe("");
  });

  it("is navigation a screen reader can find", () => {
    expect(renderToStaticMarkup(<Pager page={1} older={{ href: "/x?page=2", label: "Older" }} />)).toMatch(/<nav[^>]*aria-label="Pages"/);
  });
});
