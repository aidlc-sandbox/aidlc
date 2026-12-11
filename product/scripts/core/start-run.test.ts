import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import {
  agentSecrets,
  planStartRun,
  renderSkeleton,
  SPECIFICATION,
  SPECIFICATION_INDEX,
  specificationPathProblems,
  type StartRunPlan,
  type StartRunResult,
  type StartRunSnapshot,
} from "./start-run.ts";
import { deriveCodeowners, ownershipInputs } from "./ownership.ts";
import { checkIndexFreshness } from "./specification-index.ts";

// The real product: product.yaml, the delivery skeleton and the depreciation specification as
// the Reference repository holds it at its pinned tag. The environment's team slugs differ from
// the Role names, so every team below can only come from the Role-to-team mapping.
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const product: unknown = parse(readFileSync(join(ROOT, "product/config/product.yaml"), "utf8"));
const specification = readFileSync(join(ROOT, "checks/fixtures/specification/depreciation.md"), "utf8");
const skeleton = readSkeleton(join(ROOT, "product/skeletons/delivery"));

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
const standardsIndex = {
  entries: [
    { area: "coding", group: "backend", file: "standards/coding.md", prefix: "COD" },
    { area: "delivery", group: "backend", file: "standards/delivery.md", prefix: "DEL" },
  ],
};

function snapshot(overrides: Partial<StartRunSnapshot> = {}): StartRunSnapshot {
  return {
    request: { context: "depreciation", code: "DEP", specification: "functional-specs/depreciation.md" },
    actor: "the-operator",
    triggeringActor: "the-operator",
    ref: "refs/heads/main",
    homeRepository: "northwind/aidlc",
    product,
    environment,
    standardsIndex,
    specificationText: specification,
    skeleton,
    repositoryExists: false,
    ...overrides,
  };
}

function plan(result: StartRunResult): StartRunPlan {
  if ("refusals" in result) assert.fail(`refused: ${result.refusals.join("; ")}`);
  return result.plan;
}

function refusals(result: StartRunResult): string[] {
  if ("plan" in result) assert.fail("expected a refusal, got a plan");
  return result.refusals;
}

function readSkeleton(folder: string): Array<{ path: string; text: string }> {
  const files: Array<{ path: string; text: string }> = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push({ path: relative(folder, full).split(sep).join("/"), text: readFileSync(full, "utf8") });
    }
  };
  walk(folder);
  return files;
}

test("a conforming request plans a Delivery repository named after the Bounded context", () => {
  const p = plan(planStartRun(snapshot()));
  assert.equal(p.organization, "northwind");
  assert.equal(p.name, "depreciation");
  assert.equal(p.create.name, "depreciation");
  assert.equal(p.create.visibility, "public");
  assert.equal(p.create.auto_init, false);
});

test("the visibility of the new repository comes from the environment file", () => {
  const privateEnvironment = { ...environment, github: { ...environment.github, new_repository_visibility: "private" } };
  assert.equal(plan(planStartRun(snapshot({ environment: privateEnvironment }))).create.visibility, "private");
});

test("the repository allows merge commits only and takes the collaborator-only settings of the baseline", () => {
  const p = plan(planStartRun(snapshot()));
  assert.equal(p.create.allow_merge_commit, true);
  assert.equal(p.create.allow_squash_merge, false);
  assert.equal(p.create.allow_rebase_merge, false);
  assert.equal(p.create.has_wiki, false);
  assert.equal(p.create.has_projects, false);
  assert.equal(p.create.has_discussions, false);
  assert.deepEqual(p.settings, { pull_request_creation_policy: "collaborators_only" });
});

test("the first commit is the skeleton with the home repository filled in, and the derived CODEOWNERS", () => {
  const [first] = plan(planStartRun(snapshot())).commits;
  const paths = first.files.map((f) => f.path);
  assert.deepEqual(paths, [".github/CODEOWNERS", ".github/workflows/aidlc.yml", ".github/workflows/checks.yml", "README.md"]);
  const inputs = ownershipInputs(product, environment, "delivery");
  assert.equal(first.files[0]!.text, deriveCodeowners(inputs.ownership, inputs.environment));
  for (const file of first.files) assert.doesNotMatch(file.text, /__[A-Z_]+__/, `${file.path} keeps a placeholder`);
  const stub = parse(first.files.find((f) => f.path === ".github/workflows/aidlc.yml")!.text);
  assert.equal(stub.jobs.aidlc.uses, "northwind/aidlc/.github/workflows/aidlc.yml@main");
  assert.equal(stub.jobs.aidlc.secrets, "inherit");
});

test("the skeleton's stubs listen to every event the home repository dispatches from", () => {
  const [first] = plan(planStartRun(snapshot())).commits;
  const stub = parse(first.files.find((f) => f.path === ".github/workflows/aidlc.yml")!.text);
  assert.deepEqual(Object.keys(stub.on).sort(), ["issue_comment", "pull_request", "pull_request_review", "push", "workflow_dispatch"]);
  assert.deepEqual(stub.on.push.branches, ["main"]);
  assert.deepEqual(stub.on.pull_request.types, ["opened", "ready_for_review", "synchronize", "closed"]);
  const checks = parse(first.files.find((f) => f.path === ".github/workflows/checks.yml")!.text);
  assert.equal(checks.jobs.checks.uses, "northwind/aidlc/.github/workflows/delivery-checks.yml@main");
});

test("the second commit holds the specification unchanged and its fresh index, together", () => {
  const [, second] = plan(planStartRun(snapshot())).commits;
  assert.deepEqual(second.files.map((f) => f.path), [SPECIFICATION, SPECIFICATION_INDEX]);
  assert.equal(second.files[0]!.text, specification);
  assert.deepEqual(checkIndexFreshness(specification, second.files[1]!.text), []);
  assert.equal(second.files[1]!.text, readFileSync(join(ROOT, "checks/golden/specification/depreciation.index.md"), "utf8"));
  assert.match(second.message, /version 2\.3/);
  assert.match(second.message, /functional-specs\/depreciation\.md at northwind\/reference@v1\.0\.0/);
});

test("every Role that owns a delivery path gets write through its team, and the operator gets no team", () => {
  const teams = plan(planStartRun(snapshot())).teams;
  assert.deepEqual(
    teams.map((t) => t.team).sort(),
    ["nw-architect", "nw-devops", "nw-functional-expert", "nw-product-manager", "nw-product-steward", "nw-security", "nw-ui-ux"],
  );
  assert.ok(teams.every((t) => t.permission === "push"));
});

test("the Product steward's team gets write and owns the Retrospective in a new Delivery repository", () => {
  const { teams, commits } = plan(planStartRun(snapshot()));
  assert.deepEqual(teams.find((t) => t.team === "nw-product-steward"), { team: "nw-product-steward", permission: "push" });
  const codeowners = commits[0].files.find((f) => f.path === ".github/CODEOWNERS")!.text.split("\n");
  assert.ok(codeowners.includes("/docs/retrospective.md @northwind/nw-product-steward"));
  assert.ok(codeowners.includes("/docs/retrospective/ @northwind/nw-product-steward"));
});

test("the ruleset is the derived one and requires the index-freshness and Plan coverage checks", () => {
  const ruleset = plan(planStartRun(snapshot())).ruleset;
  const checks = ruleset.rules.find((r) => r.type === "required_status_checks");
  assert.ok(checks && checks.type === "required_status_checks");
  assert.deepEqual(checks.parameters.required_status_checks, [
    { context: "checks / specification-index" },
    { context: "checks / plan-coverage" },
    { context: "checks / architecture-decisions" },
    { context: "checks / catalog-consultation" },
    { context: "checks / repository-manifest" },
    { context: "checks / stories" },
    { context: "checks / designs" },
    { context: "checks / retrospective" },
  ]);
  const pr = ruleset.rules.find((r) => r.type === "pull_request");
  assert.ok(pr && pr.type === "pull_request");
  assert.equal(pr.parameters.require_code_owner_review, true);
  assert.equal(pr.parameters.dismiss_stale_reviews_on_push, true);
  assert.deepEqual(pr.parameters.allowed_merge_methods, ["merge"]);
  assert.deepEqual(ruleset.bypass_actors, []);
});

test("the agent environment admits main and pull request merge refs and receives the agent secrets", () => {
  const p = plan(planStartRun(snapshot()));
  assert.deepEqual(p.agentEnvironment, {
    name: "agent",
    deploymentBranches: ["main", "refs/pull/*/merge"],
    secrets: ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN"],
  });
  assert.equal(p.actionsRetentionDays, 90);
});

test("the agent environment receives the model token of the environment's Runtime and engine", () => {
  const copilot = plan(planStartRun(snapshot({ environment: { ...environment, runtime: "gh-aw", engine: "copilot" } })));
  assert.deepEqual(copilot.agentEnvironment.secrets, ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "COPILOT_GITHUB_TOKEN"]);
  const claude = plan(planStartRun(snapshot({ environment: { ...environment, runtime: "gh-aw", engine: "claude" } })));
  assert.deepEqual(claude.agentEnvironment.secrets, ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "ANTHROPIC_API_KEY"]);
});

test("an environment with no Runtime, or no engine for gh-aw, names no model token", () => {
  assert.throws(() => agentSecrets({ ...environment, runtime: null }), /runtime/);
  assert.throws(() => agentSecrets({ ...environment, runtime: "gh-aw", engine: null }), /engine/);
});

test("a specification that breaks the format contract is refused, saying what does not conform", () => {
  const broken = specification.replace("**DEP-BR-001 Roles.**", "**DEP-BR-01 Roles.**").replace("\n## 7 ", "\n## Seven ");
  const found = refusals(planStartRun(snapshot({ specificationText: broken })));
  assert.ok(found.length >= 2, found.join("\n"));
  assert.ok(found.every((r) => r.startsWith("functional-specs/depreciation.md:") && r.includes("does not follow the format contract")), found.join("\n"));
  assert.ok(found.some((r) => r.includes("DEP-BR-01")), found.join("\n"));
});

test("a specification whose rules carry another code is refused", () => {
  const found = refusals(planStartRun(snapshot({ request: { context: "depreciation", code: "DPR", specification: "functional-specs/depreciation.md" } })));
  assert.ok(found.some((r) => r.includes("does not follow the format contract")), found.join("\n"));
});

test("a code equal to a prefix of the Standards' rules is refused", () => {
  const found = refusals(planStartRun(snapshot({ request: { context: "depreciation", code: "DEL", specification: "functional-specs/depreciation.md" } })));
  assert.equal(found.length, 1);
  assert.match(found[0]!, /"DEL" equals the prefix of a Standards file/);
});

test("a code that is not upper-case letters and digits is refused", () => {
  const found = refusals(planStartRun(snapshot({ request: { context: "depreciation", code: "dep", specification: "functional-specs/depreciation.md" } })));
  assert.deepEqual(found, ['the Bounded context code "dep" must be upper-case letters and digits, starting with a letter']);
});

test("an existing repository name is an error, never an overwrite", () => {
  const found = refusals(planStartRun(snapshot({ repositoryExists: true })));
  assert.deepEqual(found, ["northwind/depreciation already exists: start-run only creates a repository, it never overwrites one"]);
});

test("a Bounded context that cannot name a repository is refused", () => {
  for (const context of ["Depreciation", "fixed assets", "-depreciation", "depreciation-", "a--b", ""]) {
    const found = refusals(planStartRun(snapshot({ request: { context, code: "DEP", specification: "functional-specs/depreciation.md" } })));
    assert.equal(found.length, 1, context);
    assert.match(found[0]!, /must be kebab-case/);
  }
});

test("a specification path outside the Reference repository is refused before it is read", () => {
  for (const path of ["/etc/passwd", "../aidlc/CLAUDE.md", "functional-specs/../x.md", "functional-specs//x.md", "functional-specs\\x.md"]) {
    assert.match(specificationPathProblems(path)[0] ?? "", /relative path inside the Reference repository/, path);
  }
  assert.match(specificationPathProblems("functional-specs/depreciation.txt")[0] ?? "", /Markdown/);
  assert.deepEqual(specificationPathProblems("functional-specs/depreciation.md"), []);
});

test("a specification missing at the pinned tag is refused", () => {
  const found = refusals(planStartRun(snapshot({ specificationText: null })));
  assert.deepEqual(found, ["functional-specs/depreciation.md is not in the Reference repository at northwind/reference@v1.0.0"]);
});

test("only the operator starts a Run, as actor and as triggering actor", () => {
  assert.match(refusals(planStartRun(snapshot({ actor: "someone", triggeringActor: "someone" })))[0]!, /only the operator the-operator starts a Run; this dispatch came from someone$/);
  assert.match(refusals(planStartRun(snapshot({ triggeringActor: "someone" })))[0]!, /triggered by someone/);
});

test("start-run runs from main only", () => {
  assert.deepEqual(refusals(planStartRun(snapshot({ ref: "refs/heads/feature" }))), ["start-run runs from main only, not from refs/heads/feature"]);
});

test("an environment with no operator or organization yet is refused", () => {
  const unknown = { ...environment, github: { ...environment.github, organization: null, operator: null } };
  const found = refusals(planStartRun(snapshot({ environment: unknown })));
  assert.ok(found.includes("the environment file has no value for github.organization yet"));
  assert.ok(found.includes("the environment file has no value for github.operator yet"));
  const unpinned = { ...environment, github: { ...environment.github, reference_tag: null } };
  assert.ok(refusals(planStartRun(snapshot({ environment: unpinned }))).includes("the environment file has no value for github.reference_tag yet"));
});

test("every refusal is reported at once", () => {
  const found = refusals(
    planStartRun(snapshot({ request: { context: "depreciation", code: "COD", specification: "x.txt" }, repositoryExists: true, actor: "someone" })),
  );
  assert.equal(found.length, 4, found.join("\n"));
});

test("a skeleton holding agent configuration is refused", () => {
  for (const path of ["CLAUDE.md", "docs/AGENTS.md", ".claude/settings.json", ".mcp.json", ".github/copilot-instructions.md", ".github/agents/x.md", ".agents/x.md"]) {
    const found = refusals(planStartRun(snapshot({ skeleton: [...skeleton, { path, text: "x" }] })));
    assert.equal(found.length, 1, path);
    assert.match(found[0]!, /holds agent configuration/);
  }
});

test("a placeholder with no value is an error of the product, never committed", () => {
  assert.throws(() => renderSkeleton([{ path: "README.md", text: "__UNKNOWN__" }], {}), /__UNKNOWN__ has no value/);
  assert.deepEqual(renderSkeleton([{ path: "a", text: "x __CODE__ y __CODE__" }], { CODE: "DEP" }), [{ path: "a", text: "x DEP y DEP" }]);
});
