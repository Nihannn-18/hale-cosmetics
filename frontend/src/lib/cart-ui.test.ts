import { describe, expect, it, vi } from "vitest";

import { addedMessage, createCartUi, opensDrawer, outcomeMessage, TOAST_MS, type Timers } from "@/lib/cart-ui";

// A clock the test controls: setTimer remembers what to run and when, and runTimers(ms) lets that much time pass.
function fakeTimers() {
  let now = 0;
  let next = 1;
  const pending = new Map<number, { at: number; run: () => void }>();
  const timers: Timers = {
    set(run, ms) {
      const id = next++;
      pending.set(id, { at: now + ms, run });
      return id;
    },
    clear(handle) {
      pending.delete(handle as number);
    },
  };
  return {
    timers,
    pending: () => pending.size,
    pass(ms: number) {
      now += ms;
      for (const [id, timer] of [...pending]) {
        if (timer.at <= now) {
          pending.delete(id);
          timer.run();
        }
      }
    },
  };
}

// What the cart's drawer and the "Added to cart" notice need to share between the header's bag icon, the product pages' buttons
// and the drawer itself: whether the drawer is open, and the notice that is showing.
describe("createCartUi", () => {
  it("starts with the drawer closed and no notice", () => {
    const ui = createCartUi(fakeTimers().timers);

    expect(ui.getSnapshot()).toEqual({ open: false, toast: null });
  });

  it("opens and closes the drawer", () => {
    const ui = createCartUi(fakeTimers().timers);

    ui.openDrawer();
    expect(ui.getSnapshot().open).toBe(true);
    ui.closeDrawer();
    expect(ui.getSnapshot().open).toBe(false);
  });

  it("tells a listener once for each real change, and not for asking for what already is", () => {
    const ui = createCartUi(fakeTimers().timers);
    const listener = vi.fn();
    ui.subscribe(listener);

    ui.openDrawer();
    ui.openDrawer();
    ui.closeDrawer();
    ui.closeDrawer();

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("gives back the very same state until something changes (React compares by identity)", () => {
    const ui = createCartUi(fakeTimers().timers);
    const before = ui.getSnapshot();

    ui.closeDrawer();
    expect(ui.getSnapshot()).toBe(before);
    ui.openDrawer();
    expect(ui.getSnapshot()).not.toBe(before);
  });

  it("stops telling a listener that unsubscribed", () => {
    const ui = createCartUi(fakeTimers().timers);
    const listener = vi.fn();
    const stop = ui.subscribe(listener);

    stop();
    ui.openDrawer();

    expect(listener).not.toHaveBeenCalled();
  });

  it("shows a notice and takes it away after the design's three seconds and a bit", () => {
    const clock = fakeTimers();
    const ui = createCartUi(clock.timers);

    ui.showToast("Added to cart — Alpha Arbutin Serum");
    expect(ui.getSnapshot().toast?.message).toBe("Added to cart — Alpha Arbutin Serum");

    clock.pass(TOAST_MS - 1);
    expect(ui.getSnapshot().toast).not.toBeNull();
    clock.pass(1);
    expect(ui.getSnapshot().toast).toBeNull();
    expect(TOAST_MS).toBe(3200);
  });

  it("starts the time again when a new notice replaces the old one, and keeps only one timer", () => {
    const clock = fakeTimers();
    const ui = createCartUi(clock.timers);

    ui.showToast("First");
    clock.pass(3000);
    ui.showToast("Second");
    expect(clock.pending()).toBe(1);
    clock.pass(3000);

    expect(ui.getSnapshot().toast?.message).toBe("Second");
    clock.pass(TOAST_MS - 3000);
    expect(ui.getSnapshot().toast).toBeNull();
  });

  it("gives every notice its own id, so the same words twice are still two notices", () => {
    const ui = createCartUi(fakeTimers().timers);

    ui.showToast("Added to cart — Serum");
    const first = ui.getSnapshot().toast?.id;
    ui.showToast("Added to cart — Serum");

    expect(ui.getSnapshot().toast?.id).not.toBe(first);
  });

  it("takes a notice away at once when asked, and forgets its timer", () => {
    const clock = fakeTimers();
    const ui = createCartUi(clock.timers);

    ui.showToast("Added");
    ui.hideToast();

    expect(ui.getSnapshot().toast).toBeNull();
    expect(clock.pending()).toBe(0);
  });

  it("leaves the notice alone when the drawer opens or closes, and the drawer alone when a notice comes", () => {
    const ui = createCartUi(fakeTimers().timers);

    ui.showToast("Added");
    ui.openDrawer();
    expect(ui.getSnapshot().toast?.message).toBe("Added");
    ui.closeDrawer();
    ui.showToast("Again");
    ui.openDrawer();
    ui.showToast("And again");
    expect(ui.getSnapshot().open).toBe(true);
  });
});

describe("addedMessage", () => {
  it("is the design's words: Added to cart, a dash, the product", () => {
    expect(addedMessage("Alpha Arbutin Serum")).toBe("Added to cart — Alpha Arbutin Serum");
  });
});

describe("outcomeMessage", () => {
  it("says Added to cart for a product that went in", () => {
    expect(outcomeMessage("added", "Alpha Arbutin Serum")).toBe("Added to cart — Alpha Arbutin Serum");
  });

  it("says when the most that can be ordered of a product is reached", () => {
    expect(outcomeMessage("capped", "Alpha Arbutin Serum")).toBe("Your cart has the most you can order of Alpha Arbutin Serum (20).");
  });

  it("says when the cart already holds the most different products, and what to do", () => {
    expect(outcomeMessage("full", "Alpha Arbutin Serum")).toBe("Your cart is full (20 different products). Remove one to add this.");
  });
});

// The header's bag is a link to /cart for anyone whose browser does not run the page's scripts, and for opening in a new tab. A plain
// click opens the drawer instead; on the cart and checkout pages, which are the cart, the link just goes where it says.
describe("opensDrawer", () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

  it("opens the drawer for a plain left click on an ordinary page", () => {
    expect(opensDrawer(plain, "/")).toBe(true);
    expect(opensDrawer(plain, "/shop/4")).toBe(true);
  });

  it.each([
    ["a middle click", { button: 1 }],
    ["a click with Command", { metaKey: true }],
    ["a click with Control", { ctrlKey: true }],
    ["a click with Shift", { shiftKey: true }],
    ["a click with Alt", { altKey: true }],
  ])("leaves %s to the browser (a new tab or window)", (_name, change) => {
    expect(opensDrawer({ ...plain, ...change }, "/")).toBe(false);
  });

  it("does not open a drawer on top of the cart page or the checkout", () => {
    expect(opensDrawer(plain, "/cart")).toBe(false);
    expect(opensDrawer(plain, "/checkout")).toBe(false);
    expect(opensDrawer(plain, "/checkout/confirmed")).toBe(false);
  });

  it("does not take /carts or /checkouts for the cart", () => {
    expect(opensDrawer(plain, "/cartoons")).toBe(true);
  });
});
