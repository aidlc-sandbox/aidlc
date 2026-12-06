// Reads a directory tree into a snapshot. Paths are relative to `root`, with `/` separators.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { FileEntry } from "./snapshot.ts";

const SKIPPED = new Set([".git", "node_modules", ".idea"]);

export function readTree(root: string, start = "."): FileEntry[] {
  const entries: FileEntry[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIPPED.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        entries.push({ path: relative(root, full).split(sep).join("/"), text: readFileSync(full, "utf8") });
      }
    }
  };
  walk(join(root, start));
  return entries.sort((a, b) => a.path.localeCompare(b.path));
}
