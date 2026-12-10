// Throwaway, for ticket 79: what the adapter's `prepare` gives the CLI, cut down to a probe.
// Usage: node .github/probe-79/prepare.ts <home> <working tree> <view> <run>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { claudeCodeInvocation, gitCommonDirFile, type AgentDefinition } from "../../product/scripts/core/claude-code-flags.ts";

const [home, tree, view, run, variant] = process.argv.slice(2) as [string, string, string, string, string];
const text = readFileSync(join(home, "product/agents/code-service.md"), "utf8");
const definition = parse(/^---\n([\s\S]*?)\n---\n/.exec(text)![1]!) as AgentDefinition;

mkdirSync(view, { recursive: true });
mkdirSync(run, { recursive: true });
cpSync(join(home, "product/AGENTS.md"), join(view, "AGENTS.md"));
cpSync(join(home, ".github/probe-79/reach.mjs"), join(view, "reach.mjs"));
const invocation = claudeCodeInvocation(definition, { instructionFile: join(view, "AGENTS.md"), productView: view });
const commonDir = gitCommonDirFile(resolve(tree));
if (variant === "file") writeFileSync(commonDir.path, commonDir.content);
if (variant === "env") invocation.env["GIT_COMMON_DIR"] = commonDir.content.trim();
writeFileSync(join(run, "invocation.json"), `${JSON.stringify(invocation, null, 2)}\n`);
writeFileSync(
  join(run, "prompt.md"),
  [
    "This is a probe run of the adapter, not a Work item. Write no code and fix nothing yourself.",
    "Run these three commands from the working tree, in this order, each as one command line exactly as written, and wait for each to end:",
    "",
    `1. \`node ${join(view, "reach.mjs")} git\``,
    "2. `./mvnw -B -ntp spotless:apply`",
    `3. \`node ${join(view, "reach.mjs")} git\``,
    "",
    "Then answer with the whole output of the first and the third command, unchanged, and for the Maven command its BUILD line and its first `[ERROR]` line if any. If a command fails, do not repair it: report its first error lines and go on to the next command.",
  ].join("\n"),
);
