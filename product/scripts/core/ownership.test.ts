import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import {
  codeownersPattern,
  deriveCodeowners,
  deriveRuleset,
  ownershipInputs,
  ownersOfPaths,
  withTeamIds,
  type Ownership,
  type OwnershipEnvironment,
  type RepositoryKind,
  type RequiredReviewer,
  type Ruleset,
} from "./ownership.ts";

// The real Approval matrix, with an environment whose team slugs differ from the Role names,
// so that every handle below can only come from the Role-to-team mapping.
const product: unknown = parse(readFileSync(new URL("../../config/product.yaml", import.meta.url), "utf8"));
const environment = {
  github: { organization: "northwind", operator: "the-operator" },
  roles: Object.fromEntries(
    ["architect", "security", "devops", "product-manager", "functional-expert", "ui-ux", "tech-lead", "product-steward"].map((role) => [
      role,
      { team: `nw-${role}`, jira_account_ids: [], proxy_reviewer: null },
    ]),
  ),
};

function derived(kind: RepositoryKind): { codeowners: string[]; ruleset: Ruleset } {
  const inputs = ownershipInputs(product, environment, kind);
  return {
    codeowners: deriveCodeowners(inputs.ownership, inputs.environment)
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#")),
    ruleset: deriveRuleset(inputs.ownership, inputs.baseline, inputs.environment),
  };
}

function pullRequest(ruleset: Ruleset) {
  const rule = ruleset.rules.find((r) => r.type === "pull_request");
  assert.ok(rule && rule.type === "pull_request");
  return rule.parameters;
}

function reviewersOf(ruleset: Ruleset): Array<[string, string[]]> {
  return (pullRequest(ruleset).required_reviewers ?? []).map((r: RequiredReviewer) => [r.reviewer.slug, r.file_patterns]);
}

// Delivery kind: one test per row of the matrix.

test("delivery: the default owner is the operator", () => {
  assert.equal(derived("delivery").codeowners[0], "* @the-operator");
});

test("delivery: the Plan and the stories go to product-manager, with no rule of their own", () => {
  const { codeowners, ruleset } = derived("delivery");
  assert.ok(codeowners.includes("/docs/plan.md @northwind/nw-product-manager"));
  assert.ok(codeowners.includes("/docs/stories/ @northwind/nw-product-manager"));
  const covered = reviewersOf(ruleset).flatMap(([, patterns]) => patterns);
  assert.ok(!covered.includes("docs/plan.md") && !covered.includes("docs/stories/**"));
});

test("delivery: the epics go to product-manager and functional-expert, each with a required_reviewers rule", () => {
  const { codeowners, ruleset } = derived("delivery");
  assert.ok(codeowners.includes("/docs/epics/ @northwind/nw-product-manager @northwind/nw-functional-expert"));
  const epics = reviewersOf(ruleset).filter(([, patterns]) => patterns.includes("docs/epics/**"));
  assert.deepEqual(epics.map(([team]) => team), ["nw-product-manager", "nw-functional-expert"]);
});

test("delivery: architecture decisions and Contracts go to architect, security and devops, each with a rule", () => {
  const { codeowners, ruleset } = derived("delivery");
  const three = "@northwind/nw-architect @northwind/nw-security @northwind/nw-devops";
  assert.ok(codeowners.includes(`/docs/adr/ ${three}`));
  assert.ok(codeowners.includes(`/docs/contracts/ ${three}`));
  for (const path of ["docs/adr/**", "docs/contracts/**"]) {
    const rules = reviewersOf(ruleset).filter(([, patterns]) => patterns.includes(path));
    assert.deepEqual(rules.map(([team]) => team), ["nw-architect", "nw-security", "nw-devops"]);
  }
  assert.deepEqual(reviewersOf(ruleset).find(([team]) => team === "nw-architect"), ["nw-architect", ["docs/adr/**", "docs/contracts/**"]]);
});

test("delivery: the repository manifest goes to devops alone, who must approve it", () => {
  const { codeowners, ruleset } = derived("delivery");
  assert.ok(codeowners.includes("/docs/repositories.yaml @northwind/nw-devops"));
  assert.deepEqual(
    reviewersOf(ruleset).filter(([, patterns]) => patterns.includes("docs/repositories.yaml")),
    [["nw-devops", ["docs/adr/**", "docs/contracts/**", "docs/repositories.yaml"]]],
  );
});

test("delivery: the design proposals go to ui-ux", () => {
  assert.ok(derived("delivery").codeowners.includes("/docs/designs/ @northwind/nw-ui-ux"));
});

test("delivery: the Retrospective and its evidence go to product-steward, with no required_reviewers rule", () => {
  const { codeowners, ruleset } = derived("delivery");
  assert.ok(codeowners.includes("/docs/retrospective.md @northwind/nw-product-steward"));
  assert.ok(codeowners.includes("/docs/retrospective/ @northwind/nw-product-steward"));
  const pullRequest = ruleset.rules.find((r) => r.type === "pull_request");
  assert.ok(pullRequest && pullRequest.type === "pull_request");
  assert.ok(!JSON.stringify(pullRequest.parameters).includes("nw-product-steward"));
});

test("delivery: the specification, docs/run.yaml and .github/ go to the operator, after every Role", () => {
  const { codeowners } = derived("delivery");
  assert.deepEqual(codeowners.slice(-4), [
    "/docs/specification.md @the-operator",
    "/docs/specification.index.md @the-operator",
    "/docs/run.yaml @the-operator",
    "/.github/ @the-operator",
  ]);
});

test("delivery: one required_reviewers entry per owner Role of the rows that ask for it, since GitHub refuses a team twice", () => {
  assert.deepEqual(reviewersOf(derived("delivery").ruleset).map(([team]) => team), [
    "nw-product-manager",
    "nw-functional-expert",
    "nw-architect",
    "nw-security",
    "nw-devops",
  ]);
  for (const entry of pullRequest(derived("delivery").ruleset).required_reviewers ?? []) {
    assert.equal(entry.minimum_approvals, 1);
  }
});

// Service and app kinds.

for (const kind of ["service", "app"] as const) {
  test(`${kind}: everything goes to tech-lead and .github/ to the operator, with no required_reviewers rule`, () => {
    const { codeowners, ruleset } = derived(kind);
    assert.deepEqual(codeowners, ["* @northwind/nw-tech-lead", "/.github/ @the-operator"]);
    assert.equal(pullRequest(ruleset).required_reviewers, undefined);
  });
}

// The baseline ruleset, the same for every kind.

for (const kind of ["delivery", "service", "app"] as const) {
  test(`${kind}: the ruleset requires code-owner review, dismisses stale approvals, allows merge commits only and no bypass`, () => {
    const { ruleset } = derived(kind);
    const parameters = pullRequest(ruleset);
    assert.equal(parameters.require_code_owner_review, true);
    assert.equal(parameters.dismiss_stale_reviews_on_push, true);
    assert.deepEqual(parameters.allowed_merge_methods, ["merge"]);
    assert.deepEqual(ruleset.bypass_actors, []);
    assert.equal(ruleset.enforcement, "active");
    assert.deepEqual(ruleset.conditions.ref_name.include, ["~DEFAULT_BRANCH"]);
  });
}

const ownership: Ownership = { default_owner: "operator", rules: [] };
const env: OwnershipEnvironment = { organization: "northwind", operator: "the-operator", teams: { devops: "ops" } };
const baseline = {
  require_code_owner_review: true,
  required_checks: [],
  dismiss_stale_reviews_on_push: true,
  allowed_merge_methods: ["merge"],
  bypass_actors: [],
};

test("a kind's required checks become a status-check rule; none, no rule", () => {
  assert.equal(deriveRuleset(ownership, baseline, env).rules.some((r) => r.type === "required_status_checks"), false);
  const rule = deriveRuleset(ownership, { ...baseline, required_checks: ["test", "artifact-checks"] }, env).rules.at(-1);
  assert.deepEqual(rule, {
    type: "required_status_checks",
    parameters: {
      strict_required_status_checks_policy: false,
      do_not_enforce_on_create: true,
      required_status_checks: [{ context: "test" }, { context: "artifact-checks" }],
    },
  });
});

// Teams come from the environment only.

test("a Role without a team in the environment is refused, not guessed", () => {
  const rows: Ownership = { default_owner: "devops", rules: [] };
  assert.throws(() => deriveCodeowners(rows, { ...env, teams: { devops: null } }), /devops has no team/);
  assert.throws(() => deriveCodeowners(rows, { ...env, teams: {} }), /not in the environment's Role-to-team mapping/);
});

test("operator cannot be a required reviewer: the rule names teams only", () => {
  const rows: Ownership = {
    default_owner: "devops",
    rules: [{ artifact: "Run scope", paths: ["docs/run.yaml"], owners: ["operator"], required_reviewers: true }],
  };
  assert.throws(() => deriveRuleset(rows, baseline, env), /required_reviewers rule names only teams/);
});

test("the real product.yaml names Roles only, never a team handle", () => {
  const text = readFileSync(new URL("../../config/product.yaml", import.meta.url), "utf8");
  assert.doesNotMatch(text, /@[\w-]+\/[\w-]+/);
});

test("the API body carries team ids in place of slugs", () => {
  const rows: Ownership = {
    default_owner: "devops",
    rules: [{ artifact: "Repository manifest", paths: ["docs/repositories.yaml"], owners: ["devops"], required_reviewers: true }],
  };
  const body = withTeamIds(deriveRuleset(rows, baseline, env), { ops: 42 }) as Ruleset;
  const reviewers = pullRequest(body).required_reviewers as unknown;
  assert.deepEqual(reviewers, [{ file_patterns: ["docs/repositories.yaml"], minimum_approvals: 1, reviewer: { id: 42, type: "Team" } }]);
  assert.throws(() => withTeamIds(deriveRuleset(rows, baseline, env), {}), /no id for the team ops/);
});

// Globs to CODEOWNERS patterns.

test("globs become anchored CODEOWNERS patterns", () => {
  assert.equal(codeownersPattern("docs/plan.md"), "/docs/plan.md");
  assert.equal(codeownersPattern("docs/epics/**"), "/docs/epics/");
  assert.equal(codeownersPattern(".github/**"), "/.github/");
  assert.equal(codeownersPattern("**"), "*");
  assert.equal(codeownersPattern("**/CLAUDE.md"), "**/CLAUDE.md");
  assert.equal(codeownersPattern("src/**/*.ts"), "/src/**/*.ts");
});

test("a glob CODEOWNERS cannot express is refused", () => {
  for (const glob of ["!docs/plan.md", "docs/[ab].md", "docs/a b.md", "docs/#x"]) {
    assert.throws(() => codeownersPattern(glob), /no CODEOWNERS equivalent/);
  }
});

test("the owners of a change are those of the last matching rule of each path, in the order of the matrix", () => {
  const { ownership } = ownershipInputs(product, environment, "delivery");
  assert.deepEqual(ownersOfPaths(["docs/epics/DEP-E01-a.md", "docs/plan.md", "docs/epics/DEP-E02-b.md"], ownership), ["product-manager", "functional-expert"]);
  assert.deepEqual(ownersOfPaths(["docs/plan.md"], ownership), ["product-manager"]);
  assert.deepEqual(ownersOfPaths(["docs/adr/DEP-AD-001-a.md", "docs/repositories.yaml"], ownership), ["architect", "security", "devops"]);
  assert.deepEqual(ownersOfPaths(["README.md", "docs/plan.md"], ownership), ["product-manager", "operator"]);
  assert.deepEqual(ownersOfPaths([], ownership), []);
});
