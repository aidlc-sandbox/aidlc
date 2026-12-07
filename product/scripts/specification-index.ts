// Executor of the Specification index (core: core/specification-index.ts).
//
//   write <specification> <code> <index>
//     Validates the specification against the format contract. When it conforms, writes its
//     index; otherwise prints what does not conform, writes nothing and exits non-zero.
//     Start-run calls it before it creates anything.
//   check <specification> <index>
//     The index-freshness check, a required check of the Delivery repository: exits non-zero
//     when the specification changed without its index.
//
// Usage: node product/scripts/specification-index.ts write docs/specification.md DEP docs/specification.index.md

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { checkIndexFreshness, indexSpecification, renderIndex } from "./core/specification-index.ts";

const [command, ...args] = process.argv.slice(2);

function fail(path: string, line: number | null, message: string): void {
  const where = line === null ? path : `${path}:${line}`;
  console.log(process.env["GITHUB_ACTIONS"] ? `::error file=${path}${line === null ? "" : `,line=${line}`}::${message}` : `${where}: ${message}`);
  process.exitCode = 1;
}

if (command === "write" && args.length === 3) {
  const [specification, code, index] = args as [string, string, string];
  const result = indexSpecification(readFileSync(specification, "utf8"), code);
  if ("problems" in result) {
    for (const p of result.problems) fail(specification, p.line, p.message);
  } else {
    writeFileSync(index, renderIndex(result.index));
    console.log(`wrote ${index}`);
  }
} else if (command === "check" && args.length === 2) {
  const [specification, index] = args as [string, string];
  if (!existsSync(index)) fail(index, null, "is missing: build it with the index script and commit it with the specification");
  else for (const message of checkIndexFreshness(readFileSync(specification, "utf8"), readFileSync(index, "utf8"))) fail(index, null, message);
  if (process.exitCode !== 1) console.log(`ok   ${index} is the index of ${specification}`);
} else {
  console.error("usage: specification-index.ts write <specification> <code> <index> | check <specification> <index>");
  process.exitCode = 2;
}
