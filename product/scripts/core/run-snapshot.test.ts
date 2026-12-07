import { test } from "node:test";
import assert from "node:assert/strict";
import { deliveryMain, filesToRead, targetMain, type MainFiles } from "./run-snapshot.ts";

/** A tree of `main` whose blob of each path is named after its text, with the texts the executor fetched. */
function files(texts: Record<string, string>, blobs: Record<string, string> = {}): MainFiles {
  const tree = [...Object.keys(texts), ...Object.keys(blobs)].sort().map((path) => ({ path, sha: blobs[path] ?? `sha-of-${path}` }));
  return { tree, texts: Object.fromEntries(Object.entries(texts).filter(([path]) => filesToRead(tree.map((t) => t.path)).includes(path))) };
}

const INDEX = "---\ncode: DEP\nversion: \"2.3\"\nsha256: 9a2a\n---\n\n# Specification index\n";
const PLAN = "---\nid: DEP-PLAN\nepics: [DEP-E02, DEP-E01]\n---\n\n# DEP Plan\n";
const epic = (id: string) => `---\nid: ${id}\ncovers: [DEP-BR-001]\n---\n\n# ${id}\n`;

test("a Delivery repository just created by start-run: its code, no Plan, an empty scope", () => {
  const main = deliveryMain("aidlc-sandbox", files({ "docs/specification.md": "# Depreciation\n", "docs/specification.index.md": INDEX, "README.md": "# depreciation\n" }));
  assert.deepEqual(main, {
    code: "DEP",
    main: { plan: null, scope: [], epics: [], decisions: [], manifest: null, contracts: {}, stories: [], designs: [] },
  });
});

test("the Plan gives the epics in delivery order, and docs/run.yaml the scope: all, or the epics it lists", () => {
  const planned = {
    "docs/specification.index.md": INDEX,
    "docs/plan.md": PLAN,
    "docs/epics/DEP-E01-periods.md": epic("DEP-E01"),
    "docs/epics/DEP-E02-postings.md": epic("DEP-E02"),
  };
  const all = deliveryMain("aidlc-sandbox", files({ ...planned, "docs/run.yaml": "all\n" })).main;
  assert.deepEqual(all.plan, { epics: ["DEP-E02", "DEP-E01"] });
  assert.deepEqual(all.epics, ["DEP-E01", "DEP-E02"]);
  assert.equal(all.scope, "all");
  assert.deepEqual(deliveryMain("aidlc-sandbox", files({ ...planned, "docs/run.yaml": "- DEP-E02\n" })).main.scope, ["DEP-E02"]);
  assert.deepEqual(deliveryMain("aidlc-sandbox", files(planned)).main.scope, []);
});

test("a docs/run.yaml that is neither all nor a list of epic identifiers stops the evaluation", () => {
  for (const text of ["some\n", "epics: all\n", "- DEP-E01\n- 3\n"]) {
    assert.throws(() => deliveryMain("aidlc-sandbox", files({ "docs/specification.index.md": INDEX, "docs/run.yaml": text })), /docs\/run\.yaml/, text);
  }
});

const MANIFEST = [
  "targets:",
  "  - { id: asset-api, kind: service, repository: depreciation-asset-api, scaffolder: service-template, consumes: [], decision: DEP-AD-002 }",
  "  - { id: asset-web, kind: app, repository: depreciation-asset-web, scaffolder: app-template, consumes: [asset-api], decision: DEP-AD-003 }",
  "",
].join("\n");

const architected = {
  "docs/specification.index.md": INDEX,
  "docs/plan.md": PLAN,
  "docs/adr/DEP-AD-001-ledger.md": "---\nid: DEP-AD-001\nstatus: accepted\n---\n\n# Ledger\n",
  "docs/adr/DEP-AD-002-asset-api.md": "---\nid: DEP-AD-002\nstatus: accepted\n---\n\n# Asset API\n",
  "docs/repositories.yaml": MANIFEST,
};
const contractBlobs = { "docs/contracts/asset-api/openapi.yaml": "blob-1", "docs/contracts/asset-api/asyncapi.yaml": "blob-2" };

test("approved Architecture gives the decisions, the manifest's Targets with their repositories in the organization and a digest of each Target's Contract", () => {
  const main = deliveryMain("aidlc-sandbox", files(architected, contractBlobs)).main;
  assert.deepEqual(main.decisions, ["DEP-AD-001", "DEP-AD-002"]);
  assert.deepEqual(main.manifest, {
    targets: [
      { id: "asset-api", kind: "service", repository: "aidlc-sandbox/depreciation-asset-api", consumes: [] },
      { id: "asset-web", kind: "app", repository: "aidlc-sandbox/depreciation-asset-web", consumes: ["asset-api"] },
    ],
  });
  assert.deepEqual(Object.keys(main.contracts), ["asset-api"]);
  const changed = deliveryMain("aidlc-sandbox", files(architected, { ...contractBlobs, "docs/contracts/asset-api/openapi.yaml": "blob-3" })).main;
  assert.notEqual(changed.contracts["asset-api"], main.contracts["asset-api"]);
});

test("stories give their Tasks' Targets and the decisions they cite; a design.md marks its epic's Design approved", () => {
  const story = [
    "---",
    "id: DEP-E01-S02",
    "epic: DEP-E01",
    "decisions: [DEP-AD-001]",
    "tasks:",
    "  - { id: DEP-E01-S02-T1, target: asset-api, operations: [\"asset-api#listPeriods\"] }",
    "  - { id: DEP-E01-S02-T2, target: asset-web, operations: [] }",
    "---",
    "",
    "# Close a period",
    "",
  ].join("\n");
  const main = deliveryMain(
    "aidlc-sandbox",
    files(
      { ...architected, "docs/stories/DEP-E01-S02-close-a-period.md": story, "docs/designs/DEP-E01/design.md": "# Design\n" },
      { "docs/designs/DEP-E01/screens/periods-empty.png": "blob-4", "docs/designs/DEP-E02/mocks/postings.html": "blob-5" },
    ),
  ).main;
  assert.deepEqual(main.stories, [
    {
      id: "DEP-E01-S02",
      tasks: [
        { id: "DEP-E01-S02-T1", target: "asset-api" },
        { id: "DEP-E01-S02-T2", target: "asset-web" },
      ],
      decisions: ["DEP-AD-001"],
    },
  ]);
  assert.deepEqual(main.designs, ["DEP-E01"]);
});

test("a Target holds its own Contract in src/main/contracts/ and the ones it consumes in contracts/<provider>/, comparable with the approved ones", () => {
  const approved = deliveryMain("aidlc-sandbox", files(architected, contractBlobs)).main.contracts;
  const web = { id: "asset-web", kind: "app" as const, repository: "depreciation-asset-web", consumes: ["asset-api"] };
  const api = { ...web, id: "asset-api", kind: "service" as const, consumes: [] };
  const copies = { "contracts/asset-api/openapi.yaml": "blob-1", "contracts/asset-api/asyncapi.yaml": "blob-2", "src/main/java/App.java": "blob-9" };
  assert.deepEqual(targetMain(files({}, copies).tree, web), { contracts: { "asset-api": approved["asset-api"] } });
  const own = targetMain(files({}, { "src/main/contracts/openapi.yaml": "blob-1", "src/main/contracts/asyncapi.yaml": "blob-7" }).tree, api);
  assert.deepEqual(Object.keys(own.contracts), ["asset-api"]);
  assert.notEqual(own.contracts["asset-api"], approved["asset-api"]);
  assert.deepEqual(targetMain(files({}, { "README.md": "blob-8" }).tree, web), { contracts: {} });
});
