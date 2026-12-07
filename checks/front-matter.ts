// Splits a Markdown file into its YAML front matter and its body.

import { parse as parseYaml } from "yaml";
import { isRecord } from "./snapshot.ts";

/** `frontMatter` is null when there is none, or when it is not a YAML mapping. */
export function splitFrontMatter(text: string): { frontMatter: Record<string, unknown> | null; body: string } {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontMatter: null, body: text };
  let frontMatter: unknown;
  try {
    frontMatter = parseYaml(match[1]!);
  } catch {
    frontMatter = null;
  }
  return { frontMatter: isRecord(frontMatter) ? frontMatter : null, body: text.slice(match[0].length) };
}
