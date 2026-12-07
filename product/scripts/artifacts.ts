// Reads the Artifacts of a Delivery repository: each Markdown file's path and its parsed YAML
// front matter. Shared by the executors of the Artifact checks.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { Artifact } from "./core/coverage.ts";

/** The Artifact at `path` under `root`, or null when the file does not exist. */
export function readArtifact(root: string, path: string): Artifact | null {
  const file = join(root, path);
  if (!existsSync(file)) return null;
  return { path, frontMatter: frontMatterOf(readFileSync(file, "utf8")) };
}

/** Every Markdown Artifact directly under `directory`, sorted by path; none when it is missing. */
export function readArtifacts(root: string, directory: string): Artifact[] {
  const dir = join(root, directory);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => readArtifact(root, `${directory}/${name}`)!);
}

/** The front matter as a mapping; null when there is none or it is not a YAML mapping. */
export function frontMatterOf(text: string): Record<string, unknown> | null {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return null;
  try {
    const value: unknown = parse(match[1]!);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Prints a problem, as a GitHub annotation in Actions, and marks the process failed. */
export function report(path: string, message: string): void {
  console.log(process.env["GITHUB_ACTIONS"] ? `::error file=${path}::${message}` : `${path}: ${message}`);
  process.exitCode = 1;
}
