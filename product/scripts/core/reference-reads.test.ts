import { test } from "node:test";
import assert from "node:assert/strict";
import { readableKinds, referenceIndexes, resolveReads, unknownKinds } from "./reference-reads.ts";

// Shaped like the index files of aidlc-sandbox/reference at v0.1.0, cut to a few rows.
const indexes = referenceIndexes({
  standards: {
    entries: [
      { area: "coding", group: "backend", file: "standards/coding.md", prefix: "COD" },
      { area: "security", group: "backend", file: "standards/security.md", prefix: "SEC" },
      { area: "coding", group: "frontend", file: "standards/frontend/coding.md", prefix: "FCO" },
    ],
  },
  catalog: {
    entries: [
      { id: "asset-register", name: "Asset Register", purpose: "p", status: "production", capabilities: "catalog/asset-register/capabilities.md", integration: "catalog/asset-register/integration.md" },
      { id: "ledger-postings", name: "Ledger Postings", purpose: "p", status: "production", capabilities: "catalog/ledger-postings/capabilities.md", integration: "catalog/ledger-postings/integration.md" },
    ],
  },
  devkit: { entries: [{ id: "service-template", kind: "scaffolder", path: "devkit/service-template" }] },
});

test("each kind reads its files and its family's index", () => {
  assert.deepEqual(resolveReads(["standards.backend.coding"], indexes), ["standards/coding.md", "standards/index.yaml"]);
  assert.deepEqual(resolveReads(["standards.backend"], indexes), ["standards/coding.md", "standards/index.yaml", "standards/security.md"]);
  assert.deepEqual(resolveReads(["standards"], indexes), ["standards/coding.md", "standards/frontend/coding.md", "standards/index.yaml", "standards/security.md"]);
  assert.deepEqual(resolveReads(["catalog.capabilities"], indexes), ["catalog/asset-register/capabilities.md", "catalog/index.yaml", "catalog/ledger-postings/capabilities.md"]);
  assert.deepEqual(resolveReads(["devkit"], indexes), ["devkit/index.yaml", "devkit/service-template"]);
  assert.deepEqual(resolveReads(["devkit.service-template"], indexes), ["devkit/index.yaml", "devkit/service-template"]);
});

test("no kind reads nothing, and kinds that overlap read each file once", () => {
  assert.deepEqual(resolveReads([], indexes), []);
  assert.deepEqual(resolveReads(["standards.backend", "standards.backend.coding"], indexes), ["standards/coding.md", "standards/index.yaml", "standards/security.md"]);
});

test("the computed kind reads only the approved entries' integration.md", () => {
  assert.deepEqual(resolveReads(["catalog.integration.approved"], indexes, ["ledger-postings"]), ["catalog/index.yaml", "catalog/ledger-postings/integration.md"]);
  assert.deepEqual(resolveReads(["catalog.integration.approved"], indexes), []);
  assert.throws(() => resolveReads(["catalog.integration.approved"], indexes, ["payroll"]), /"payroll" is not in catalog\/index.yaml/);
});

test("the computed kind skips the Devkit entries that the decisions' reuses also name", () => {
  assert.deepEqual(resolveReads(["catalog.integration.approved"], indexes, ["ledger-postings", "service-template"]), ["catalog/index.yaml", "catalog/ledger-postings/integration.md"]);
  assert.deepEqual(resolveReads(["catalog.integration.approved"], indexes, ["service-template"]), []);
});

test("a kind that no index defines is refused, and named by the static check", () => {
  assert.throws(() => resolveReads(["standards.backend.testing"], indexes), /defines the kind "standards.backend.testing"/);
  assert.deepEqual(unknownKinds(["standards.backend.testing", "catalog.capabilities", "catalog.integration.approved", "design-system"], indexes), [
    "standards.backend.testing",
    "design-system",
  ]);
});

test("an index file with a wrong shape is refused, naming the file and the row", () => {
  const empty = { entries: [] };
  assert.throws(() => referenceIndexes({ standards: {}, catalog: empty, devkit: empty }), /standards\/index.yaml has no `entries` list/);
  assert.throws(() => referenceIndexes({ standards: empty, catalog: { entries: [{ id: "x", capabilities: "../secret", integration: "a" }] }, devkit: empty }), /catalog\/index.yaml: entry 1 needs `capabilities`/);
  assert.throws(() => referenceIndexes({ standards: empty, catalog: empty, devkit: { entries: [{ id: "x" }] } }), /devkit\/index.yaml: entry 1 needs `path`/);
  assert.deepEqual([...readableKinds(referenceIndexes({ standards: empty, catalog: empty, devkit: empty })).keys()], ["standards.index", "catalog.index", "devkit.index"]);
  assert.throws(() => referenceIndexes({ standards: empty, catalog: empty, devkit: { entries: [{ id: "index", path: "devkit/index" }] } }), /entry 1 may not have the `id` index/);
});

test("a family's index kind reads only its index file, even with no entry yet", () => {
  assert.deepEqual(resolveReads(["devkit.index"], indexes), ["devkit/index.yaml"]);
  const empty = referenceIndexes({ standards: { entries: [] }, catalog: { entries: [] }, devkit: { entries: [] } });
  assert.deepEqual(resolveReads(["devkit.index", "catalog.index", "standards.index"], empty), ["catalog/index.yaml", "devkit/index.yaml", "standards/index.yaml"]);
  assert.deepEqual(unknownKinds(["devkit.index", "devkit"], empty), ["devkit"]);
});
