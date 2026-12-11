import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";
import {
  deliveryOfDispatch,
  devkitFolders,
  isContractCopy,
  planProvisioning,
  provisioningActors,
  targetsToCreate,
  type ProvisioningPlan,
  type ProvisioningResult,
  type ProvisioningSnapshot,
  type TargetsResult,
} from "./provisioning.ts";
import type { SnapshotFile } from "./repository-plan.ts";
import { renderSkeleton } from "./repository-plan.ts";

// The real product: product.yaml, the manifest schema, the target overlay and the delivery
// skeleton's stub. The environment's team slugs differ from the Role names, so every team below
// can only come from the Role-to-team mapping.
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const product: unknown = parse(readFileSync(join(ROOT, "product/config/product.yaml"), "utf8"));
const manifestSchema = JSON.parse(readFileSync(join(ROOT, "product/schemas/repository-manifest.schema.json"), "utf8")) as object;
const overlay = readFolder(join(ROOT, "product/skeletons/target-overlay"));
const deliveryStub = renderSkeleton(readFolder(join(ROOT, "product/skeletons/delivery")), {
  HOME_REPOSITORY: "northwind/aidlc",
  REPOSITORY: "northwind/depreciation",
  CONTEXT: "depreciation",
  CODE: "DEP",
  SPECIFICATION_SOURCE: "x",
}).find((f) => f.path === ".github/workflows/aidlc.yml")!.text;

const ROLES = ["architect", "security", "devops", "product-manager", "functional-expert", "ui-ux", "tech-lead", "product-steward"];
const environment = {
  runtime: "claude-code",
  engine: "claude",
  github: {
    organization: "northwind",
    reference_repository: "reference",
    reference_tag: "v1.0.0",
    new_repository_visibility: "public",
    operator: "the-operator",
    agent_app: "northwind-agent",
  },
  roles: Object.fromEntries(ROLES.map((role) => [role, { team: `nw-${role}`, jira_account_ids: [], proxy_reviewer: null }])),
};

const SERVICE = { id: "depreciation-service", kind: "service", repository: "depreciation-service", scaffolder: "service-template", consumes: [], decision: "DEP-AD-001" };
const APP = { id: "depreciation-app", kind: "app", repository: "depreciation-app", scaffolder: "app-template", consumes: ["depreciation-service"], decision: "DEP-AD-002" };
const OPENAPI = { openapi: "3.1.0", info: { title: "x", version: "1" }, paths: { "/schedules": { get: { operationId: "listSchedules" } } } };
const ASYNCAPI = { asyncapi: "3.0.0", info: { title: "x", version: "1" }, operations: { publishScheduleChanged: { action: "send" } } };
// Copied byte for byte, comments and all.
const OPENAPI_TEXT = `# The approved Contract.\n${stringify(OPENAPI)}`;
const ASYNCAPI_TEXT = `# The approved events.\n${stringify(ASYNCAPI)}`;
const DEVKIT = {
  entries: [
    { id: "error-model", kind: "library", path: "devkit/error-model" },
    { id: "event-envelope", kind: "library", path: "devkit/event-envelope" },
    { id: "service-template", kind: "scaffolder", path: "devkit/service-template" },
    { id: "app-template", kind: "scaffolder", path: "devkit/app-template" },
    { id: "design-system", kind: "static-kit", path: "devkit/app-template/design-system" },
  ],
};
const CODE_OWNER_REVIEW = { type: "pull_request", parameters: { require_code_owner_review: true, required_approving_review_count: 1 } };

function snapshot(overrides: Partial<ProvisioningSnapshot> = {}): ProvisioningSnapshot {
  return {
    homeRepository: "northwind/aidlc",
    product,
    environment,
    delivery: "northwind/depreciation",
    mainRules: [{ type: "deletion" }, CODE_OWNER_REVIEW],
    deliveryStub,
    manifest: { value: { targets: [SERVICE, APP] } },
    manifestSchema,
    decisions: ["DEP-AD-001", "DEP-AD-002"],
    contracts: [
      { target: "depreciation-service", file: "asyncapi.yaml", value: ASYNCAPI },
      { target: "depreciation-service", file: "openapi.yaml", value: OPENAPI },
    ],
    contractTexts: [
      { path: "depreciation-service/asyncapi.yaml", text: ASYNCAPI_TEXT },
      { path: "depreciation-service/openapi.yaml", text: OPENAPI_TEXT },
    ],
    devkitIndex: DEVKIT,
    existing: {},
    overlay,
    ...overrides,
  };
}

const SCAFFOLDS: Record<string, SnapshotFile[]> = {
  "depreciation-service": [
    { path: "mvnw", text: "#!/bin/sh\n", executable: true },
    { path: "pom.xml", text: "<artifactId>depreciation-service</artifactId>\n" },
    { path: "README.md", text: "# depreciation-service\n" },
  ],
  "depreciation-app": [
    { path: "package.json", text: '{ "name": "depreciation-app" }\n' },
    { path: "README.md", text: "# depreciation-app\n" },
  ],
};

function plan(result: ProvisioningResult): ProvisioningPlan {
  if ("refusals" in result) assert.fail(`refused: ${result.refusals.join("; ")}`);
  return result.plan;
}

function refusals(result: ProvisioningResult | TargetsResult): string[] {
  if (!("refusals" in result)) assert.fail("expected a refusal, got a plan");
  return result.refusals;
}

function target(result: ProvisioningResult, id: string) {
  const found = plan(result).targets.find((t) => t.target === id);
  assert.ok(found, `no plan for ${id}`);
  return found;
}

function filesOf(result: ProvisioningResult, id: string): Map<string, SnapshotFile> {
  const commits = target(result, id).commits;
  assert.equal(commits.length, 1, "a Target starts with one commit");
  return new Map(commits[0]!.files.map((f) => [f.path, f]));
}

function readFolder(folder: string): SnapshotFile[] {
  const files: SnapshotFile[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (statSync(full).isFile()) files.push({ path: relative(folder, full).split(sep).join("/"), text: readFileSync(full, "utf8") });
    }
  };
  walk(folder);
  return files;
}

// Step 1: the dispatch.

const dispatch = (overrides: Partial<Parameters<typeof deliveryOfDispatch>[0]> = {}) =>
  deliveryOfDispatch({
    repository: "northwind/depreciation",
    actor: "northwind-agent[bot]",
    triggeringActor: "northwind-agent[bot]",
    ref: "refs/heads/main",
    environment,
    ...overrides,
  });

test("the agent App's dispatch, which the stubs send, names a Delivery repository of the organization", () => {
  assert.deepEqual(dispatch(), { delivery: "northwind/depreciation" });
  assert.deepEqual(provisioningActors(environment), ["northwind-agent[bot]", "the-operator"]);
});

test("the operator may dispatch provisioning again by hand, as a recovery", () => {
  assert.deepEqual(dispatch({ actor: "the-operator", triggeringActor: "the-operator" }), { delivery: "northwind/depreciation" });
});

test("anyone else's dispatch is refused, as actor or as triggering actor", () => {
  assert.match(refusals(dispatch({ actor: "mallory" }) as TargetsResult)[0]!, /the actor mallory may not start provisioning/);
  assert.match(refusals(dispatch({ triggeringActor: "mallory" }) as TargetsResult)[0]!, /the triggering actor mallory/);
});

test("the payload is never trusted: a repository outside the organization or not a name is refused", () => {
  for (const repository of ["elsewhere/depreciation", "northwind/../aidlc", "northwind/Depreciation", "northwind", "northwind/a/b", 42, null, { name: "x" }]) {
    assert.match(refusals(dispatch({ repository }) as TargetsResult)[0]!, /which is not a repository of northwind/, JSON.stringify(repository));
  }
});

test("provisioning runs from main only", () => {
  assert.deepEqual(refusals(dispatch({ ref: "refs/heads/other" }) as TargetsResult), ["provisioning runs from main only, not from refs/heads/other"]);
});

// Step 2: what to create.

test("each Target of an approved manifest whose repository does not exist is created", () => {
  const result = targetsToCreate(snapshot());
  assert.ok(!("refusals" in result));
  assert.deepEqual(
    result.create.map((t) => [t.id, t.kind, t.scaffolderPath]),
    [
      ["depreciation-service", "service", "devkit/service-template"],
      ["depreciation-app", "app", "devkit/app-template"],
    ],
  );
  assert.deepEqual(result.provisioned, []);
});

test("an existing repository name is an error, and nothing is created", () => {
  const result = targetsToCreate(snapshot({ existing: { "depreciation-app": { stub: null } } }));
  assert.deepEqual(refusals(result), [
    "northwind/depreciation-app already exists and is not a Target of northwind/depreciation: provisioning only creates, it never takes over a repository",
  ]);
});

test("a repository that is already a Target of this Delivery repository is left alone", () => {
  const stub = renderSkeleton(overlay, { HOME_REPOSITORY: "northwind/aidlc", DELIVERY_REPOSITORY: "northwind/depreciation", KIND: "service" }).find(
    (f) => f.path === ".github/workflows/aidlc.yml",
  )!.text;
  const result = targetsToCreate(snapshot({ existing: { "depreciation-service": { stub } } }));
  assert.ok(!("refusals" in result));
  assert.deepEqual(result.provisioned, ["depreciation-service"]);
  assert.deepEqual(result.create.map((t) => t.id), ["depreciation-app"]);

  const ofAnotherRun = stub.replace("northwind/depreciation", "northwind/leasing");
  assert.match(refusals(targetsToCreate(snapshot({ existing: { "depreciation-service": { stub: ofAnotherRun } } })))[0]!, /is not a Target of northwind\/depreciation/);
});

test("a repository that is not a Delivery repository of this product is refused", () => {
  const notOurs = deliveryStub.replace("northwind/aidlc/", "someone/else/");
  assert.match(refusals(targetsToCreate(snapshot({ deliveryStub: notOurs })))[0]!, /is not a Delivery repository of northwind\/aidlc/);
  assert.match(refusals(targetsToCreate(snapshot({ deliveryStub: null })))[0]!, /is not a Delivery repository/);
});

test("a manifest on a main branch without code-owner review has passed no Gate, and is refused", () => {
  assert.deepEqual(refusals(targetsToCreate(snapshot({ mainRules: [{ type: "deletion" }] }))), [
    "the main branch of northwind/depreciation does not require code-owner review, so its manifest has not passed a Gate",
  ]);
});

test("the manifest is validated against its schema and the Architecture check again", () => {
  const withTeam = { ...SERVICE, teams: ["devops"] };
  assert.match(refusals(targetsToCreate(snapshot({ manifest: { value: { targets: [withTeam] } } })))[0]!, /^docs\/repositories\.yaml: \/targets\/0 must NOT have additional properties \(teams\)/);
  assert.deepEqual(refusals(targetsToCreate(snapshot({ manifest: { error: "is missing at main" } }))), ["docs/repositories.yaml: is missing at main"]);
  assert.deepEqual(refusals(targetsToCreate(snapshot({ manifest: { value: { targets: [{ ...SERVICE, scaffolder: "quarkus" }] } } }))), [
    "docs/repositories.yaml: depreciation-service: the scaffolder quarkus is not in the Devkit index at the pinned tag",
  ]);
});

test("a scaffolder must be a scaffolder of the Devkit index, in a folder of the Reference repository", () => {
  assert.deepEqual(refusals(targetsToCreate(snapshot({ manifest: { value: { targets: [{ ...SERVICE, scaffolder: "error-model" }] } } }))), [
    "depreciation-service: error-model is a library of the Devkit index, not a scaffolder",
  ]);
  const outside = { entries: DEVKIT.entries.map((e) => (e.id === "service-template" ? { ...e, path: "../elsewhere" } : e)) };
  assert.match(refusals(targetsToCreate(snapshot({ devkitIndex: outside })))[0]!, /not a folder of the Reference repository/);
});

test("every refusal is reported at once", () => {
  const result = targetsToCreate(snapshot({ mainRules: [], deliveryStub: null, existing: { "depreciation-app": { stub: null } } }));
  assert.equal(refusals(result).length, 3);
});

// Step 2: the repositories.

test("a service's first commit holds the renamed template, its own Contract, the overlay and CODEOWNERS", () => {
  const files = filesOf(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-service");
  assert.deepEqual([...files.keys()], [
    ".github/CODEOWNERS",
    ".github/workflows/aidlc.yml",
    ".github/workflows/checks.yml",
    "mvnw",
    "pom.xml",
    "README.md",
    "src/main/contracts/asyncapi.yaml",
    "src/main/contracts/openapi.yaml",
  ]);
  assert.equal(files.get("src/main/contracts/openapi.yaml")!.text, OPENAPI_TEXT);
  assert.equal(files.get("src/main/contracts/asyncapi.yaml")!.text, ASYNCAPI_TEXT);
  assert.equal(files.get("mvnw")!.executable, true);
  assert.equal(files.get("pom.xml")!.executable, undefined);
});

test("an app's first commit holds the copies of the Contracts it consumes, and no Contract of its own", () => {
  const files = filesOf(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-app");
  assert.deepEqual(
    [...files.keys()].filter((p) => isContractCopy(p)),
    ["contracts/depreciation-service/asyncapi.yaml", "contracts/depreciation-service/openapi.yaml"],
  );
  assert.equal(files.get("contracts/depreciation-service/openapi.yaml")!.text, OPENAPI_TEXT);
});

test("the overlay's stubs call the home repository at main and name the Delivery repository and the kind", () => {
  const files = filesOf(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-app");
  const stub = parse(files.get(".github/workflows/aidlc.yml")!.text) as { jobs: { aidlc: { uses: string; with: { delivery: string }; secrets: string } } };
  assert.deepEqual(stub.jobs.aidlc.uses, "northwind/aidlc/.github/workflows/aidlc.yml@main");
  assert.deepEqual(stub.jobs.aidlc.with, { delivery: "northwind/depreciation" });
  assert.equal(stub.jobs.aidlc.secrets, "inherit");
  const checks = parse(files.get(".github/workflows/checks.yml")!.text) as { jobs: { checks: { uses: string; with: { kind: string } } } };
  assert.equal(checks.jobs.checks.uses, "northwind/aidlc/.github/workflows/target-checks.yml@main");
  assert.equal(checks.jobs.checks.with.kind, "app");
  for (const file of files.values()) assert.doesNotMatch(file.text, /__[A-Z_]+__/, file.path);
});

test("CODEOWNERS gives everything to the Tech Lead and .github/ to the operator", () => {
  const codeowners = filesOf(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-service").get(".github/CODEOWNERS")!.text;
  const lines = codeowners.split("\n").filter((l) => l !== "" && !l.startsWith("#"));
  assert.deepEqual(lines, ["* @northwind/nw-tech-lead", "/.github/ @the-operator"]);
});

test("the Target repository takes the baseline of its kind: ruleset with the Devkit and product checks, Tech Lead team, agent environment", () => {
  const service = target(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-service");
  assert.equal(service.name, "depreciation-service");
  assert.equal(service.create.visibility, "public");
  assert.deepEqual([service.create.allow_merge_commit, service.create.allow_squash_merge, service.create.allow_rebase_merge], [true, false, false]);
  assert.deepEqual(service.teams, [{ team: "nw-tech-lead", permission: "push" }]);
  const checks = service.ruleset.rules.find((r) => r.type === "required_status_checks");
  assert.deepEqual(checks?.parameters, {
    strict_required_status_checks_policy: false,
    do_not_enforce_on_create: true,
    required_status_checks: ["devkit", "contracts", "rule-tests", "operations", "catalog-reuse", "deployment"].map((job) => ({ context: `checks / ${job}` })),
  });
  assert.deepEqual(service.agentEnvironment, {
    name: "agent",
    deploymentBranches: ["main", "refs/pull/*/merge"],
    secrets: ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN"],
  });
});

test("the commit and the description name the scaffolder at the pinned tag and the motivating decision", () => {
  const service = target(planProvisioning(snapshot(), SCAFFOLDS), "depreciation-service");
  const message = service.commits[0]!.message;
  assert.match(message, /^Create the service depreciation-service of northwind\/depreciation\n\n/);
  assert.match(message, /From the scaffolder service-template of northwind\/reference@v1\.0\.0, renamed for depreciation-service without its example\./);
  assert.match(message, /Motivated by DEP-AD-001\./);
  assert.match(service.create.description, /DEP-AD-001/);
});

test("a Target already provisioned gets no plan, and a manifest with nothing new plans nothing", () => {
  const stub = (kind: string) =>
    renderSkeleton(overlay, { HOME_REPOSITORY: "northwind/aidlc", DELIVERY_REPOSITORY: "northwind/depreciation", KIND: kind }).find((f) => f.path === ".github/workflows/aidlc.yml")!.text;
  const result = plan(planProvisioning(snapshot({ existing: { "depreciation-service": { stub: stub("service") }, "depreciation-app": { stub: stub("app") } } }), {}));
  assert.deepEqual(result.targets, []);
  assert.deepEqual(result.provisioned, ["depreciation-service", "depreciation-app"]);
});

test("a scaffolder that writes the overlay, a Contract copy or agent configuration is refused", () => {
  const scaffolds = {
    ...SCAFFOLDS,
    "depreciation-service": [...SCAFFOLDS["depreciation-service"]!, { path: ".github/workflows/ci.yml", text: "x" }, { path: "src/main/contracts/openapi.yaml", text: "x" }, { path: "CLAUDE.md", text: "x" }],
  };
  assert.deepEqual(refusals(planProvisioning(snapshot(), scaffolds)), [
    "depreciation-service: the scaffolder service-template writes files that only the product writes (overlay, Contract copies, agent configuration): .github/workflows/ci.yml, src/main/contracts/openapi.yaml, CLAUDE.md",
  ]);
});

test("the Devkit's libraries are listed in the index's order, for the checks to install", () => {
  assert.deepEqual(devkitFolders(DEVKIT, "library"), ["devkit/error-model", "devkit/event-envelope"]);
  assert.throws(() => devkitFolders({ entries: [{ id: "x", kind: "library", path: "/etc" }] }, "library"), /not a folder of the Reference repository/);
});
