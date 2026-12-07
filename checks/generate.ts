// Executor of the generators of the home repository: renders the reference page and the golden
// files of the ownership generators from product/, and writes them. `npm run check` fails when
// the committed files differ.
// Usage: node checks/generate.ts [repository root]

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readTree } from "./files.ts";
import { renderDerivedOwnership } from "./derived-ownership.ts";
import { REFERENCE_PAGE, renderReferencePage } from "./reference-page.ts";

const root = process.argv[2] ?? ".";
const product = readTree(root, "product");
for (const file of [{ path: REFERENCE_PAGE, text: renderReferencePage(product) }, ...renderDerivedOwnership(product)]) {
  mkdirSync(dirname(join(root, file.path)), { recursive: true });
  writeFileSync(join(root, file.path), file.text);
  console.log(`wrote ${file.path}`);
}
