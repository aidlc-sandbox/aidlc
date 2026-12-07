// Executor of the Catalog consultation check (core: core/catalog-consultation.ts). Run from the
// root of a Delivery repository, or give its path, with a checkout of the Reference repository
// at the pinned tag holding at least catalog/ and devkit/index.yaml.
//
// Reads catalog/index.yaml and each entry's capabilities.md, devkit/index.yaml and docs/adr/*.md.
// Exits non-zero and prints every problem when the check fails. The required check on the
// Architecture pull request.
// Usage: node product/scripts/catalog-consultation.ts <reference checkout> [root]

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { readArtifacts, report } from "./artifacts.ts";
import { capabilitiesOf, checkCatalogConsultation, type CatalogEntry } from "./core/catalog-consultation.ts";

const [reference, root = ".", ...rest] = process.argv.slice(2);

function entries(file: string): Array<Record<string, unknown>> {
  const value = parse(readFileSync(file, "utf8")) as { entries?: unknown } | null;
  return Array.isArray(value?.entries) ? (value.entries as Array<Record<string, unknown>>) : [];
}

if (reference === undefined || rest.length > 0) {
  console.error("usage: catalog-consultation.ts <reference checkout> [root]");
  process.exitCode = 2;
} else if (!existsSync(join(reference, "catalog/index.yaml"))) {
  report("catalog/index.yaml", `is missing under ${reference}: check out the Reference repository at the pinned tag`);
} else {
  const catalog: CatalogEntry[] = entries(join(reference, "catalog/index.yaml")).map((e) => {
    const file = join(reference, String(e["capabilities"]));
    if (!existsSync(file)) report(String(e["capabilities"]), `is missing in the Reference checkout: ${String(e["id"])}'s capabilities cannot be read`);
    return { id: String(e["id"]), capabilities: existsSync(file) ? capabilitiesOf(readFileSync(file, "utf8")) : [] };
  });
  const devkitIndex = join(reference, "devkit/index.yaml");
  const devkit = existsSync(devkitIndex) ? entries(devkitIndex).map((e) => String(e["id"])) : [];
  const problems = checkCatalogConsultation({ catalog, devkit, decisions: readArtifacts(root, "docs/adr") });
  for (const p of problems) report(p.path, p.message);
  if (problems.length === 0) console.log(`ok   the Catalog consultation gives each of ${catalog.length} entries an outcome, and reused equals the decisions' reuses`);
}
