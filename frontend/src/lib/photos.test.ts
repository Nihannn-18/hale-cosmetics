import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { PHOTOS, type PhotoSlot } from "@/lib/photos";

import { designFile } from "./design-v2-source";

// The seven stock photographs of the v2 design stand in until the owner sends her own salon photographs. Each sits in a slot whose
// shape does not depend on the picture, with its own focal point, so a swap is a file change and nothing else (Handover, "The
// photographs, slot by slot"). This checks the registry against the Handover's table and the credits file, and the files themselves.
const publicDirectory = new URL("../../public/", import.meta.url);
const slots = Object.keys(PHOTOS) as PhotoSlot[];

// The Handover's table uses the names the prototype had; "File names to use at build" gives the names the repository uses.
const BUILD_NAME: Record<string, string> = {
  "hero-dark.jpg": "hero-leaf-shadow.jpg",
  "intro-portrait.jpg": "intro-mask.jpg",
  "intro-serum.jpg": "intro-dropper-sunlight.jpg",
  "treatment-facial.jpg": "treatment-facial.jpg",
  "treatment-lips.jpg": "treatment-lips.jpg",
  "cta-room.jpg": "cta-ferns.jpg",
  "consultation.jpg": "consultation.jpg",
};

function handoverRows() {
  const handover = designFile("Handover-v2-Notes.dc.html");
  const start = handover.indexOf("const rows = [");
  const block = handover.slice(start, handover.indexOf("];", start));

  return [...block.matchAll(/file: '([^']+)', slot: '([^']+)', focal: '([^']+)'/g)].map((row) => {
    const [, wide, phone] = /^(\d+% \d+%)(?: \((\d+% \d+%) on the phone\))?/.exec(row[3]) ?? [];
    return { file: BUILD_NAME[row[1]], slot: row[2], focal: wide, focalPhone: phone };
  });
}

describe("the photograph registry", () => {
  it("has the seven photographs of the design, under the names the repository uses", () => {
    expect(slots).toHaveLength(7);
    expect(slots.map((slot) => PHOTOS[slot].file).sort()).toEqual(Object.values(BUILD_NAME).sort());
  });

  it.each(handoverRows())("$file has the focal point the Handover gives it", (row) => {
    const photo = Object.values(PHOTOS).find((candidate) => candidate.file === row.file);

    expect(photo, row.file).toBeDefined();
    expect(photo?.focal).toBe(row.focal);
    expect(photo?.focalPhone).toBe(row.focalPhone);
  });

  it("serves each photograph from /photos and describes it for a screen reader", () => {
    for (const photo of Object.values(PHOTOS)) {
      expect(photo.src).toBe(`/photos/${photo.file}`);
      expect(photo.alt.length).toBeGreaterThan(20);
      expect(photo.alt.endsWith(".")).toBe(true);
    }
  });

  it("never describes a photograph as a customer, a team member, a result or the salon's own room", () => {
    for (const photo of Object.values(PHOTOS)) {
      expect(photo.alt).not.toMatch(/\b(customer|client|our team|our staff|our clinic|our salon|result|before|after)\b/i);
    }
  });

  it("names the photographer and the page of each photograph, as the credits file does", () => {
    const credits = designFile("photo-credits.md");

    for (const photo of Object.values(PHOTOS)) {
      expect(credits, photo.file).toContain(photo.credit.source);
      expect(credits, photo.file).toContain(photo.credit.photographer);
    }
  });
});

describe("the photograph files", () => {
  it.each(slots.map((slot) => [PHOTOS[slot].file] as const))("%s is the photograph the design exported", (file) => {
    const credits = designFile("photo-credits.md");
    const row = credits.split("\n").find((line) => line.includes(`\`${file}\``));
    const hashed = /`([0-9a-f]{32}\.jpg)`/.exec(row ?? "")?.[1];

    expect(hashed, `no export for ${file} in photo-credits.md`).toBeDefined();

    const ours = readFileSync(new URL(`photos/${file}`, publicDirectory));
    const theirs = readFileSync(new URL(`../../design/claude-design-v2/assets/${hashed}`, publicDirectory));
    expect(createHash("md5").update(ours).digest("hex")).toBe(createHash("md5").update(theirs).digest("hex"));
  });

  it("are JPEGs, each under 400 KB, and under 2 MB all together (the page's weight is part of its speed)", () => {
    let total = 0;

    for (const photo of Object.values(PHOTOS)) {
      const path = fileURLToPath(new URL(`photos/${photo.file}`, publicDirectory));
      const bytes = readFileSync(path);

      expect(bytes[0]).toBe(0xff);
      expect(bytes[1]).toBe(0xd8);
      expect(statSync(path).size, photo.file).toBeLessThan(400 * 1024);
      total += statSync(path).size;
    }
    expect(total).toBeLessThan(2 * 1024 * 1024);
  });

  it("keep the owner's logo files that are already in public, unchanged from the design", () => {
    const dark = readFileSync(new URL("logo.png", publicDirectory));
    const white = readFileSync(new URL("logo-white.png", publicDirectory));
    const md5 = (bytes: Buffer) => createHash("md5").update(bytes).digest("hex");

    expect(md5(dark)).toBe(md5(readFileSync(new URL("../../design/claude-design-v2/assets/cb57eac4c4dd5fe2f3d94b22da15edce.png", publicDirectory))));
    expect(md5(white)).toBe(md5(readFileSync(new URL("../../design/claude-design-v2/assets/5646a8b714d755b5ed5ed7f2a9479cb7.png", publicDirectory))));
  });
});
