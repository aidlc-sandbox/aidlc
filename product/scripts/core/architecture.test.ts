import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkDecisions, checkManifest, standardsRulesOf, type ContractFile, type Decision, type DecisionsSnapshot, type ManifestSnapshot } from "./architecture.ts";

const BODY = ["", "# DEP-AD-001 Two services", "", "## Context", "", "x", "", "## Decision", "", "x", "", "## Considered options", "", "x", "", "## Consequences", "", "x", ""].join("\n");

const decision = (n: string, frontMatter: Record<string, unknown> = {}, body = BODY, slug = "two-services"): Decision => ({
  path: `docs/adr/DEP-AD-${n}-${slug}.md`,
  frontMatter: { id: `DEP-AD-${n}`, status: "accepted", targets: ["depreciation-service"], reuses: [], standards: ["SEC-001"], "deviates-from": [], ...frontMatter },
  body,
});

function decisions(list: Decision[], targets: string[] | null = ["depreciation-service", "depreciation-app"]): DecisionsSnapshot {
  return { code: "DEP", decisions: list, standardsRules: ["SEC-001", "SEC-002", "INT-001"], targets };
}

const messages = (problems: Array<{ message: string }>): string[] => problems.map((p) => p.message);

test("well-formed decisions pass", () => {
  assert.deepEqual(checkDecisions(decisions([decision("001"), decision("002", {}, BODY, "ledger")])), []);
});

test("no decision at all fails", () => {
  assert.deepEqual(messages(checkDecisions(decisions([]))), ["holds no architecture decision"]);
});

test("an identifier must carry the code and match the file name", () => {
  const wrongCode = { ...decision("001"), frontMatter: { ...decision("001").frontMatter, id: "XYZ-AD-001" } };
  const wrongName = { ...decision("002"), path: "docs/adr/DEP-AD-003-two-services.md" };
  const problems = messages(checkDecisions(decisions([wrongCode, wrongName])));
  assert.deepEqual(problems, ['`id` must be DEP-AD-nnn, not "XYZ-AD-001"', "the file name must be DEP-AD-002-<slug>.md, with a kebab-case slug"]);
});

test("two decisions with one identifier are both reported against the second", () => {
  const problems = checkDecisions(decisions([decision("001"), decision("001", {}, BODY, "other")]));
  assert.deepEqual(problems, [{ path: "docs/adr/DEP-AD-001-other.md", message: "`id` DEP-AD-001 is also the id of docs/adr/DEP-AD-001-two-services.md" }]);
});

test("the status is accepted or superseded", () => {
  assert.deepEqual(messages(checkDecisions(decisions([decision("001", { status: "proposed" })]))), ['`status` must be one of accepted, superseded, not "proposed"']);
});

test("Standards cited must be rules at the pinned tag, and a deviation is argued in the body", () => {
  const problems = messages(checkDecisions(decisions([decision("001", { standards: ["SEC-001", "SEC-999"], "deviates-from": ["INT-001", "SEC-001"] })])));
  assert.deepEqual(problems, [
    "`standards` names SEC-999, which is not a rule of the Standards at the pinned tag",
    "deviates from INT-001 without naming it in the body, where the deviation is argued",
    "SEC-001 is both applied (`standards`) and deviated from (`deviates-from`)",
    "deviates from SEC-001 without naming it in the body, where the deviation is argued",
  ]);
  const argued = decision("001", { "deviates-from": ["INT-001"] }, BODY.replace("## Consequences\n\nx", "## Consequences\n\nThis deviates from INT-001 because ..."));
  assert.deepEqual(checkDecisions(decisions([argued])), []);
});

test("the lists are required, empty when there is none", () => {
  const fm = { ...decision("001").frontMatter };
  delete fm["deviates-from"];
  fm["reuses"] = "asset-register";
  const problems = messages(checkDecisions(decisions([{ ...decision("001"), frontMatter: fm }])));
  assert.deepEqual(problems, ["`deviates-from` must be a list of identifiers, empty when there is none", "`reuses` must be a list of identifiers, empty when there is none"]);
});

test("targets must be Targets of the manifest, when there is one", () => {
  const unknown = decision("001", { targets: ["billing"] });
  assert.deepEqual(messages(checkDecisions(decisions([unknown]))), ["`targets` names billing, which is not a Target of docs/repositories.yaml"]);
  assert.deepEqual(checkDecisions(decisions([unknown], null)), []);
});

test("the four sections must all be there, in order", () => {
  const swapped = BODY.replace("## Context", "## Background");
  assert.match(messages(checkDecisions(decisions([decision("001", {}, swapped)])))[0]!, /"## Context" is missing or out of order/);
  const inCode = BODY.replace("## Consequences", "```\n## Consequences\n```");
  assert.match(messages(checkDecisions(decisions([decision("001", {}, inCode)])))[0]!, /"## Consequences" is missing/);
});

test("a decision with no front matter is reported", () => {
  assert.deepEqual(messages(checkDecisions(decisions([{ path: "docs/adr/DEP-AD-001-x.md", frontMatter: null, body: BODY }]))), ["has no YAML front matter"]);
});

test("the Standards rules are the ### headings with a prefix and three digits", () => {
  assert.deepEqual(standardsRulesOf("# Security\n\n### SEC-001 Authentication\n\ntext SEC-009\n\n### SEC-002 Tokens\n## Exceptions\n"), ["SEC-001", "SEC-002"]);
});

// The manifest.

const SCHEMA = JSON.parse(readFileSync(new URL("../../schemas/repository-manifest.schema.json", import.meta.url), "utf8")) as object;

const SERVICE = { id: "depreciation-service", kind: "service", repository: "depreciation-service", scaffolder: "service-template", consumes: [], decision: "DEP-AD-001" };
const APP = { id: "depreciation-app", kind: "app", repository: "depreciation-app", scaffolder: "app-template", consumes: ["depreciation-service"], decision: "DEP-AD-002" };

const OPENAPI = { openapi: "3.1.0", info: { title: "x", version: "1" }, paths: { "/schedules": { get: { operationId: "listSchedules" }, post: { operationId: "createSchedule" } } } };
const ASYNCAPI = { asyncapi: "3.0.0", info: { title: "x", version: "1" }, operations: { publishScheduleChanged: { action: "send" } } };

function manifest(targets: unknown[] = [SERVICE, APP], contracts: ContractFile[] = [
  { target: "depreciation-service", file: "openapi.yaml", value: OPENAPI },
  { target: "depreciation-service", file: "asyncapi.yaml", value: ASYNCAPI },
]): ManifestSnapshot {
  return { manifest: { value: { targets } }, schema: SCHEMA, devkit: ["service-template", "app-template", "error-model"], decisions: ["DEP-AD-001", "DEP-AD-002"], contracts };
}

test("a well-formed manifest with its Contracts passes", () => {
  assert.deepEqual(checkManifest(manifest()), []);
});

test("the manifest names no permission, team or ruleset: the schema refuses them", () => {
  const problems = messages(checkManifest(manifest([{ ...SERVICE, teams: ["architect"] }, APP])));
  assert.deepEqual(problems, ["/targets/0 must NOT have additional properties (teams)"]);
});

test("a manifest that is missing or does not parse is reported as such", () => {
  assert.deepEqual(messages(checkManifest({ ...manifest(), manifest: { error: "is missing" } })), ["is missing"]);
});

test("scaffolders come from the Devkit index and decisions from docs/adr", () => {
  const problems = messages(checkManifest(manifest([{ ...SERVICE, scaffolder: "quarkus" }, { ...APP, decision: "DEP-AD-009" }])));
  assert.deepEqual(problems, [
    "depreciation-service: the scaffolder quarkus is not in the Devkit index at the pinned tag",
    "depreciation-app: the decision DEP-AD-009 is not an architecture decision under docs/adr/",
  ]);
});

test("identifiers and repository names are unique", () => {
  const problems = messages(checkManifest(manifest([SERVICE, { ...APP, repository: "depreciation-service" }, { ...SERVICE }])));
  assert.deepEqual(problems, ["the repository name depreciation-service is given to more than one Target", "the Target depreciation-service is listed more than once", "the repository name depreciation-service is given to more than one Target"]);
});

test("consumes names other Targets that have a Contract", () => {
  const other = { ...SERVICE, id: "ledger-adapter", repository: "ledger-adapter", consumes: ["ledger-adapter"] };
  const problems = messages(checkManifest(manifest([SERVICE, { ...APP, consumes: ["depreciation-service", "billing", "ledger-adapter"] }, other])));
  assert.deepEqual(problems, [
    "ledger-adapter is a service with no Contract under docs/contracts/ledger-adapter/",
    "depreciation-app consumes billing, which is not a Target of the manifest",
    "depreciation-app consumes ledger-adapter, which has no Contract under docs/contracts/ledger-adapter/",
    "ledger-adapter consumes itself",
  ]);
});

test("a Contract folder is a Target's and holds only openapi.yaml and asyncapi.yaml", () => {
  const problems = checkManifest(
    manifest(undefined, [
      { target: "depreciation-service", file: "openapi.yaml", value: OPENAPI },
      { target: "depreciation-service", file: "schemas.yaml", value: {} },
      { target: "billing", file: "openapi.yaml", value: OPENAPI },
    ]),
  );
  assert.deepEqual(problems, [
    { path: "docs/contracts/depreciation-service/schemas.yaml", message: "a Contract folder holds only openapi.yaml and asyncapi.yaml" },
    { path: "docs/contracts/billing/openapi.yaml", message: "billing is not a Target of the manifest" },
  ]);
});

test("Contracts are OpenAPI 3.1 and AsyncAPI 3.0, with an identifier on every operation, unique in the Target", () => {
  const openapi30 = { ...OPENAPI, openapi: "3.0.3" };
  const noId = { ...OPENAPI, paths: { "/schedules": { get: { summary: "x" } } } };
  const asyncapi2 = { ...ASYNCAPI, asyncapi: "2.6.0" };
  const clash = { ...ASYNCAPI, operations: { listSchedules: { action: "send" } } };
  assert.deepEqual(messages(checkManifest(manifest(undefined, [{ target: "depreciation-service", file: "openapi.yaml", value: openapi30 }, { target: "depreciation-service", file: "asyncapi.yaml", value: asyncapi2 }]))), [
    "is not an OpenAPI 3.1 document: `openapi` must be 3.1.x",
    "is not an AsyncAPI 3.0 document: `asyncapi` must be 3.0.x",
  ]);
  assert.deepEqual(messages(checkManifest(manifest(undefined, [{ target: "depreciation-service", file: "openapi.yaml", value: noId }]))), ["GET /schedules has no `operationId`"]);
  assert.deepEqual(messages(checkManifest(manifest(undefined, [{ target: "depreciation-service", file: "openapi.yaml", value: OPENAPI }, { target: "depreciation-service", file: "asyncapi.yaml", value: clash }]))), [
    "the operation depreciation-service#listSchedules is also defined in docs/contracts/depreciation-service/openapi.yaml",
  ]);
});

test("a Contract that does not parse is reported on its file", () => {
  const problems = checkManifest(manifest(undefined, [{ target: "depreciation-service", file: "openapi.yaml", error: "does not parse as YAML: bad indentation" }]));
  assert.deepEqual(problems, [{ path: "docs/contracts/depreciation-service/openapi.yaml", message: "does not parse as YAML: bad indentation" }]);
});

test("only a service has a Contract of its own", () => {
  const problems = messages(checkManifest(manifest(undefined, [
    { target: "depreciation-service", file: "openapi.yaml", value: OPENAPI },
    { target: "depreciation-app", file: "openapi.yaml", value: OPENAPI },
  ])));
  assert.deepEqual(problems, ["depreciation-app is an app: only a service has a Contract of its own under docs/contracts/"]);
});
