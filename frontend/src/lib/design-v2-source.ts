import { readFileSync } from "node:fs";

// Test support: reads the v2 designs in design/claude-design-v2/ so the tests can check globals.css against them. The designs are
// the source of truth (CLAUDE.md, "Frontend designs"); nothing in the app imports this file.
const designDirectory = new URL("../../../design/claude-design-v2/", import.meta.url);

export function designFile(name: string): string {
  return readFileSync(new URL(name, designDirectory), "utf8");
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity);
}

// The text a person reads on a board: scripts and styles dropped, one line per block, table cells joined with " | ".
export function visibleLines(html: string): string[] {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|table|ul)>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/t[dh]>/g, " | ")
    .replace(/<[^>]+>/g, " ");

  return decode(text)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

export type FinalToken = { name: string; value: string; use: string };

// Every row of the Handover page's "Final tokens" tables: a token name that starts with two dashes, its value, where it is used.
export function finalTokens(): FinalToken[] {
  const handover = designFile("Handover-v2-Notes.dc.html");
  const rows = handover.matchAll(/<td[^>]*>\s*(--[a-z0-9-]+)\s*<\/td>\s*<td[^>]*>([^<]*)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g);

  return [...rows].map((row) => ({
    name: row[1],
    value: decode(row[2]).trim(),
    use: decode(row[3].replace(/<[^>]+>/g, "")).trim(),
  }));
}

// The text of a CSS block that starts at `opening` (for example "@utility t-h1 {"), braces balanced, or undefined.
export function cssBlock(css: string, opening: string): string | undefined {
  const start = css.indexOf(opening);
  if (start < 0) return undefined;

  let depth = 0;
  for (let index = start + opening.length - 1; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(start + opening.length, index);
    }
  }
  return undefined;
}
