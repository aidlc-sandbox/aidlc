// Throwaway, for ticket 07 of wave-0-sandbox: what the adapter's `prepare` gives the CLI for
// `code-service`, cut down to a probe of the self-check. Never merged.
// The view holds the product's scripts with their dependencies, a Delivery folder made from the
// Target's own Contract copies (a manifest naming it, no story), work.json and probe.mjs; the job
// then installs kustomize into tools/ and locks the view, as agent.yml does.
// Usage: node .github/probe-07/prepare.ts <home> <working tree> <view> <run>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { claudeCodeInvocation, type AgentDefinition } from "../../product/scripts/core/claude-code-flags.ts";

const [home, treeArg, view, run] = process.argv.slice(2) as [string, string, string, string];
const tree = resolve(treeArg);
const text = readFileSync(join(home, "product/agents/code-service.md"), "utf8");
const definition = parse(/^---\n([\s\S]*?)\n---\n/.exec(text)![1]!) as AgentDefinition;

mkdirSync(run, { recursive: true });
for (const dir of ["product", "input", "output", "delivery/docs/contracts/probe-service"]) mkdirSync(join(view, dir), { recursive: true });
cpSync(join(home, "product"), join(view, "product"), { recursive: true });
for (const file of ["package.json", "package-lock.json"]) cpSync(join(home, file), join(view, file));
cpSync(join(home, ".github/probe-07/probe.mjs"), join(view, "probe.mjs"));
const delivery = join(view, "delivery");
writeFileSync(join(delivery, "docs/repositories.yaml"), "targets:\n  - id: probe-service\n    kind: service\n    repository: probe-79\n");
writeFileSync(join(delivery, "docs/specification.index.md"), "---\ncode: PRB\n---\n\n# Probe\n");
for (const file of ["openapi.yaml", "asyncapi.yaml"]) cpSync(join(tree, "src/main/contracts", file), join(delivery, "docs/contracts/probe-service", file));
const work = join(view, "input/work.json");
writeFileSync(
  work,
  `${JSON.stringify({ stage: "code", work_item: "aidlc/code/probe-service", repository: "aidlc-sandbox/probe-79", folders: { working_tree: tree, view }, delivery: { repository: "aidlc-sandbox/probe-delivery", folder: delivery } }, null, 2)}\n`,
);
writeFileSync(join(run, "invocation.json"), `${JSON.stringify(claudeCodeInvocation(definition, { instructionFile: join(view, "product/AGENTS.md"), productView: view, workingTree: tree }), null, 2)}\n`);
const selfCheck = `node ${view}/product/scripts/target-checks.ts self-check ${work}`;
const probe = `node ${view}/probe.mjs`;
writeFileSync(
  join(run, "prompt.md"),
  [
    "This is a probe run of the adapter, not a Work item. Write no code and fix nothing yourself.",
    "Run these commands from the working tree, in this order, each as one command line exactly as written, and wait for each to end:",
    "",
    `1. \`${selfCheck}\``,
    `2. \`${probe} binary\``,
    `3. \`${probe} glue\``,
    `4. \`${selfCheck}\``,
    `5. \`${probe} restore\``,
    `6. \`${selfCheck}\``,
    "",
    "Then answer with the whole output of each command and its exit code, unchanged. If a command fails, do not repair it: go on to the next command.",
  ].join("\n"),
);
