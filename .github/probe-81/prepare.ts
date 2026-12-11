// Throwaway, for ticket 81: never merged. Two executions of the pinned CLI with the adapter's
// arguments and a small `max_turns`, each asking for rounds of parallel reads.
// Usage: node .github/probe-81/prepare.ts <working tree> <view> <run>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { claudeCodeInvocation, type AgentDefinition } from "../../product/scripts/core/claude-code-flags.ts";

const [tree, view, run] = process.argv.slice(2) as [string, string, string];
mkdirSync(tree, { recursive: true });
mkdirSync(view, { recursive: true });
const words = ["alder", "birch", "cedar", "elm", "fir", "hazel", "larch", "oak"];
words.forEach((word, i) => writeFileSync(join(tree, `f${i + 1}.txt`), `${word}\n`));
writeFileSync(join(view, "AGENTS.md"), "This is a probe of a turn limit. Follow the prompt exactly.\n");

const cases = [
  {
    id: "stop",
    maxTurns: 2,
    prompt: "In your first message, call Read on f1.txt, f2.txt and f3.txt in parallel, three calls in one message. In your second message, call Read on f4.txt, f5.txt and f6.txt in parallel. In your third message, call Read on f7.txt and f8.txt in parallel. Then answer with the eight words.",
  },
  {
    id: "success",
    maxTurns: 3,
    prompt: "In your first message, call Read on f1.txt, f2.txt, f3.txt and f4.txt in parallel, four calls in one message. In your second message, call Read on f5.txt, f6.txt, f7.txt and f8.txt in parallel. In your third message, call no tool: answer with the eight words.",
  },
];
for (const c of cases) {
  const definition: AgentDefinition = { name: `probe-${c.id}`, model: "sonnet", effort: "low", tools: ["read", "search"], timeout: 10, max_turns: c.maxTurns };
  const dir = join(run, c.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "invocation.json"), `${JSON.stringify(claudeCodeInvocation(definition, { instructionFile: join(view, "AGENTS.md"), productView: view, workingTree: resolve(tree) }), null, 2)}\n`);
  writeFileSync(join(dir, "prompt.md"), `${c.prompt}\n`);
}
