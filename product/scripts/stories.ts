// Executor of the stories check (core: core/stories.ts). Run from the root of a Delivery
// repository, or give its path.
//
//   <epic-id> [root]
//     That epic's stories under docs/stories/: identifiers, `covers`, `decisions`, the Tasks
//     with their Targets and Contract operations, the body's sections, and the coverage of the
//     epic's `covers`. Fails when the epic has no story. The required check on that epic's
//     Stories pull request, and the self-check of the Skill `story-with-tasks`.
//   all [root]
//     Every story, and the coverage of every epic that has stories. The required check on any
//     other pull request; with no story yet it has nothing to check.
//
// Reads the code and the identifiers from docs/specification.index.md, the epics from
// docs/epics/, the decisions from docs/adr/, the Targets from docs/repositories.yaml and the
// operations from docs/contracts/. Exits non-zero and prints every problem when the check fails.
// Usage: node product/scripts/stories.ts DEP-E01

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { frontMatterOf, readArtifacts, readArtifactsWithBody, readContracts, readYaml, report } from "./artifacts.ts";
import { contractOperations, DECISIONS, MANIFEST } from "./core/architecture.ts";
import { checkStories, identifiersOfIndex, STORIES } from "./core/stories.ts";

const INDEX = "docs/specification.index.md";
const [subject, root = ".", ...rest] = process.argv.slice(2);

function targetsOf(): Array<{ id: string; consumes: string[] }> | null {
  if (!existsSync(join(root, MANIFEST))) return null;
  const parsed = readYaml(root, MANIFEST);
  const targets = "value" in parsed ? (parsed.value as { targets?: unknown } | null)?.targets : undefined;
  if (!Array.isArray(targets)) return null;
  return targets.flatMap((t: unknown) => {
    const target = t as { id?: unknown; consumes?: unknown } | null;
    if (typeof target?.id !== "string") return [];
    return [{ id: target.id, consumes: Array.isArray(target.consumes) ? target.consumes.filter((c): c is string => typeof c === "string") : [] }];
  });
}

if (subject !== undefined && rest.length === 0) {
  const index = existsSync(join(root, INDEX)) ? readFileSync(join(root, INDEX), "utf8") : null;
  const code = index === null ? undefined : frontMatterOf(index)?.["code"];
  if (index === null || typeof code !== "string") report(INDEX, "is missing or has no `code`: the stories' identifiers are qualified by it");
  else {
    const stories = readArtifactsWithBody(root, STORIES);
    if (subject === "all" && stories.length === 0) console.log("ok   no story yet: nothing to check");
    else {
      const operations: Record<string, string[]> = {};
      for (const contract of readContracts(root)) {
        if ("value" in contract) operations[contract.target] = [...(operations[contract.target] ?? []), ...contractOperations(contract.file, contract.value)];
      }
      const problems = checkStories({
        code,
        identifiers: identifiersOfIndex(index),
        epics: readArtifacts(root, "docs/epics"),
        stories,
        decisions: readArtifacts(root, DECISIONS)
          .map((d) => d.frontMatter?.["id"])
          .filter((id): id is string => typeof id === "string"),
        targets: targetsOf(),
        operations,
        epic: subject === "all" ? null : subject,
      });
      for (const p of problems) report(p.path, p.message);
      if (problems.length === 0) {
        const count = subject === "all" ? stories.length : stories.filter((s) => s.frontMatter?.["epic"] === subject).length;
        console.log(`ok   ${count} stories are well formed, their Tasks name Targets and Contract operations that exist, and ${subject === "all" ? "every epic with stories" : subject} is covered`);
      }
    }
  }
} else {
  console.error("usage: stories.ts <epic-id> [root] | all [root]");
  process.exitCode = 2;
}
