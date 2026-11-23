import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Tailwind finds a class by reading the source as plain text. A class put together in a template string, a prefix kept in a constant and
// the class after it (`${STACK}flex`), is never seen as a whole, so its rule is never made and the page quietly lacks it (the v2 Table's
// stacking was missing from the built site for this reason). Every variant prefix has to be written next to its class.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const SRC = join(__dirname, "..");
const files = sources(SRC);

// A string that is nothing but a variant prefix: "@max-[900px]/page:", "md:", "hover:", "pointer-coarse:".
const PREFIX_ONLY = /(?:=|:)\s*"(?:@(?:min|max)-\[[^\]"]+\](?:\/[\w-]+)?|[a-z][\w-]*(?:-\[[^\]"]+\])?):"/g;

describe("Tailwind classes are written whole", () => {
  it("finds the source files it checks", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("keeps no variant prefix in a constant to be glued to a class later", () => {
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...text.matchAll(PREFIX_ONLY)].map((match) => `${file.slice(SRC.length + 1)}: ${match[0].trim()}`);
    });

    expect(offenders).toEqual([]);
  });

  it("does not glue a class to an interpolated prefix", () => {
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...text.matchAll(/\$\{(?:STACK|PREFIX|VARIANT|NARROW|WIDE|BP)\}[a-z[]/g)].map((match) => `${file.slice(SRC.length + 1)}: ${match[0]}`);
    });

    expect(offenders).toEqual([]);
  });
});
