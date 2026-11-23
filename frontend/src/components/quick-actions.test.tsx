import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { QuickActions } from "@/components/quick-actions";

describe("QuickActions", () => {
  it("draws what it wraps with one notice for the whole list, in the dashboard's glass at the top centre, saying nothing yet", () => {
    const html = renderToStaticMarkup(
      <QuickActions>
        <p>the list</p>
      </QuickActions>,
    );

    expect(html).toContain("<p>the list</p>");
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain("glass-app");
    expect(html).toContain("left-1/2");
    expect(html).toContain("opacity-0");
  });
});
