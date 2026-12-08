// Reads the Artifacts of a Delivery repository: each Markdown file's path and its parsed YAML
// front matter. Shared by the executors of the Artifact checks.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { CONTRACTS, type ContractFile } from "./core/architecture.ts";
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

/** Every Markdown file directly under `directory` with its front matter and its body, sorted by path. */
export function readArtifactsWithBody(root: string, directory: string): Array<Artifact & { body: string }> {
  const dir = join(root, directory);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const text = readFileSync(join(dir, name), "utf8");
      const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
      return { path: `${directory}/${name}`, frontMatter: frontMatterOf(text), body: match ? text.slice(match[0].length) : text };
    });
}

/** A YAML file under `root`, parsed, or why it could not be. */
export function readYaml(root: string, path: string): { value: unknown } | { error: string } {
  try {
    return { value: parse(readFileSync(join(root, path), "utf8")) as unknown };
  } catch (error) {
    return { error: `does not parse as YAML: ${(error as Error).message.split("\n")[0]}` };
  }
}

/** Every file of every Contract folder under docs/contracts/, parsed. */
export function readContracts(root: string): ContractFile[] {
  const contracts: ContractFile[] = [];
  const dir = join(root, CONTRACTS);
  if (!existsSync(dir)) return contracts;
  for (const target of readdirSync(dir).sort()) {
    if (!statSync(join(dir, target)).isDirectory()) {
      contracts.push({ target, file: "", error: "is a file: a Contract lives in a folder named after its Target" });
      continue;
    }
    for (const file of readdirSync(join(dir, target)).sort()) {
      const parsed = readYaml(root, `${CONTRACTS}/${target}/${file}`);
      contracts.push("value" in parsed ? { target, file, value: parsed.value } : { target, file, error: parsed.error });
    }
  }
  return contracts;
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
