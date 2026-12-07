// Golden file of the Specification index (product/scripts/core/specification-index.ts): the
// index of the real synthetic specification. The fixture is
// `functional-specs/depreciation.md` of aidlc-sandbox/reference at tag v0.1.0, copied unchanged.
// A pull request that changes the format contract or the index shows the effect in its diff.
// `npm run generate` writes it; the check fails when the committed file differs.

import type { FileEntry, Finding } from "./snapshot.ts";
import { indexSpecification, renderIndex } from "../product/scripts/core/specification-index.ts";

export const SPECIFICATION_FIXTURE = "checks/fixtures/specification/depreciation.md";
export const SPECIFICATION_CODE = "DEP";
export const SPECIFICATION_GOLDEN = "checks/golden/specification/depreciation.index.md";

/** Renders the golden index from the fixture in the snapshot. Throws when the fixture is missing or does not conform. */
export function renderSpecificationIndex(files: readonly FileEntry[]): FileEntry {
  const fixture = files.find((f) => f.path === SPECIFICATION_FIXTURE);
  if (!fixture) throw new Error(`${SPECIFICATION_FIXTURE} is missing`);
  const result = indexSpecification(fixture.text, SPECIFICATION_CODE);
  if ("problems" in result) {
    throw new Error(`${SPECIFICATION_FIXTURE} does not conform: ${result.problems.map((p) => `${p.line ?? "-"}: ${p.message}`).join("; ")}`);
  }
  return { path: SPECIFICATION_GOLDEN, text: renderIndex(result.index) };
}

export function checkSpecificationIndex(files: readonly FileEntry[]): Finding[] {
  let rendered: FileEntry;
  try {
    rendered = renderSpecificationIndex(files);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ path: SPECIFICATION_GOLDEN, rule: "specification-index", message: `cannot build it: ${message}` }];
  }
  const committed = files.find((f) => f.path === SPECIFICATION_GOLDEN);
  if (committed?.text === rendered.text) return [];
  return [
    {
      path: SPECIFICATION_GOLDEN,
      rule: "specification-index",
      message: committed ? "differs from what the fixture yields: run `npm run generate`" : "is missing: run `npm run generate`",
    },
  ];
}
