import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// Project rule: never hard-code hex colours in components. Colours come from the tokens in
// globals.css (Tailwind classes) or, for the product plate drawing, from product-plate.css.
const srcDir = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx|ts)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("components", () => {
  const files = sourceFiles(srcDir);

  it("finds the source files", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it("contain no hex colours", () => {
    const offenders = files
      .filter((file) => /#[0-9A-Fa-f]{3,8}\b/.test(readFileSync(file, "utf8").replace(/&#\d+;/g, "")))
      .map((file) => relative(srcDir, file));

    expect(offenders).toEqual([]);
  });
});
