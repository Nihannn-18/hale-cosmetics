import { describe, expect, it, vi } from "vitest";

import { EMPTY_CART, serialiseCart, type CartProduct } from "@/lib/cart";
import type { Product } from "@/lib/catalogue";
import { addProduct, createCartStore, type StorageLike } from "@/lib/cart-store";

const KEY = "hale-cart-v1";

function product(id: number): CartProduct {
  return {
    id,
    name: `Product ${id}`,
    sizeLabel: "15 ml",
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
  };
}

// A stand-in for localStorage that records what was written.
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return storage;
}

// The browser's cart: one place that holds it, saves it in localStorage, and tells the page when it changes. It is built
// from a storage it is handed, so these tests need no browser.
describe("createCartStore", () => {
  it("starts empty when nothing was saved", () => {
    expect(createCartStore(fakeStorage()).getSnapshot()).toEqual(EMPTY_CART);
  });

  it("adds a product and saves the cart", () => {
    const storage = fakeStorage();
    const store = createCartStore(storage);

    const outcome = store.add(product(4), 2);

    expect(outcome).toBe("added");
    expect(store.getSnapshot().lines).toEqual([{ product: product(4), quantity: 2 }]);
    expect(storage.data.get(KEY)).toBe(serialiseCart(store.getSnapshot()));
  });

  it("is still there after a reload, which is a new store over the same storage", () => {
    const storage = fakeStorage();
    createCartStore(storage).add(product(4), 3);

    const afterReload = createCartStore(storage);

    expect(afterReload.getSnapshot().lines[0]).toEqual({ product: product(4), quantity: 3 });
  });

  it("changes a quantity, removes a line, and clears the cart (and the saved copy)", () => {
    const storage = fakeStorage();
    const store = createCartStore(storage);
    store.add(product(4), 2);
    store.add(product(9), 1);

    store.setQuantity(4, 5);
    expect(store.getSnapshot().lines.map((l) => l.quantity)).toEqual([5, 1]);

    store.remove(9);
    expect(store.getSnapshot().lines.map((l) => l.product.id)).toEqual([4]);

    store.clear();
    expect(store.getSnapshot()).toEqual(EMPTY_CART);
    expect(storage.data.has(KEY)).toBe(false);
  });

  it("passes on what the cart said about an add that did not all fit", () => {
    const store = createCartStore(fakeStorage());
    store.add(product(4), 19);

    expect(store.add(product(4), 5)).toBe("capped");
    expect(store.getSnapshot().lines[0].quantity).toBe(20);
  });

  it("starts empty, and does not crash, when what was saved is damaged", () => {
    const store = createCartStore(fakeStorage({ [KEY]: "{not json" }));

    expect(store.getSnapshot()).toEqual(EMPTY_CART);
    expect(store.add(product(4), 1)).toBe("added");
  });

  it("keeps working in memory when the browser will not give or take storage", () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const store = createCartStore(blocked);

    expect(store.getSnapshot()).toEqual(EMPTY_CART);
    store.add(product(4), 2);
    expect(store.getSnapshot().lines).toHaveLength(1);
    store.clear();
    expect(store.getSnapshot()).toEqual(EMPTY_CART);
  });

  it("works with no storage at all (the server, or a private window)", () => {
    const store = createCartStore(null);

    store.add(product(4), 1);

    expect(store.getSnapshot().lines).toHaveLength(1);
  });

  it("gives the very same snapshot until something changes, because the page compares snapshots by identity", () => {
    const store = createCartStore(fakeStorage());
    store.add(product(4), 2);
    const first = store.getSnapshot();

    expect(store.getSnapshot()).toBe(first);
    store.setQuantity(77, 3); // not in the cart: nothing changes
    store.remove(88);
    expect(store.getSnapshot()).toBe(first);
    store.setQuantity(4, 3);
    expect(store.getSnapshot()).not.toBe(first);
  });

  it("tells subscribers about a change, once, and not about a change that changed nothing", () => {
    const store = createCartStore(fakeStorage());
    const listener = vi.fn();
    store.subscribe(listener);

    store.add(product(4), 1);
    expect(listener).toHaveBeenCalledTimes(1);

    store.remove(99);
    store.setQuantity(99, 2);
    expect(listener).toHaveBeenCalledTimes(1);

    store.clear();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stops telling a subscriber who unsubscribed", () => {
    const store = createCartStore(fakeStorage());
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();

    store.add(product(4), 1);

    expect(listener).not.toHaveBeenCalled();
  });

  it("picks up a change another tab made, when told to look again", () => {
    const storage = fakeStorage();
    const mine = createCartStore(storage);
    const theirs = createCartStore(storage);
    const listener = vi.fn();
    mine.subscribe(listener);

    theirs.add(product(4), 2);
    expect(mine.getSnapshot()).toEqual(EMPTY_CART);
    mine.refresh();

    expect(mine.getSnapshot().lines).toEqual([{ product: product(4), quantity: 2 }]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not make a new snapshot, or tell anyone, when looking again finds the same cart", () => {
    const storage = fakeStorage();
    const store = createCartStore(storage);
    store.add(product(4), 2);
    const snapshot = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);

    store.refresh();

    expect(store.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
  });

  it("goes empty when another tab cleared the cart", () => {
    const storage = fakeStorage();
    const mine = createCartStore(storage);
    mine.add(product(4), 2);
    createCartStore(storage).clear();

    mine.refresh();

    expect(mine.getSnapshot()).toEqual(EMPTY_CART);
  });
});

describe("addProduct", () => {
  const SERUM: Product = {
    id: 4,
    name: "Alpha Arbutin Serum",
    description: "A long description",
    howToUse: "Two drops",
    sizeLabel: "15 ml",
    price: "2000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock: true,
  };

  it("puts a product page's product in the cart in the quantity chosen, and says how it went", () => {
    const storage = fakeStorage();
    const store = createCartStore(storage);

    const outcome = addProduct(store, SERUM, 3);

    expect(outcome).toBe("added");
    expect(store.getSnapshot().lines).toEqual([
      {
        product: {
          id: 4,
          name: "Alpha Arbutin Serum",
          sizeLabel: "15 ml",
          categoryName: "Serums",
          packagingType: "DROPPER",
          imageUrl: null,
          imageAlt: null,
        },
        quantity: 3,
      },
    ]);
  });

  it("keeps the price, the stock and the long texts out of the cart, and so out of storage", () => {
    const storage = fakeStorage();

    addProduct(createCartStore(storage), SERUM, 1);

    const saved = storage.data.get(KEY) ?? "";
    expect(saved).not.toContain("2000");
    expect(saved).not.toContain("inStock");
    expect(saved).not.toContain("A long description");
  });

  it("says when the cart is full or the most is reached", () => {
    const store = createCartStore(fakeStorage());
    addProduct(store, SERUM, 20);

    expect(addProduct(store, SERUM, 1)).toBe("capped");
  });
});
