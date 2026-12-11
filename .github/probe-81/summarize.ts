// Throwaway, for ticket 81: what each transcript shows next to its limit.
// Usage: node .github/probe-81/summarize.ts <run>
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { agentRecord } from "../../product/scripts/core/agent-record.ts";

const run = process.argv[2]!;
for (const id of readdirSync(run).sort()) {
  const text = readFileSync(join(run, id, "transcript.jsonl"), "utf8");
  const args = JSON.parse(readFileSync(join(run, id, "invocation.json"), "utf8")).args as string[];
  const events = text.split("\n").filter((l) => l.trim() !== "").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const result = events.filter((e) => e.type === "result");
  const toolUses = events.filter((e) => e.type === "assistant").flatMap((e) => e.message?.content ?? []).filter((c: { type: string }) => c.type === "tool_use").length;
  const toolResults = events.filter((e) => e.type === "user").length;
  const record = agentRecord(text);
  console.log(`| ${id} | ${args[args.indexOf("--max-turns") + 1]} | ${record.turns} | ${toolUses} | ${toolResults} | ${result.map((r) => r.num_turns).join(", ")} | ${result.map((r) => `${r.subtype} ${r.stop_reason ?? ""} ${(r.errors ?? []).join("; ")}`).join(", ")} | ${record.outcome} |`);
}
