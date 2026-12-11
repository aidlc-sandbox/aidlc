// Executor of the `gh-aw` adapter's generation (core: core/gh-aw-workflow.ts, ADR-0013). Run by
// the developer, and by `test` with the same environment to fail on drift and on a compile error.
//
//   generate <environment> [<repository root>]
//     Writes .github/workflows/aidlc-agent-<agent>.md for every Agent definition under
//     product/agents/, from the environment file product/config/environments/<environment>.yaml,
//     removes the sources and lock files of an Agent that no longer exists, checks that the
//     `gh-aw` it runs is the version the environment file pins, and runs `gh aw compile`, which
//     writes the lock files and .github/aw/actions-lock.json. GH_AW names the `gh-aw` binary;
//     without it, `gh aw` is run. The developer commits everything it wrote.
//   version <environment> [<repository root>]
//     Prints the pinned `gh-aw` version, for `test` to install it.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { readEnvironment } from "./configuration.ts";
import type { FullAgentDefinition } from "./core/agent-work.ts";
import { ghAwLockPath, ghAwSourcePath, ghAwWorkflow, type GhAwEnvironment, type SkillSource } from "./core/gh-aw-workflow.ts";

type Environment = {
  runtime: string | null;
  engine: "claude" | "copilot" | null;
  versions: { claude_code_cli: string | null; gh_aw: string | null };
  threat_detection: boolean | null;
};

const SOURCE = /^aidlc-agent-(.+)\.md$/;
const LOCK = /^aidlc-agent-(.+)\.lock\.yml$/;

function fail(message: string): never {
  console.error(`::error::${message}`);
  process.exit(1);
}

function environmentOf(root: string, name: string): GhAwEnvironment {
  const value = readEnvironment(root, name) as Environment;
  const missing = [
    value.engine === null ? "engine" : null,
    value.versions.gh_aw === null ? "versions.gh_aw" : null,
    value.threat_detection === null ? "threat_detection" : null,
  ].filter((key): key is string => key !== null);
  if (missing.length > 0) fail(`the ${name} environment file has no value for ${missing.join(", ")} yet: the gh-aw workflows cannot be generated (ADR-0013, the move's step 1)`);
  return { name, engine: value.engine!, ghAw: value.versions.gh_aw!, claudeCodeCli: value.versions.claude_code_cli, threatDetection: value.threat_detection! };
}

function definitionOf(text: string, file: string): { definition: FullAgentDefinition; body: string } {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) fail(`${file} has no front matter`);
  return { definition: parse(match[1]!) as FullAgentDefinition, body: text.slice(match[0].length) };
}

/** A Skill's SKILL.md and the paths of its other files, templates first, in a stable order. */
function skillOf(root: string, name: string): SkillSource {
  const folder = join(root, "product/skills", name);
  if (!existsSync(join(folder, "SKILL.md"))) fail(`the Skill ${name} has no SKILL.md`);
  const files: Array<{ path: string; text: string }> = [];
  const walk = (relative: string): void => {
    for (const entry of readdirSync(join(folder, relative), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = relative === "" ? entry.name : `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (path !== "SKILL.md") files.push({ path, text: readFileSync(join(folder, path), "utf8") });
    }
  };
  walk("");
  return { name, text: readFileSync(join(folder, "SKILL.md"), "utf8"), files };
}

function ghAw(args: readonly string[], root: string): string {
  const binary = process.env["GH_AW"];
  const [command, prefix] = binary ? [binary, []] : ["gh", ["aw"]];
  try {
    return execFileSync(command, [...prefix, ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  } catch (error) {
    const out = (error as { stdout?: string }).stdout ?? "";
    if (out !== "") console.log(out);
    fail(`\`${[command, ...prefix, ...args].join(" ")}\` failed: see its output above`);
  }
}

function generate(root: string, name: string): void {
  const environment = environmentOf(root, name);
  const agents = readdirSync(join(root, "product/agents")).filter((f) => f.endsWith(".md")).sort();
  const instructions = readFileSync(join(root, "product/AGENTS.md"), "utf8");
  const written = new Set<string>();
  for (const file of agents) {
    const { definition, body } = definitionOf(readFileSync(join(root, "product/agents", file), "utf8"), file);
    const skills = definition.skills.map((skill) => skillOf(root, skill));
    const path = ghAwSourcePath(definition.name);
    writeFileSync(join(root, path), ghAwWorkflow({ definition, body, environment, instructions, skills }));
    written.add(definition.name);
    console.log(`wrote ${path}`);
  }
  const workflows = join(root, ".github/workflows");
  for (const file of readdirSync(workflows)) {
    const agent = file.match(SOURCE)?.[1] ?? file.match(LOCK)?.[1];
    if (agent !== undefined && !written.has(agent)) {
      rmSync(join(workflows, file));
      console.log(`removed .github/workflows/${file}`);
    }
  }

  const version = ghAw(["version"], root).match(/v\d+\.\d+\.\d+\S*/)?.[0];
  if (version !== environment.ghAw) fail(`gh-aw ${version ?? "(unknown version)"} would compile, and the ${name} environment pins ${environment.ghAw}`);
  // `--approve` accepts the secrets and actions a new source names: the review is this pull request's.
  ghAw(["compile", ...[...written].map((agent) => ghAwSourcePath(agent).split("/").at(-1)!.replace(/\.md$/, "")), "--approve"], root);
  for (const agent of written) {
    if (!existsSync(join(root, ghAwLockPath(agent)))) fail(`gh aw compile wrote no ${ghAwLockPath(agent)}`);
  }
}

const [command, name, root = "."] = process.argv.slice(2);
const usage = "usage: gh-aw.ts generate <environment> [<root>] | version <environment> [<root>]";
if (!name) fail(usage);
if (command === "generate") generate(root, name);
else if (command === "version") console.log(environmentOf(root, name).ghAw);
else fail(usage);
