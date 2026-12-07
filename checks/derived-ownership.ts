// Golden files of the ownership generators (product/scripts/core/ownership.ts): the CODEOWNERS
// and the `main` ruleset of each kind of repository, derived from the real product.yaml and the
// sandbox environment file. A pull request that changes the Approval matrix, the baseline or the
// Role-to-team mapping shows what changes in every new repository in its diff. `npm run generate`
// writes them; the check fails when the committed files differ.

import { parseYamlText, PRODUCT_YAML, ENVIRONMENTS } from "./configuration.ts";
import type { FileEntry, Finding } from "./snapshot.ts";
import { REPOSITORY_KINDS, deriveCodeowners, deriveRuleset, ownershipInputs } from "../product/scripts/core/ownership.ts";

/** The environment whose real values the golden files use. */
export const GOLDEN_ENVIRONMENT = "sandbox";
export const GOLDEN_DIRECTORY = `checks/golden/${GOLDEN_ENVIRONMENT}/`;

/** Renders the golden files from the product/ files of the snapshot. Throws when they cannot be read. */
export function renderDerivedOwnership(files: readonly FileEntry[]): FileEntry[] {
  const product = yamlOf(files, PRODUCT_YAML);
  const environment = yamlOf(files, `${ENVIRONMENTS}${GOLDEN_ENVIRONMENT}.yaml`);
  return REPOSITORY_KINDS.flatMap((kind) => {
    const inputs = ownershipInputs(product, environment, kind);
    return [
      { path: `${GOLDEN_DIRECTORY}${kind}/CODEOWNERS`, text: deriveCodeowners(inputs.ownership, inputs.environment) },
      {
        path: `${GOLDEN_DIRECTORY}${kind}/ruleset.json`,
        text: `${JSON.stringify(deriveRuleset(inputs.ownership, inputs.baseline, inputs.environment), null, 2)}\n`,
      },
    ];
  });
}

export function checkDerivedOwnership(files: readonly FileEntry[]): Finding[] {
  let rendered: FileEntry[];
  try {
    rendered = renderDerivedOwnership(files);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ path: GOLDEN_DIRECTORY, rule: "derived-ownership", message: `cannot derive it: ${message}` }];
  }
  const committed = new Map(files.filter((f) => f.path.startsWith(GOLDEN_DIRECTORY)).map((f) => [f.path, f.text]));
  const findings: Finding[] = [];
  for (const file of rendered) {
    const text = committed.get(file.path);
    committed.delete(file.path);
    if (text === file.text) continue;
    findings.push({
      path: file.path,
      rule: "derived-ownership",
      message: text === undefined ? "is missing: run `npm run generate`" : "differs from what product/ derives: run `npm run generate`",
    });
  }
  for (const path of committed.keys()) {
    findings.push({ path, rule: "derived-ownership", message: "is derived from nothing: delete it" });
  }
  return findings;
}

function yamlOf(files: readonly FileEntry[], path: string): unknown {
  const file = files.find((f) => f.path === path);
  if (!file) throw new Error(`${path} is missing`);
  const parsed = parseYamlText(file.text);
  if ("error" in parsed) throw new Error(`${path}: ${parsed.error}`);
  return parsed.value;
}
