// Executor of the Retrospective check (core: core/retrospective-check.ts). Run from the root of a
// Delivery repository, or give its path.
//
// Reads the front matter of docs/retrospective.md and the evidence pack committed next to it,
// docs/retrospective/evidence.json. With no Retrospective it has nothing to check and passes.
// Exits non-zero and prints every orphan event and every malformed Finding when the check fails.
// The required check `retrospective` of every Delivery repository. Needs no token.
// Usage: node product/scripts/retrospective-check.ts [root]

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readArtifact, report } from "./artifacts.ts";
import { checkRetrospective, EVIDENCE_PACK, RETROSPECTIVE } from "./core/retrospective-check.ts";

const [root = ".", ...rest] = process.argv.slice(2);

function packAt(file: string): unknown {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch (error) {
    report(EVIDENCE_PACK, `does not parse as JSON: ${(error as Error).message.split("\n")[0]}`);
    return undefined;
  }
}

if (rest.length > 0) {
  console.error("usage: retrospective-check.ts [root]");
  process.exitCode = 2;
} else {
  const retrospective = readArtifact(root, RETROSPECTIVE);
  if (retrospective === null) console.log(`ok   no ${RETROSPECTIVE}: nothing to check`);
  else {
    const pack = packAt(join(root, EVIDENCE_PACK));
    if (pack !== undefined) {
      const problems = checkRetrospective({ retrospective, pack });
      for (const p of problems) report(p.path, p.message);
      if (problems.length === 0) {
        const events = (pack as { events: unknown[] }).events.length;
        const findings = (retrospective.frontMatter?.["findings"] as unknown[]).length;
        console.log(`ok   every one of ${events} events of the evidence pack is cited by one of ${findings} well-formed Findings`);
      }
    }
  }
}
