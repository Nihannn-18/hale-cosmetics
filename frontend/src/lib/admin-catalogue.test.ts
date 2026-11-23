import { describe, expect, it } from "vitest";

import {
  ALT_REQUIRED,
  GATE_NOTE,
  gateChip,
  isThreeByFour,
  isWholeList,
  matchesProductShow,
  matchesServiceShow,
  notThreeByFour,
  offerChip,
  offerLabel,
  parseProductShow,
  parseServiceShow,
  photoChip,
  photoStateChip,
  PRODUCT_FILTERS,
  productCounts,
  productsHref,
  ratioWords,
  savedHref,
  savedNotice,
  SERVICE_FILTERS,
  serviceCounts,
  servicesHref,
  shopChip,
  stockChip,
} from "@/lib/admin-catalogue";

describe("PRODUCT_FILTERS", () => {
  it("are the board's four pills, in its order", () => {
    expect(PRODUCT_FILTERS.map((filter) => filter.label)).toEqual(["All", "On the shop", "Hidden", "Out of stock"]);
    expect(PRODUCT_FILTERS.map((filter) => filter.show)).toEqual([undefined, "live", "hidden", "out"]);
  });
});

describe("parseProductShow", () => {
  it("reads each of the three words exactly", () => {
    for (const show of ["live", "hidden", "out"]) expect(parseProductShow(show)).toBe(show);
  });

  it("is no filter for anything else, whatever its case or shape", () => {
    for (const value of [undefined, "", "Live", "HIDDEN", "all", "live ", "out,live"]) expect(parseProductShow(value), String(value)).toBeUndefined();
  });

  it("takes the first when the address repeats it", () => {
    expect(parseProductShow(["hidden", "live"])).toBe("hidden");
    expect(parseProductShow(["nonsense", "live"])).toBeUndefined();
    expect(parseProductShow([])).toBeUndefined();
  });
});

describe("productsHref", () => {
  it("is the plain list for All and the filtered one for the rest", () => {
    expect(productsHref(undefined)).toBe("/admin/products");
    expect(productsHref("live")).toBe("/admin/products?show=live");
    expect(productsHref("hidden")).toBe("/admin/products?show=hidden");
    expect(productsHref("out")).toBe("/admin/products?show=out");
  });
});

const live = { active: true, inStock: true };
const hidden = { active: false, inStock: true };
const out = { active: true, inStock: false };
const hiddenAndOut = { active: false, inStock: false };

describe("matchesProductShow", () => {
  it("keeps everything for All", () => {
    for (const product of [live, hidden, out, hiddenAndOut]) expect(matchesProductShow(product, undefined)).toBe(true);
  });

  it("keeps the active ones for On the shop, and the others for Hidden", () => {
    expect([live, hidden, out, hiddenAndOut].map((product) => matchesProductShow(product, "live"))).toEqual([true, false, true, false]);
    expect([live, hidden, out, hiddenAndOut].map((product) => matchesProductShow(product, "hidden"))).toEqual([false, true, false, true]);
  });

  it("keeps the ones that are not in stock for Out of stock, hidden or not", () => {
    expect([live, hidden, out, hiddenAndOut].map((product) => matchesProductShow(product, "out"))).toEqual([false, false, true, true]);
  });
});

describe("productCounts", () => {
  it("counts each pill from the list", () => {
    expect(productCounts([live, live, hidden, out, hiddenAndOut])).toEqual({ all: 5, live: 3, hidden: 2, out: 2 });
    expect(productCounts([])).toEqual({ all: 0, live: 0, hidden: 0, out: 0 });
  });
});

describe("isWholeList", () => {
  it("is true while the page holds every product the API has, and false when it holds only some", () => {
    expect(isWholeList(16, 16)).toBe(true);
    expect(isWholeList(0, 0)).toBe(true);
    expect(isWholeList(101, 100)).toBe(false);
  });
});

describe("the product chips", () => {
  it("say whether it is in stock: the shop shows one that is not with an Out of stock chip", () => {
    expect(stockChip({ inStock: true })).toEqual({ word: "In stock", tone: "done" });
    expect(stockChip({ inStock: false })).toEqual({ word: "Out of stock", tone: "stopped" });
  });

  it("say whether the shop shows it", () => {
    expect(shopChip({ active: true })).toEqual({ word: "Shown", tone: "done" });
    expect(shopChip({ active: false })).toEqual({ word: "Hidden", tone: "neutral" });
  });

  it("say whether it has the owner's photograph", () => {
    expect(photoChip({ imageUrl: "http://localhost:8080/media/products/a.png" })).toEqual({ word: "Yours", tone: "done" });
    expect(photoChip({ imageUrl: null })).toEqual({ word: "Missing", tone: "waiting" });
  });
});

describe("SERVICE_FILTERS", () => {
  it("are the board's three pills, in its order", () => {
    expect(SERVICE_FILTERS.map((filter) => filter.label)).toEqual(["All", "Offered", "Withdrawn"]);
    expect(SERVICE_FILTERS.map((filter) => filter.show)).toEqual([undefined, "live", "withdrawn"]);
  });

  it("are read from the address by their exact words, the first when repeated", () => {
    expect(parseServiceShow("live")).toBe("live");
    expect(parseServiceShow("withdrawn")).toBe("withdrawn");
    expect(parseServiceShow(["withdrawn", "live"])).toBe("withdrawn");
    for (const value of [undefined, "", "Live", "offered", "hidden"]) expect(parseServiceShow(value), String(value)).toBeUndefined();
  });

  it("link to the plain list and the filtered ones", () => {
    expect(servicesHref(undefined)).toBe("/admin/services");
    expect(servicesHref("live")).toBe("/admin/services?show=live");
    expect(servicesHref("withdrawn")).toBe("/admin/services?show=withdrawn");
  });

  it("keep the offered ones for Offered and the others for Withdrawn, and count each", () => {
    const services = [{ active: true }, { active: true }, { active: false }];

    expect(services.map((service) => matchesServiceShow(service, "live"))).toEqual([true, true, false]);
    expect(services.map((service) => matchesServiceShow(service, "withdrawn"))).toEqual([false, false, true]);
    expect(services.map((service) => matchesServiceShow(service, undefined))).toEqual([true, true, true]);
    expect(serviceCounts(services)).toEqual({ all: 3, live: 2, withdrawn: 1 });
  });
});

describe("the service chips and gate words", () => {
  it("say a consultation comes first for a treatment (R1) and never for the consultation", () => {
    expect(gateChip("TREATMENT")).toEqual({ word: "Required", tone: "waiting" });
    expect(gateChip("CONSULTATION")).toEqual({ word: "Not needed", tone: "neutral" });
  });

  it("say whether the site offers it", () => {
    expect(offerChip({ active: true })).toEqual({ word: "Offered", tone: "done" });
    expect(offerChip({ active: false })).toEqual({ word: "Withdrawn", tone: "stopped" });
  });

  it("have a note for each kind, the treatment's being about the owner's recorded outcome", () => {
    expect(GATE_NOTE.TREATMENT).toBe(
      "The treatment page shows the gate box. Only a customer whose consultation you recorded as suitable sees the request button turned on.",
    );
    expect(GATE_NOTE.CONSULTATION).toBe("Anyone can request this one straight away. The consultation itself is the service that has no gate.");
  });

  it("name the offer switch for the kind", () => {
    expect(offerLabel("TREATMENT")).toBe("Offer this treatment");
    expect(offerLabel("CONSULTATION")).toBe("Offer this consultation");
  });
});

describe("isThreeByFour", () => {
  it("is true for a portrait 3 wide to 4 tall, at any size", () => {
    expect(isThreeByFour(900, 1200)).toBe(true);
    expect(isThreeByFour(1500, 2000)).toBe(true);
    expect(isThreeByFour(30, 40)).toBe(true);
  });

  it("allows a pixel or two of rounding, and no more than 1.5 percent", () => {
    expect(isThreeByFour(1200, 1601)).toBe(true);
    expect(isThreeByFour(1200, 1550)).toBe(false);
    expect(isThreeByFour(1200, 1650)).toBe(false);
  });

  it("is false for another shape, and for no size at all", () => {
    expect(isThreeByFour(1600, 1200)).toBe(false);
    expect(isThreeByFour(1000, 1000)).toBe(false);
    expect(isThreeByFour(1080, 1350)).toBe(false);
    expect(isThreeByFour(0, 0)).toBe(false);
    expect(isThreeByFour(100, 0)).toBe(false);
  });
});

describe("ratioWords", () => {
  it("writes a shape that reduces to small numbers as a ratio", () => {
    expect(ratioWords(1600, 1200)).toBe("4:3");
    expect(ratioWords(1000, 1000)).toBe("1:1");
    expect(ratioWords(1080, 1350)).toBe("4:5");
    expect(ratioWords(3000, 2000)).toBe("3:2");
  });

  it("writes any other shape as its size", () => {
    expect(ratioWords(1234, 987)).toBe("1234 × 987 px");
  });
});

describe("notThreeByFour", () => {
  it("says what the shape is, what the shop will do, and that nothing is blocked", () => {
    const advisory = notThreeByFour(1600, 1200);

    expect(advisory.lead).toBe("This photograph is 4:3, not 3:4.");
    expect(advisory.rest).toContain("the shop will crop the middle of it");
    expect(advisory.rest).toContain("If the bottle is near an edge it will be cut.");
    expect(advisory.rest).toContain("nothing is blocked");
  });
});

describe("photoStateChip", () => {
  it("is the board's three words and tones", () => {
    expect(photoStateChip("none")).toEqual({ word: "Missing", tone: "waiting" });
    expect(photoStateChip("ok")).toEqual({ word: "Yours, 3:4", tone: "done" });
    expect(photoStateChip("odd")).toEqual({ word: "Not 3:4", tone: "waiting" });
  });
});

describe("the words after saving", () => {
  it("send the owner back to the list with what happened in the address", () => {
    expect(savedHref("/admin/products", "added")).toBe("/admin/products?saved=added");
    expect(savedHref("/admin/services", "saved")).toBe("/admin/services?saved=saved");
  });

  it("say it from the address, and only for the two known words", () => {
    expect(savedNotice("Product", "added")).toBe("Product added");
    expect(savedNotice("Product", "saved")).toBe("Product saved");
    expect(savedNotice("Service", ["added", "saved"])).toBe("Service added");
    for (const value of [undefined, "", "1", "<b>hi</b>", "Added"]) expect(savedNotice("Product", value), String(value)).toBeNull();
  });

  it("ask for a photo description in the board's words", () => {
    expect(ALT_REQUIRED).toBe("Write a photo description before you save. The shop cannot publish a picture without one.");
  });
});
