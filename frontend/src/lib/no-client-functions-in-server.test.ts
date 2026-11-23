import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// A file that starts with "use client" is a client module. A page or component drawn on the server may import its components (Next sends a
// reference to them) but cannot CALL a function or a constant that sits in one: that crashes the page in the built site ("Attempted to call
// ... from the server"), and a unit test that imports the file directly never sees it. The orders list failed this way once. So a server file
// imports from a client module only names that begin with a capital letter (a component or a type); helpers live in a plain module.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const SRC = join(__dirname, "..");
const files = sources(SRC);
const isClient = (text: string) => /^\s*(?:\/\/[^\n]*\n\s*)*["']use client["']/.test(text);

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  return [`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? null;
}

// import { A, type B, c as d } from "x": the names taken (type ones are free, they are gone after compiling).
function namesTaken(text: string): { names: string[]; spec: string }[] {
  return [...text.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)].map((match) => ({
    spec: match[2],
    names: match[1]
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part && !part.startsWith("type "))
      .map((part) => part.split(/\s+as\s+/)[0].trim()),
  }));
}

describe("a server file imports only components from a client module", () => {
  it("finds the source files it checks", () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((file) => isClient(readFileSync(file, "utf8")))).toBe(true);
  });

  it("calls nothing that sits in a client module", () => {
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      if (isClient(text)) return [];
      return namesTaken(text).flatMap(({ spec, names }) => {
        const target = resolve(file, spec);
        if (!target || !isClient(readFileSync(target, "utf8"))) return [];
        return names.filter((name) => !/^[A-Z]/.test(name)).map((name) => `${file.slice(SRC.length + 1)} takes ${name} from ${spec}`);
      });
    });

    expect(offenders).toEqual([]);
  });
});
