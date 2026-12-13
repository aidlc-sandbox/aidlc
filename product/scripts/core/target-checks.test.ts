import { test } from "node:test";
import assert from "node:assert/strict";
import type { Artifact } from "./coverage.ts";
import {
  catalogInterface,
  checkCatalogReuse,
  checkDeploymentOverlays,
  checkContractCopies,
  checkRuleTests,
  checkServedOperations,
  codeStories,
  examplesOfIndex,
  identifiersInName,
  interfacesOfCode,
  marksReady,
  requiredTests,
  reusesOf,
  storyOfBranch,
  targetOfRepository,
  testNames,
  type CatalogInterface,
  type Target,
} from "./target-checks.ts";

const SERVICE: Target = { id: "depreciation-service", kind: "service", repository: "depreciation-service", consumes: [] };
const APP: Target = { id: "depreciation-app", kind: "app", repository: "depreciation-app", consumes: ["depreciation-service"] };

const APPROVED = [
  { path: "depreciation-service/openapi.yaml", text: "openapi: 3.1.0\n" },
  { path: "depreciation-service/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
];

test("the Target of a repository is the manifest's row with that repository", () => {
  const manifest = { targets: [{ id: "depreciation-service", kind: "service", repository: "depreciation-service", consumes: [] }, { id: "depreciation-app", kind: "app", repository: "depreciation-app", consumes: ["depreciation-service"] }] };
  assert.deepEqual(targetOfRepository(manifest, "depreciation-app"), { target: APP });
  assert.deepEqual(targetOfRepository(manifest, "elsewhere"), { problem: "the repository manifest names no Target in elsewhere" });
  assert.deepEqual(targetOfRepository(null, "elsewhere"), { problem: "the repository manifest has no `targets` list" });
});

// Contract copies --------------------------------------------------------------------------------

test("copies equal to the approved Contracts pass, for a service and for an app", () => {
  const delivery = "aidlc-sandbox/depreciation";
  const service = [
    { path: "src/main/contracts/openapi.yaml", text: "openapi: 3.1.0\n" },
    { path: "src/main/contracts/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
  ];
  assert.deepEqual(checkContractCopies({ target: SERVICE, delivery, approved: APPROVED, copies: service }), []);
  const app = [
    { path: "contracts/depreciation-service/openapi.yaml", text: "openapi: 3.1.0\n" },
    { path: "contracts/depreciation-service/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
  ];
  assert.deepEqual(checkContractCopies({ target: APP, delivery, approved: APPROVED, copies: app }), []);
});

test("a differing, a missing and an extra copy each fail", () => {
  const problems = checkContractCopies({
    target: APP,
    delivery: "aidlc-sandbox/depreciation",
    approved: APPROVED,
    copies: [
      { path: "contracts/depreciation-service/openapi.yaml", text: "openapi: 3.1.0\n# changed\n" },
      { path: "contracts/ledger-postings/openapi.yaml", text: "openapi: 3.1.0\n" },
      { path: "src/main/contracts/openapi.yaml", text: "openapi: 3.1.0\n" },
    ],
  });
  assert.deepEqual(
    problems.map((p) => p.path),
    ["contracts/depreciation-service/openapi.yaml", "contracts/depreciation-service/asyncapi.yaml", "contracts/ledger-postings/openapi.yaml", "src/main/contracts/openapi.yaml"],
  );
  assert.match(problems[0]!.message, /^differs from docs\/contracts\/depreciation-service\/openapi.yaml approved in aidlc-sandbox\/depreciation/);
  assert.match(problems[1]!.message, /^is missing: it is the copy of docs\/contracts\/depreciation-service\/asyncapi.yaml/);
  assert.match(problems[2]!.message, /^is no approved Contract of depreciation-app/);
});

// The code's stories -------------------------------------------------------------------------------

function story(id: string, covers: string[], tasks: Array<{ id?: string; target: string; operations?: string[] }>): Artifact {
  return { path: `docs/stories/${id}-x.md`, frontMatter: { id, covers, tasks: tasks.map((t, i) => ({ id: `${id}-T${i + 1}`, operations: [], ...t })) } };
}

const S01 = story("DEP-E01-S01", ["DEP-BR-036", "DEP-BR-038", "DEP-8.3"], [{ target: "depreciation-service", operations: ["depreciation-service#listFiscalPeriods", "depreciation-service#onFiscalPeriodStatusChanged"] }]);
const S02 = story("DEP-E01-S02", ["DEP-BR-031", "DEP-7"], [{ target: "depreciation-service", operations: ["depreciation-service#proposeCategoryParameters"] }, { target: "depreciation-app" }]);
const S03 = story("DEP-E01-S03", ["DEP-BR-032"], [{ target: "depreciation-app" }]);
const STORIES = [S01, S02, S03];

test("a code branch names its story; a Contract change's branch and other branches name none", () => {
  assert.equal(storyOfBranch("aidlc/code/DEP-E01-S01"), "DEP-E01-S01");
  assert.equal(storyOfBranch("aidlc/code/depreciation-app/depreciation-service-1"), null);
  assert.equal(storyOfBranch("probe/checks"), null);
  assert.equal(storyOfBranch(null), null);
});

test("the code stories are the branch's and those of the Refs trailers, with a Task on this Target", () => {
  const result = codeStories({ target: "depreciation-service", stories: STORIES, headRef: "aidlc/code/DEP-E01-S02", refs: ["DEP-E01-S01", "DEP-E01-S03", "PRJ-123", ""] });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.stories.map((s) => s.frontMatter?.["id"]), ["DEP-E01-S01", "DEP-E01-S02"]);
});

test("a branch or trailer naming no story of the Delivery repository fails, as does a branch whose story has no Task here", () => {
  const unknown = codeStories({ target: "depreciation-service", stories: STORIES, headRef: null, refs: ["DEP-E09-S01"] });
  assert.deepEqual(unknown.problems.map((p) => p.message), ["a `Refs: DEP-E09-S01` trailer names DEP-E09-S01, which is no story of the Delivery repository"]);
  const elsewhere = codeStories({ target: "depreciation-service", stories: STORIES, headRef: "aidlc/code/DEP-E01-S03", refs: [] });
  assert.deepEqual(elsewhere.problems.map((p) => p.message), ["the branch aidlc/code/DEP-E01-S03 names DEP-E01-S03, which has no Task on depreciation-service"]);
});

// Rule and example tests ---------------------------------------------------------------------------

const INDEX = `## Examples

| Example | Title | Section | Lines |
| --- | --- | --- | --- |
| DEP-EX-06 | Residual value | DEP-7.3 | 504-514 |
| DEP-EX-14 | Low-value asset | DEP-16.1 | 1040-1051 |

## User functions
`;

test("the examples of an index carry their section", () => {
  assert.deepEqual(examplesOfIndex(INDEX), [
    { id: "DEP-EX-06", section: "DEP-7.3" },
    { id: "DEP-EX-14", section: "DEP-16.1" },
  ]);
});

const TESTS = `
package com.northwindlending.depreciationservice;

@DisplayName("Fiscal periods")
class FiscalPeriodsTest {
    @Test
    @DisplayName("DEP-BR-036 periods 1 to 12 cover the year")
    void periodsCoverTheYear() {}

    @ParameterizedTest(name = "DEP-EX-06 residual value of {0}")
    @CsvSource({"a,1", "b,2"})
    void residualValue(String category, int value) {}

    @Test
    void shouldCloseThePeriodWhenNoticed_DEP_BR_38() throws Exception {}

    private void helperDEP_BR_031() {}
}
`;

test("test names are display names, parameterized names and the names of test methods", () => {
  assert.deepEqual(testNames(TESTS), [
    "Fiscal periods",
    "DEP-BR-036 periods 1 to 12 cover the year",
    "DEP-EX-06 residual value of {0}",
    "periodsCoverTheYear",
    "residualValue",
    "shouldCloseThePeriodWhenNoticed_DEP_BR_38",
  ]);
});

test("a name carries rule and example identifiers with hyphens or underscores, in the Run's code or none", () => {
  assert.deepEqual(identifiersInName("DEP-BR-036 and EX-14", "DEP"), ["BR-36", "EX-14"]);
  assert.deepEqual(identifiersInName("shouldX_dep_br_045", "DEP"), ["BR-45"]);
  assert.deepEqual(identifiersInName("XYZ-BR-036 or DEPBR036", "DEP"), []);
});

test("the code stories require a test per rule in covers and per example of a covered section, its subsections included", () => {
  const required = requiredTests({ code: "DEP", stories: [S01, S02], examples: examplesOfIndex(INDEX) });
  assert.deepEqual(
    required.map((r) => [r.id, r.stories]),
    [
      ["DEP-BR-031", ["DEP-E01-S02"]],
      ["DEP-BR-036", ["DEP-E01-S01"]],
      ["DEP-BR-038", ["DEP-E01-S01"]],
      ["DEP-EX-06", ["DEP-E01-S02"]],
    ],
  );
});

test("a rule without a test and an example without a test each fail; a helper's name is no test", () => {
  const problems = checkRuleTests({
    code: "DEP",
    stories: [S01, S02, story("DEP-E05-S01", ["DEP-EX-14"], [{ target: "depreciation-service" }])],
    examples: examplesOfIndex(INDEX),
    tests: [{ path: "src/test/java/com/northwindlending/depreciationservice/FiscalPeriodsTest.java", text: TESTS }],
  });
  assert.deepEqual(problems.map((p) => p.message), [
    "the rule DEP-BR-031 of DEP-E01-S02 has no test with DEP-BR-031 in its method name, parameterized name or @DisplayName",
    "the worked example DEP-EX-14 of DEP-E05-S01 has no test with DEP-EX-14 in its method name, parameterized name or @DisplayName, reproducing its exact figures",
  ]);
});

test("with every rule and example tested the check passes", () => {
  assert.deepEqual(checkRuleTests({ code: "DEP", stories: [S01], examples: examplesOfIndex(INDEX), tests: [{ path: "src/test/java/A.java", text: TESTS }] }), []);
});

// Served operations -------------------------------------------------------------------------------

test("every OpenAPI operation of the code stories' Tasks on this Target must be served", () => {
  const served = { openapi: "3.1.0", paths: { "/v1/legal-entities/{id}/fiscal-periods": { get: { operationId: "listFiscalPeriods" } } } };
  const base = { target: "depreciation-service", contract: ["listFiscalPeriods", "proposeCategoryParameters"], served };
  assert.deepEqual(checkServedOperations({ ...base, stories: [S01] }), []);
  assert.deepEqual(checkServedOperations({ ...base, stories: [S01, S02] }).map((p) => p.message), [
    "depreciation-service#proposeCategoryParameters, an operation of DEP-E01-S02-T1, is not served: no endpoint has the operationId proposeCategoryParameters",
  ]);
  assert.equal(checkServedOperations({ ...base, stories: [S01], served: null }).length, 1);
  assert.deepEqual(checkServedOperations({ ...base, stories: [], served: null }), []);
});

// Catalog reuse -----------------------------------------------------------------------------------

const FISCAL = `# Fiscal Calendar: integration specification

## 1. Overview

| Item | Value |
| --- | --- |
| Service name (\`source\` in events) | \`fiscal-calendar\` |
| REST base path | \`/v1\` |
| Topic published | \`calendar.period-events.v1\` |
| Topics consumed | none |
`;

const LEDGER = `## 1. Overview

| Item | Value |
| --- | --- |
| Service name (\`source\` in events) | \`ledger-postings\` |
| Command topic (consumed) | \`ledger.posting-requests.v1\` |
| Result topic (published) | \`ledger.posting-results.v1\` |
| Other topics consumed | \`calendar.period-events.v1\` (period status) |

## 4. Events published

Topic \`ledger.other.v1\`.
`;

const CATALOG: CatalogInterface[] = [catalogInterface("fiscal-calendar", FISCAL), catalogInterface("ledger-postings", LEDGER)];

test("an entry's interface is its service name and the topics it owns, not those it consumes", () => {
  assert.deepEqual(CATALOG, [
    { id: "fiscal-calendar", service: "fiscal-calendar", topics: ["calendar.period-events.v1"] },
    { id: "ledger-postings", service: "ledger-postings", topics: ["ledger.posting-requests.v1", "ledger.posting-results.v1"] },
  ]);
});

const DECISIONS: Artifact[] = [
  { path: "docs/adr/DEP-AD-004.md", frontMatter: { id: "DEP-AD-004", status: "accepted", targets: ["depreciation-service"], reuses: ["fiscal-calendar", "error-model"] } },
  { path: "docs/adr/DEP-AD-005.md", frontMatter: { id: "DEP-AD-005", status: "superseded", targets: ["depreciation-service"], reuses: ["ledger-postings"] } },
  { path: "docs/adr/DEP-AD-006.md", frontMatter: { id: "DEP-AD-006", status: "accepted", targets: ["depreciation-app"], reuses: ["ledger-postings"] } },
];

test("a Target's reuses are those of the accepted decisions that name it", () => {
  assert.deepEqual(reusesOf("depreciation-service", DECISIONS), ["error-model", "fiscal-calendar"]);
});

const PROPERTIES = `
# Clients
quarkus.rest-client.fiscal-calendar.url=http://fiscal-calendar.prod.svc/v1
%test.quarkus.rest-client."ledgerPostings".url=http://localhost:8089
com.example.LedgerClient/mp-rest/url=\${LEDGER_POSTINGS_URL}
mp.messaging.incoming.period-events.connector=smallrye-kafka
mp.messaging.incoming.period-events.topic=calendar.period-events.v1
mp.messaging.outgoing.posting-requests.connector=smallrye-kafka
mp.messaging.outgoing.posting-requests.topic=ledger.posting-requests.v1
mp.messaging.outgoing.depreciation-events.connector=smallrye-kafka
mp.messaging.outgoing.depreciation-events.topic=depreciation.depreciation-events.v1
`;

const JAVA = `
@RegisterRestClient(configKey = "fiscal-calendar")
interface FiscalCalendarClient {}

class Results {
    @Incoming("ledger.posting-results.v1")
    void onResult(String message) {}
}
`;

test("the code's clients and topics come from the properties of every profile and from the annotations", () => {
  const found = interfacesOfCode([
    { path: "src/main/resources/application.properties", text: PROPERTIES },
    { path: "src/main/java/Clients.java", text: JAVA },
  ]);
  assert.deepEqual(
    found.map((f) => `${f.kind} ${f.name}`),
    [
      "client fiscal-calendar http://fiscal-calendar.prod.svc/v1",
      "client ledgerPostings http://localhost:8089",
      "client com.example.LedgerClient ${LEDGER_POSTINGS_URL}",
      "topic calendar.period-events.v1",
      "topic ledger.posting-requests.v1",
      "topic depreciation.depreciation-events.v1",
      "client fiscal-calendar",
      "topic ledger.posting-results.v1",
    ],
  );
});

test("a client or topic of an entry outside reuses fails; an entry inside reuses and the service's own topics pass", () => {
  const problems = checkCatalogReuse({
    target: "depreciation-service",
    decisions: DECISIONS,
    catalog: CATALOG,
    code: [
      { path: "src/main/resources/application.properties", text: PROPERTIES },
      { path: "src/main/java/Clients.java", text: JAVA },
    ],
  });
  assert.deepEqual(
    problems.map((p) => `${p.path}: ${p.message.split(",")[0]}`),
    [
      'src/main/resources/application.properties: the REST client "ledgerPostings http://localhost:8089" matches the Catalog entry ledger-postings',
      'src/main/resources/application.properties: the REST client "com.example.LedgerClient ${LEDGER_POSTINGS_URL}" matches the Catalog entry ledger-postings',
      "src/main/resources/application.properties: the topic ledger.posting-requests.v1 matches the Catalog entry ledger-postings",
      "src/main/java/Clients.java: the topic ledger.posting-results.v1 matches the Catalog entry ledger-postings",
    ],
  );
  const inside = checkCatalogReuse({
    target: "depreciation-service",
    decisions: DECISIONS,
    catalog: CATALOG,
    code: [{ path: "src/main/resources/application.properties", text: "quarkus.rest-client.fiscal-calendar.url=http://x\nmp.messaging.incoming.p.topic=calendar.period-events.v1\n" }],
  });
  assert.deepEqual(inside, []);
});

// Marking ready -----------------------------------------------------------------------------------

test("only a draft code pull request from a branch of this repository is marked ready", () => {
  const repository = "aidlc-sandbox/depreciation-service";
  const pr = { draft: true, headRef: "aidlc/code/DEP-E01-S01", headRepository: repository };
  assert.equal(marksReady({ eventName: "pull_request", repository, pullRequest: pr }), true);
  assert.equal(marksReady({ eventName: "pull_request", repository, pullRequest: { ...pr, draft: false } }), false);
  assert.equal(marksReady({ eventName: "pull_request", repository, pullRequest: { ...pr, headRef: "fix/typo" } }), false);
  assert.equal(marksReady({ eventName: "pull_request", repository, pullRequest: { ...pr, headRepository: "someone/fork" } }), false);
  assert.equal(marksReady({ eventName: "push", repository, pullRequest: null }), false);
});

// Deployment overlays -----------------------------------------------------------------------------

const KUSTOMIZE = { path: "/tmp/aidlc/view/tools/kustomize", found: true };
const OVERLAYS = ["deploy/overlays/dev", "deploy/overlays/prod", "deploy/overlays/test"];

test("a service whose every overlay builds has no deployment problem", () => {
  assert.deepEqual(checkDeploymentOverlays({ overlays: OVERLAYS, kustomize: KUSTOMIZE, failed: {} }), []);
});

test("every overlay that fails is named with the first line of its error, the others not", () => {
  const glued = "Error: accumulating resources: accumulation err='accumulating resources from '../../base': map[string]interface {}(nil): yaml: line 4: mapping values are not allowed in this context'\n\nUsage:\n  kustomize build DIR [flags]\n";
  const problems = checkDeploymentOverlays({
    overlays: OVERLAYS,
    kustomize: KUSTOMIZE,
    failed: { "deploy/overlays/dev": glued, "deploy/overlays/test": "\n  Error: missing resource hpa.yaml  \nmore\n", "deploy/overlays/prod": "" },
  });
  assert.deepEqual(problems, [
    { path: "deploy/overlays/dev", message: "Error: accumulating resources: accumulation err='accumulating resources from '../../base': map[string]interface {}(nil): yaml: line 4: mapping values are not allowed in this context'" },
    { path: "deploy/overlays/prod", message: "kustomize build failed and printed no error" },
    { path: "deploy/overlays/test", message: "Error: missing resource hpa.yaml" },
  ]);
});

test("a service with no overlay fails with the CI's message", () => {
  assert.deepEqual(checkDeploymentOverlays({ overlays: [], kustomize: KUSTOMIZE, failed: {} }), [
    { path: "deploy/overlays", message: "a service keeps its deployment descriptors in deploy/overlays/<environment>, and it has none" },
  ]);
});

test("a missing kustomize is a failure that names it, never a skipped check", () => {
  const missing = { path: "/tmp/aidlc/view/tools/kustomize", message: "kustomize is not installed here, so no overlay was built: the agent job installs it into the view before the lock, for a service" };
  assert.deepEqual(checkDeploymentOverlays({ overlays: OVERLAYS, kustomize: { ...KUSTOMIZE, found: false }, failed: {} }), [missing]);
  assert.deepEqual(
    checkDeploymentOverlays({ overlays: [], kustomize: { ...KUSTOMIZE, found: false }, failed: {} }).map((p) => p.path),
    [missing.path, "deploy/overlays"],
  );
});
