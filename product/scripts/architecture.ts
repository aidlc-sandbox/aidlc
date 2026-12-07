// Executor of the Architecture checks (core: core/architecture.ts). Run from the root of a
// Delivery repository, or give its path, with a checkout of the Reference repository at the
// pinned tag holding at least the Standards (for `decisions`) or the Devkit index (for
// `manifest`).
//
//   decisions <reference checkout> [root]
//     The architecture decisions under docs/adr/: identifiers, status, sections, and the
//     Standards rules they apply and deviate from. Reads the code from
//     docs/specification.index.md, the Standards through standards/index.yaml, and the Target
//     identifiers from docs/repositories.yaml when it parses.
//   manifest <reference checkout> [root]
//     docs/repositories.yaml against product/schemas/repository-manifest.schema.json, its
//     scaffolders against devkit/index.yaml, its decisions and Contracts under docs/contracts/.
//
// Exits non-zero and prints every problem when the check fails. Required checks on the
// Architecture pull request, and part of the self-checks of the Skills `architecture-decision`
// and `contract`.
// Usage: node product/scripts/architecture.ts decisions <reference checkout>

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { frontMatterOf, report } from "./artifacts.ts";
import { checkDecisions, checkManifest, CONTRACTS, DECISIONS, MANIFEST, standardsRulesOf, type ContractFile, type Decision } from "./core/architecture.ts";
import type { Problem } from "./core/coverage.ts";

const INDEX = "docs/specification.index.md";
const SCHEMA = new URL("../schemas/repository-manifest.schema.json", import.meta.url);
const [command, reference, root = ".", ...rest] = process.argv.slice(2);

function finish(problems: Problem[], ok: string): void {
  for (const p of problems) report(p.path, p.message);
  if (problems.length === 0) console.log(`ok   ${ok}`);
}

function entries(file: string): Array<Record<string, unknown>> {
  const value = parse(readFileSync(file, "utf8")) as { entries?: unknown } | null;
  return Array.isArray(value?.entries) ? (value.entries as Array<Record<string, unknown>>) : [];
}

function decisionsOf(): Decision[] {
  const dir = join(root, DECISIONS);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const text = readFileSync(join(dir, name), "utf8");
      const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
      return { path: `${DECISIONS}/${name}`, frontMatter: frontMatterOf(text), body: match ? text.slice(match[0].length) : text };
    });
}

function readYaml(path: string): { value: unknown } | { error: string } {
  try {
    return { value: parse(readFileSync(join(root, path), "utf8")) as unknown };
  } catch (error) {
    return { error: `does not parse as YAML: ${(error as Error).message.split("\n")[0]}` };
  }
}

function decisions(ref: string): void {
  const index = existsSync(join(root, INDEX)) ? frontMatterOf(readFileSync(join(root, INDEX), "utf8")) : null;
  const code = index?.["code"];
  if (typeof code !== "string") {
    report(INDEX, "is missing or has no `code`: the decisions' identifiers are qualified by it");
    return;
  }
  const standardsIndex = join(ref, "standards/index.yaml");
  if (!existsSync(standardsIndex)) {
    report("standards/index.yaml", `is missing under ${ref}: check out the Reference repository at the pinned tag`);
    return;
  }
  const standardsRules = entries(standardsIndex).flatMap((e) => {
    const file = join(ref, String(e["file"]));
    if (existsSync(file)) return standardsRulesOf(readFileSync(file, "utf8"));
    report(String(e["file"]), "is missing in the Reference checkout: its rules cannot be read");
    return [];
  });
  const manifest = existsSync(join(root, MANIFEST)) ? readYaml(MANIFEST) : null;
  const targets =
    manifest !== null && "value" in manifest && Array.isArray((manifest.value as { targets?: unknown } | null)?.targets)
      ? ((manifest.value as { targets: unknown[] }).targets.map((t) => (t as { id?: unknown } | null)?.id).filter((id) => typeof id === "string") as string[])
      : null;
  const all = decisionsOf();
  finish(checkDecisions({ code, decisions: all, standardsRules, targets }), `${all.length} architecture decisions are well formed and cite only rules of the Standards`);
}

function manifest(ref: string): void {
  const devkitIndex = join(ref, "devkit/index.yaml");
  if (!existsSync(devkitIndex)) {
    report("devkit/index.yaml", `is missing under ${ref}: check out the Reference repository at the pinned tag`);
    return;
  }
  const contracts: ContractFile[] = [];
  const dir = join(root, CONTRACTS);
  if (existsSync(dir)) {
    for (const target of readdirSync(dir).sort()) {
      if (!statSync(join(dir, target)).isDirectory()) {
        contracts.push({ target, file: "", error: "is a file: a Contract lives in a folder named after its Target" });
        continue;
      }
      for (const file of readdirSync(join(dir, target)).sort()) {
        const parsed = readYaml(`${CONTRACTS}/${target}/${file}`);
        contracts.push("value" in parsed ? { target, file, value: parsed.value } : { target, file, error: parsed.error });
      }
    }
  }
  const all = decisionsOf();
  const problems = checkManifest({
    manifest: existsSync(join(root, MANIFEST)) ? readYaml(MANIFEST) : { error: "is missing" },
    schema: JSON.parse(readFileSync(SCHEMA, "utf8")) as object,
    devkit: entries(devkitIndex).map((e) => String(e["id"])),
    decisions: all.map((d) => d.frontMatter?.["id"]).filter((id) => typeof id === "string") as string[],
    contracts,
  });
  finish(problems, `the repository manifest validates, and its scaffolders, decisions and Contracts exist`);
}

if ((command === "decisions" || command === "manifest") && reference !== undefined && rest.length === 0) {
  if (command === "decisions") decisions(reference);
  else manifest(reference);
} else {
  console.error("usage: architecture.ts decisions <reference checkout> [root] | manifest <reference checkout> [root]");
  process.exitCode = 2;
}
