// Executor of the static checks of the home repository: reads the working tree, runs every
// check's core and reports the findings. Exits non-zero when there is any. The `test` workflow
// checks out the Reference repository at its pinned tag into `.reference/` first, so that the
// Agent definitions' `reads` are checked against its index files.
// Usage: node checks/run.ts [repository root]

import { existsSync } from "node:fs";
import { join } from "node:path";
import { REFERENCE_INDEXES } from "../product/scripts/core/reference-reads.ts";
import { readTree } from "./files.ts";
import type { Finding } from "./snapshot.ts";
import { checkConfiguration, REFERENCE_CHECKOUT } from "./configuration.ts";
import { checkDerivedOwnership, GOLDEN_DIRECTORY } from "./derived-ownership.ts";
import { checkDocumentsForPeople } from "./documents-for-people.ts";
import { checkPrivateReads } from "./private-reads.ts";
import { checkReferencePage, REFERENCE_PAGE } from "./reference-page.ts";
import { checkSkillStructure } from "./skill-structure.ts";
import { checkSpecificationIndex, SPECIFICATION_FIXTURE, SPECIFICATION_GOLDEN } from "./specification-index.ts";
import { checkWorkflowInvariants } from "./workflow-invariants.ts";

const root = process.argv[2] ?? ".";
const files = [
  ...readTree(root, "product"),
  ...readTree(root, ".github"),
  ...readTree(root, "docs/how-it-works").filter((f) => f.path === REFERENCE_PAGE),
  ...readTree(root, GOLDEN_DIRECTORY),
  ...readTree(root, "checks").filter((f) => f.path === SPECIFICATION_FIXTURE || f.path === SPECIFICATION_GOLDEN),
  // The Reference index files, when the Reference repository is checked out at its pinned tag.
  ...(existsSync(join(root, REFERENCE_CHECKOUT))
    ? readTree(root, REFERENCE_CHECKOUT).filter((f) => (REFERENCE_INDEXES as readonly string[]).some((p) => f.path === `${REFERENCE_CHECKOUT}${p}`))
    : []),
];

const checks: Array<[string, (f: typeof files) => Finding[]]> = [
  ["workflow invariants", checkWorkflowInvariants],
  ["reads of private repositories", checkPrivateReads],
  ["Skill structure", checkSkillStructure],
  ["documents for people", checkDocumentsForPeople],
  ["configuration schemas", checkConfiguration],
  ["reference page", checkReferencePage],
  ["derived ownership", checkDerivedOwnership],
  ["Specification index", checkSpecificationIndex],
];

let failed = false;
for (const [name, check] of checks) {
  const findings = check(files);
  console.log(`${findings.length === 0 ? "ok  " : "FAIL"} ${name}`);
  for (const f of findings) {
    failed = true;
    const text = `[${f.rule}] ${f.message}`;
    console.log(process.env["GITHUB_ACTIONS"] ? `::error file=${f.path}::${text}` : `  ${f.path}: ${text}`);
  }
}
process.exitCode = failed ? 1 : 0;
