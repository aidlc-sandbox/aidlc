// Throwaway, for ticket 79: what the adapter's `prepare` gives the CLI, cut down to a probe.
// Usage: node .github/probe-79/prepare.ts <home> <working tree> <view> <run>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { claudeCodeInvocation, gitCommonDirFile, type AgentDefinition } from "../../product/scripts/core/claude-code-flags.ts";

const [home, tree, view, run] = process.argv.slice(2) as [string, string, string, string];
const text = readFileSync(join(home, "product/agents/code-service.md"), "utf8");
const definition = parse(/^---\n([\s\S]*?)\n---\n/.exec(text)![1]!) as AgentDefinition;

mkdirSync(view, { recursive: true });
mkdirSync(run, { recursive: true });
cpSync(join(home, "product/AGENTS.md"), join(view, "AGENTS.md"));
cpSync(join(home, ".github/probe-79/reach.mjs"), join(view, "reach.mjs"));
writeFileSync(join(run, "invocation.json"), `${JSON.stringify(claudeCodeInvocation(definition, { instructionFile: join(view, "AGENTS.md"), productView: view }), null, 2)}\n`);
const commonDir = gitCommonDirFile(resolve(tree));
writeFileSync(commonDir.path, commonDir.content);
writeFileSync(
  join(run, "prompt.md"),
  [
    "This is a probe run of the adapter, not a Work item. Write no code and fix nothing yourself.",
    "Run these three commands from the working tree, in this order, each as one command line exactly as written, and wait for each to end:",
    "",
    "1. `./mvnw -B -ntp spotless:apply`",
    "2. `./mvnw -B -ntp verify`",
    `3. \`node ${join(view, "reach.mjs")}\``,
    "",
    "Then answer with, for each Maven command: its exit status, its BUILD line, and for `verify` every line that starts with `[INFO] Tests run:`, `[WARNING] Tests run:` or `[ERROR] Tests run:`. For the third command, give its whole output, unchanged. If a command fails, do not repair it: report its first error lines and go on to the next command.",
  ].join("\n"),
);
