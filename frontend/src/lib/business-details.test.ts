import { afterEach, describe, expect, it, vi } from "vitest";

import { loadBusinessDetails, parseBusinessDetails } from "@/lib/business-details";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const NOTHING = { email: null, addressLines: [], openingHours: [] };

// What the Visit us section may show about the business, from GET /business. The API leaves out what the owner has not
// set, and the page must show nothing for it (never a placeholder), so anything missing or malformed is simply nothing.
describe("parseBusinessDetails", () => {
  it("reads the email, the address lines and the opening hours", () => {
    const details = parseBusinessDetails({
      name: "HALE Cosmetics & Aesthetics",
      phone: "0777654756",
      email: "hello@example.lk",
      addressLines: ["No. 12, Galle Road", "Colombo 03"],
      openingHours: [
        { days: "Monday - Friday", hours: "9.00 - 18.00" },
        { days: "Sunday", hours: "Closed" },
      ],
    });

    expect(details).toEqual({
      email: "hello@example.lk",
      addressLines: ["No. 12, Galle Road", "Colombo 03"],
      openingHours: [
        { days: "Monday - Friday", hours: "9.00 - 18.00" },
        { days: "Sunday", hours: "Closed" },
      ],
    });
  });

  it("takes nothing from the name and the phone, which the pages already have", () => {
    expect(parseBusinessDetails({ name: "Other", phone: "0711111111" })).toEqual(NOTHING);
  });

  it("has no email when the API sent none, a blank one, or something that is not text", () => {
    expect(parseBusinessDetails({}).email).toBeNull();
    expect(parseBusinessDetails({ email: "" }).email).toBeNull();
    expect(parseBusinessDetails({ email: "   " }).email).toBeNull();
    expect(parseBusinessDetails({ email: 42 }).email).toBeNull();
    expect(parseBusinessDetails({ email: null }).email).toBeNull();
  });

  it("trims the email", () => {
    expect(parseBusinessDetails({ email: "  hello@example.lk " }).email).toBe("hello@example.lk");
  });

  it("keeps the address lines in order, trimmed, and drops blank ones and anything that is not text", () => {
    expect(parseBusinessDetails({ addressLines: [" No. 12 ", "", "  ", 7, null, "Colombo 03"] }).addressLines).toEqual([
      "No. 12",
      "Colombo 03",
    ]);
  });

  it("has no address lines when the field is missing or is not a list", () => {
    expect(parseBusinessDetails({}).addressLines).toEqual([]);
    expect(parseBusinessDetails({ addressLines: "No. 12, Galle Road" }).addressLines).toEqual([]);
  });

  it("keeps the opening hours in order and trims each part", () => {
    expect(
      parseBusinessDetails({
        openingHours: [
          { days: " Saturday ", hours: " 9.00 - 15.00 " },
          { days: "Sunday", hours: "Closed" },
        ],
      }).openingHours,
    ).toEqual([
      { days: "Saturday", hours: "9.00 - 15.00" },
      { days: "Sunday", hours: "Closed" },
    ]);
  });

  it("drops an opening hours entry that lacks its days or its hours, or is not an object", () => {
    expect(
      parseBusinessDetails({
        openingHours: [
          { days: "Monday" },
          { hours: "9.00" },
          { days: " ", hours: "9.00" },
          { days: "Tuesday", hours: "" },
          { days: 1, hours: 2 },
          "Wednesday = 9.00",
          null,
          { days: "Thursday", hours: "9.00 - 18.00" },
        ],
      }).openingHours,
    ).toEqual([{ days: "Thursday", hours: "9.00 - 18.00" }]);
  });

  it("has no opening hours when the field is missing or is not a list", () => {
    expect(parseBusinessDetails({}).openingHours).toEqual([]);
    expect(parseBusinessDetails({ openingHours: { days: "Monday", hours: "9.00" } }).openingHours).toEqual([]);
  });

  it("is nothing at all for an answer that is not an object", () => {
    expect(parseBusinessDetails(null)).toEqual(NOTHING);
    expect(parseBusinessDetails(undefined)).toEqual(NOTHING);
    expect(parseBusinessDetails("hello")).toEqual(NOTHING);
    expect(parseBusinessDetails(42)).toEqual(NOTHING);
    expect(parseBusinessDetails([])).toEqual(NOTHING);
  });
});

describe("loadBusinessDetails", () => {
  it("asks the API's public /business endpoint", async () => {
    const fetchMock = vi.fn(async () => Response.json({ email: "hello@example.lk", addressLines: ["No. 12"], openingHours: [] }));
    vi.stubGlobal("fetch", fetchMock);

    const details = await loadBusinessDetails();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe("http://localhost:8080/api/v1/business");
    expect(details).toEqual({ email: "hello@example.lk", addressLines: ["No. 12"], openingHours: [] });
  });

  it("is nothing, and says why in the log, when the API cannot be reached", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));

    expect(await loadBusinessDetails()).toEqual(NOTHING);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("is nothing when the API answers with a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })));

    expect(await loadBusinessDetails()).toEqual(NOTHING);
  });
});
