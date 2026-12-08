// Executor of the `covers` coverage check (core: core/coverage.ts). Run from the root of a
// Delivery repository, or give its path.
//
//   plan [root]
//     Every rule of docs/specification.index.md is in some epic's `covers` (docs/epics/) or
//     excluded in docs/plan.md with a reason. The required check on Planning pull requests.
//   epic <epic-id> [root]
//     Every rule of that epic's `covers` is in one of its stories' `covers` (docs/stories/,
//     by their `epic`). stories.ts runs the same level in the required check `stories`.
//
// Exits non-zero and prints every uncovered rule when the check fails.
// Usage: node product/scripts/coverage.ts plan

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readArtifact, readArtifacts, report } from "./artifacts.ts";
import { checkEpicCoverage, checkPlanCoverage, rulesOfIndex, type Problem } from "./core/coverage.ts";

const INDEX = "docs/specification.index.md";
const PLAN = "docs/plan.md";
const [command, ...args] = process.argv.slice(2);

function finish(problems: Problem[], ok: string): void {
  for (const p of problems) report(p.path, p.message);
  if (problems.length === 0) console.log(`ok   ${ok}`);
}

if (command === "plan" && args.length <= 1) {
  const root = args[0] ?? ".";
  const plan = readArtifact(root, PLAN);
  if (!existsSync(join(root, INDEX))) report(INDEX, "is missing: the coverage check reads the rules from it");
  else if (plan === null) report(PLAN, "is missing");
  else {
    const rules = rulesOfIndex(readFileSync(join(root, INDEX), "utf8"));
    if (rules.length === 0) report(INDEX, "lists no rule");
    else finish(checkPlanCoverage({ rules, plan, epics: readArtifacts(root, "docs/epics") }), `every one of ${rules.length} rules is covered by an epic or excluded in the Plan`);
  }
} else if (command === "epic" && args.length >= 1 && args.length <= 2) {
  const [epicId, root = "."] = args as [string, string?];
  const epic = readArtifacts(root, "docs/epics").find((a) => a.frontMatter?.["id"] === epicId);
  if (epic === undefined) report("docs/epics", `holds no epic with id ${epicId}`);
  else finish(checkEpicCoverage({ epic, stories: readArtifacts(root, "docs/stories") }), `every rule of ${epicId}'s \`covers\` is covered by one of its stories`);
} else {
  console.error("usage: coverage.ts plan [root] | epic <epic-id> [root]");
  process.exitCode = 2;
}
