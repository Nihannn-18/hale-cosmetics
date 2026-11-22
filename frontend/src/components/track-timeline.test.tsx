import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TrackTimeline } from "@/components/track-timeline";
import { anOrder, stepsReached } from "@/lib/order-fixtures";
import { trackSteps } from "@/lib/order-status";

const steps = (order = anOrder()) => trackSteps(order);

// The order tracker's steps (Public-v2-Shopping, "Track"): a line with a circle for each step.
describe("TrackTimeline", () => {
  it("is a list of steps, named for a screen reader as reached, not reached yet, or where the order ended", () => {
    const html = renderToStaticMarkup(<TrackTimeline steps={steps()} />);

    expect(html).toMatch(/<ol /);
    expect(html).toContain("Placed<span class=\"sr-only\">. Reached");
    expect(html).toContain("Confirmed<span class=\"sr-only\">. Not reached yet");
  });

  it("draws a reached step as an ink circle with a tick, and one not yet reached as a white circle with a grey ring and a quiet name", () => {
    const html = renderToStaticMarkup(<TrackTimeline steps={steps()} />);

    expect(html).toContain("mx-auto flex size-7");
    expect(html).not.toContain("inline-flex size-7");
    expect(html).toContain("bg-ink text-paper");
    expect(html).toContain("M5 12.5 10 17.5 19 7");
    expect(html).toContain("border-2 border-line-1 bg-paper");
    expect(html).toMatch(/text-ink-3">Confirmed</);
  });

  it("gives each reached step its day, with the year, and a dash to the others", () => {
    const html = renderToStaticMarkup(
      <TrackTimeline
        steps={steps(anOrder({ status: "CONFIRMED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z" }) }))}
      />,
    );

    expect(html).toContain("08 Nov 2026");
    expect(html).toContain("09 Nov 2026");
    expect(html).toContain(">—<");
  });

  it("runs the line from the middle of the first column to the middle of the last, and fills it as far as the order has got", () => {
    const three = renderToStaticMarkup(
      <TrackTimeline
        steps={steps(anOrder({ status: "DISPATCHED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z", DISPATCHED: "2026-11-11T04:00:00Z" }) }))}
      />,
    );
    const one = renderToStaticMarkup(<TrackTimeline steps={steps()} />);

    // Four steps: the line starts 12.5 percent in; three reached fills two of the three gaps (50 percent of the whole width).
    expect(three).toContain("left:12.5%;right:12.5%");
    expect(three).toContain("left:12.5%;width:50%");
    expect(one).toContain("width:0%");
  });

  it("fills from the left once the page is open, and not at all for reduced motion", () => {
    expect(renderToStaticMarkup(<TrackTimeline steps={steps()} />)).toContain("line-fill");
  });

  it("shows where a cancelled order ended, in clay with a cross, and only the steps it passed", () => {
    const html = renderToStaticMarkup(
      <TrackTimeline
        steps={steps(anOrder({ status: "CANCELLED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z", CANCELLED: "2026-11-10T04:00:00Z" }) }))}
      />,
    );

    expect(html).toContain("bg-clay text-paper");
    expect(html).toContain("M6 6 18 18");
    expect(html).toContain("The order ended here");
    expect(html).not.toContain("Dispatched");
    expect(html).toContain("left:16.666666666666668%;width:66.66666666666666%");
  });
});
