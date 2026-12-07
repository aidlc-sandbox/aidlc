// Executor of the generators of the home repository: renders the reference page from
// product/ and writes it. `npm run check` fails when the committed page differs.
// Usage: node checks/generate.ts [repository root]

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTree } from "./files.ts";
import { REFERENCE_PAGE, renderReferencePage } from "./reference-page.ts";

const root = process.argv[2] ?? ".";
writeFileSync(join(root, REFERENCE_PAGE), renderReferencePage(readTree(root, "product")));
console.log(`wrote ${REFERENCE_PAGE}`);
