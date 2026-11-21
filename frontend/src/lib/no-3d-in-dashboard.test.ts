import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// Project rule: no 3D in the owner dashboard (docs/04, the hale-frontend skill). This follows every import from
// the dashboard's pages, through the components they use, and fails if any path leads to the 3D library or to
// the scene files, so the rule cannot be broken by an import three levels down.
const srcDir = fileURLToPath(new URL("..", import.meta.url));
const adminDir = join(srcDir, "app", "admin");

const FORBIDDEN_PACKAGES = ["three", "@react-three/fiber", "@react-three/drei"];
const FORBIDDEN_FILES = [
  "components/bottle-scene",
  "components/scene-panel",
  "components/scene-canvas",
  "components/splash",
  "components/splash-gate",
  "lib/scene-motion",
  "lib/scene-palette",
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function resolveLocal(from: string, specifier: string): string | undefined {
  const base = specifier.startsWith("@/") ? join(srcDir, specifier.slice(2)) : join(dirname(from), specifier);
  for (const candidate of [`${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) {
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

function importsOf(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found = [...text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)];
  return found.map((match) => match[1]);
}

// Every module reachable from the dashboard's own files, plus every package they import.
function reachable(entries: string[]): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [...entries];

  while (queue.length > 0) {
    const file = queue.pop()!;
    if (files.has(file)) continue;
    files.add(file);

    for (const specifier of importsOf(file)) {
      if (specifier.startsWith("@/") || specifier.startsWith(".")) {
        const local = resolveLocal(file, specifier);
        if (local) queue.push(local);
      } else {
        packages.add(specifier);
      }
    }
  }
  return { files, packages };
}

describe("the owner dashboard", () => {
  const { files, packages } = reachable(sourceFiles(adminDir));
  const relative = [...files].map((file) => file.slice(srcDir.length).replace(/\.tsx?$/, ""));

  it("is checked from its real pages: the walk reaches the pages and the shared form pieces", () => {
    expect(relative).toContain("app/admin/login/page");
    expect(relative).toContain("components/auth-forms");
    expect(relative).toContain("components/product-plate");
    expect(files.size).toBeGreaterThan(20);
  });

  it("never imports the 3D library", () => {
    for (const name of FORBIDDEN_PACKAGES) {
      expect([...packages].filter((p) => p === name || p.startsWith(`${name}/`))).toEqual([]);
    }
  });

  it("never reaches the 3D scene files", () => {
    for (const forbidden of FORBIDDEN_FILES) {
      expect(relative).not.toContain(forbidden);
    }
  });
});
