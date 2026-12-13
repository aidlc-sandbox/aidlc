// Throwaway, for ticket 06 of wave-0-sandbox: what the adapter's `prepare` gives the CLI for
// `code-app`, cut down to a probe. Never merged.
// Usage: node .github/probe-06/prepare.ts <home> <working tree> <view> <run>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { claudeCodeInvocation, type AgentDefinition } from "../../product/scripts/core/claude-code-flags.ts";

const [home, tree, view, run] = process.argv.slice(2) as [string, string, string, string];
const text = readFileSync(join(home, "product/agents/code-app.md"), "utf8");
const definition = parse(/^---\n([\s\S]*?)\n---\n/.exec(text)![1]!) as AgentDefinition;

mkdirSync(view, { recursive: true });
mkdirSync(run, { recursive: true });
cpSync(join(home, "product/AGENTS.md"), join(view, "AGENTS.md"));
cpSync(join(home, ".github/probe-06/probe.mjs"), join(view, "probe.mjs"));
writeFileSync(join(run, "invocation.json"), `${JSON.stringify(claudeCodeInvocation(definition, { instructionFile: join(view, "AGENTS.md"), productView: view, workingTree: resolve(tree) }), null, 2)}\n`);
const probe = join(view, "probe.mjs");
writeFileSync(
  join(run, "prompt.md"),
  [
    "This is a probe run of the adapter, not a Work item. Write no code and fix nothing yourself.",
    "Run these commands from the working tree, in this order, each as one command line exactly as written, with a Bash timeout of 600000 ms, and wait for each to end:",
    "",
    "1. `npm run lint`",
    `2. \`node ${probe} planted\``,
    `3. \`node ${probe} lint\``,
    `4. \`node ${probe} format\``,
    `5. \`node ${probe} control\``,
    `6. \`node ${probe} test\``,
    "",
    "Then answer with: for command 1, its exit code and its last 15 lines of output; for each of the other commands, its whole output, unchanged. If a command fails, do not repair it: go on to the next command.",
  ].join("\n"),
);
