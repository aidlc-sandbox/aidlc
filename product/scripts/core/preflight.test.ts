import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { configuredSite } from "./jira-site.fixtures.ts";
import type { SiteSnapshot } from "./jira-site.ts";
import { applies, asSecret, evaluateCheck, HOME_ENVIRONMENTS as JOBS, jobOf, mergedResults, workflowPlan, preflightReport, selectChecks, CATALOG, OWNERS, type Answer, type CheckResult, type PreflightContext } from "./preflight.ts";

const read = (path: string): unknown => parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const product = read("../../config/product.yaml");
const sandbox = read("../../config/environments/sandbox.yaml");
const corporate = read("../../config/environments/corporate.yaml");

const ORG = "/orgs/aidlc-sandbox";

function context(change: Partial<PreflightContext> = {}): PreflightContext {
  return { product, environment: sandbox, environmentName: "sandbox", home: "aidlc-sandbox/aidlc", now: "2026-12-14T09:00:00Z", executor: "command", models: ["opus", "sonnet"], ...change };
}

const ok = (body: unknown): Answer => ({ status: 200, body });
const notFound: Answer = { status: 404, body: { message: "Not Found" } };
const refused: Answer = { status: 403, body: { message: "Must have admin rights to Repository." } };

const TEAMS = ["architect", "security", "devops", "product-manager", "functional-expert", "ui-ux", "tech-lead", "product-steward"];

const AGENT_INSTALLATION = {
  app_slug: "aidlc-sandbox-agent",
  repository_selection: "all",
  permissions: { actions: "read", contents: "write", issues: "write", members: "read", metadata: "read", pull_requests: "write" },
};
const PROVISIONING_INSTALLATION = {
  app_slug: "aidlc-sandbox-provisioning",
  repository_selection: "all",
  permissions: { administration: "write", contents: "write", environments: "write", members: "read", metadata: "read", repository_creation: "write", workflows: "write" },
};

function installations(change: (agent: any, provisioning: any) => void): Record<string, Answer> {
  const agent = structuredClone(AGENT_INSTALLATION);
  const provisioning = structuredClone(PROVISIONING_INSTALLATION);
  change(agent, provisioning);
  return { ...world(), [`${ORG}/installations?per_page=100`]: ok({ total_count: 2, installations: [agent, provisioning] }) };
}

const HOME = "/repos/aidlc-sandbox/aidlc";

/** The home repository's environments as the sandbox has them. */
const HOME_ENVIRONMENTS: Record<string, { secrets: string[]; branches: string[] }> = {
  agent: { secrets: ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN"], branches: ["main", "refs/pull/*/merge"] },
  provisioning: { secrets: ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "PROVISIONING_CLIENT_ID", "PROVISIONING_PRIVATE_KEY"], branches: ["main"] },
  jira: { secrets: ["JIRA_API_TOKEN", "JIRA_EMAIL"], branches: ["main"] },
  gate: { secrets: ["JIRA_API_TOKEN", "JIRA_EMAIL", "PROXY_REVIEWER_TOKEN"], branches: ["main"] },
};

function environmentAnswers(repository: string, name: string, secrets: readonly string[], branches: readonly string[]): Record<string, Answer> {
  return {
    [`${repository}/environments/${name}`]: ok({ name, deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } }),
    [`${repository}/environments/${name}/deployment-branch-policies?per_page=100`]: ok({ total_count: branches.length, branch_policies: branches.map((b) => ({ name: b, type: "branch" })) }),
    [`${repository}/environments/${name}/secrets?per_page=100`]: ok({ total_count: secrets.length, secrets: secrets.map((s) => ({ name: s })) }),
  };
}

function home(): Record<string, Answer> {
  return {
    [HOME]: ok({ full_name: "aidlc-sandbox/aidlc", visibility: "public" }),
    [`${HOME}/actions/variables/AIDLC_ENVIRONMENT`]: ok({ name: "AIDLC_ENVIRONMENT", value: "sandbox" }),
    [`${HOME}/actions/secrets`]: ok({ total_count: 0, secrets: [] }),
    [`${HOME}/collaborators/aidlc-proxy-reviewer/permission`]: ok({ permission: "write", role_name: "write" }),
    ...Object.assign({}, ...Object.entries(HOME_ENVIRONMENTS).map(([name, e]) => environmentAnswers(HOME, name, e.secrets, e.branches))),
  };
}

const REF = "/repos/aidlc-sandbox/reference";

function reference(): Record<string, Answer> {
  return {
    [REF]: ok({ full_name: "aidlc-sandbox/reference", visibility: "public" }),
    [`${REF}/git/ref/tags/v0.7.0`]: ok({ ref: "refs/tags/v0.7.0", object: { type: "tag" } }),
    [`${REF}/rulesets?per_page=100`]: ok([
      { id: 1, name: "main", target: "branch", enforcement: "active", source_type: "Repository" },
      { id: 2, name: "tags are immutable", target: "tag", enforcement: "active", source_type: "Repository" },
    ]),
    [`${REF}/rulesets/2`]: ok({ id: 2, target: "tag", enforcement: "active", conditions: { ref_name: { exclude: [], include: ["~ALL"] } }, rules: [{ type: "update" }, { type: "deletion" }] }),
  };
}

const stub = (delivery: string | null): string =>
  ["jobs:", "  aidlc:", "    uses: aidlc-sandbox/aidlc/.github/workflows/aidlc.yml@main", "    secrets: inherit", ...(delivery ? ["    with:", `      delivery: ${delivery}`] : [])].join("\n");
const file = (text: string): Answer => ok({ type: "file", encoding: "base64", content: Buffer.from(text).toString("base64") });
const contents = (repository: string, path: string): string => `/repos/aidlc-sandbox/${repository}/contents/${path}`;

const TEAM_IDS: Record<string, number> = Object.fromEntries(TEAMS.map((slug, i) => [slug, 100 + i]));

/** The `main` ruleset of `depreciation` as GitHub answers it, with the sandbox's team ids. */
function deliveryRuleset(): any {
  return {
    id: 11, name: "main", target: "branch", source_type: "Repository", enforcement: "active",
    conditions: { ref_name: { exclude: [], include: ["~DEFAULT_BRANCH"] } },
    rules: [
      { type: "deletion" },
      { type: "non_fast_forward" },
      {
        type: "pull_request",
        parameters: {
          required_approving_review_count: 1, dismiss_stale_reviews_on_push: true,
          required_reviewers: [
            { minimum_approvals: 1, file_patterns: ["docs/epics/**"], reviewer: { id: TEAM_IDS["product-manager"], type: "Team" } },
            { minimum_approvals: 1, file_patterns: ["docs/epics/**"], reviewer: { id: TEAM_IDS["functional-expert"], type: "Team" } },
            { minimum_approvals: 1, file_patterns: ["docs/adr/**", "docs/contracts/**"], reviewer: { id: TEAM_IDS["architect"], type: "Team" } },
            { minimum_approvals: 1, file_patterns: ["docs/adr/**", "docs/contracts/**"], reviewer: { id: TEAM_IDS["security"], type: "Team" } },
            { minimum_approvals: 1, file_patterns: ["docs/adr/**", "docs/contracts/**", "docs/repositories.yaml"], reviewer: { id: TEAM_IDS["devops"], type: "Team" } },
          ],
          require_code_owner_review: true, dismissal_restriction: { enabled: false, allowed_actors: [] }, require_last_push_approval: false,
          required_review_thread_resolution: false, require_extra_approval_for_unattributed_changes: true, allowed_merge_methods: ["merge"],
        },
      },
      {
        type: "required_status_checks",
        parameters: {
          strict_required_status_checks_policy: false, do_not_enforce_on_create: true,
          required_status_checks: ["specification-index", "plan-coverage", "architecture-decisions", "catalog-consultation", "repository-manifest", "stories", "designs", "retrospective"].map((c) => ({ context: `checks / ${c}` })),
        },
      },
    ],
    bypass_actors: [], current_user_can_bypass: "never",
  };
}

/** The `main` ruleset of a Target as GitHub answers it. */
function targetRuleset(id: number): any {
  return {
    id, name: "main", target: "branch", source_type: "Repository", enforcement: "active",
    conditions: { ref_name: { exclude: [], include: ["~DEFAULT_BRANCH"] } },
    rules: [
      { type: "deletion" },
      { type: "non_fast_forward" },
      {
        type: "pull_request",
        parameters: {
          allowed_merge_methods: ["merge"], dismiss_stale_reviews_on_push: true, dismissal_restriction: { allowed_actors: [], enabled: false },
          require_code_owner_review: true, require_extra_approval_for_unattributed_changes: true, require_last_push_approval: false,
          required_approving_review_count: 1, required_review_thread_resolution: false, required_reviewers: [],
        },
      },
      {
        type: "required_status_checks",
        parameters: {
          do_not_enforce_on_create: true, strict_required_status_checks_policy: false,
          required_status_checks: ["devkit", "contracts", "rule-tests", "operations", "catalog-reuse", "deployment"].map((c) => ({ context: `checks / ${c}` })),
        },
      },
    ],
    bypass_actors: [],
  };
}

const DELIVERY_TEAMS = ["architect", "security", "devops", "product-manager", "ui-ux", "functional-expert", "product-steward"];

function runRepository(name: string, ruleset: any, teams: readonly string[]): Record<string, Answer> {
  const repo = `/repos/aidlc-sandbox/${name}`;
  return {
    [repo]: ok({ name, visibility: "public", allow_merge_commit: true, allow_squash_merge: false, allow_rebase_merge: false, has_wiki: false, has_projects: false, has_discussions: false, has_issues: true, pull_request_creation_policy: "collaborators_only" }),
    [`${repo}/rulesets?per_page=100`]: ok([{ id: ruleset.id, name: "main", target: "branch", enforcement: "active", source_type: "Repository" }]),
    [`${repo}/rulesets/${ruleset.id}`]: ok(ruleset),
    [`${repo}/teams?per_page=100&page=1`]: ok(teams.map((slug) => ({ slug, permission: "push" }))),
    [`${repo}/actions/permissions/artifact-and-log-retention`]: ok({ days: 90, maximum_allowed_days: 90 }),
    ...environmentAnswers(repo, "agent", ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN"], ["main", "refs/pull/*/merge"]),
  };
}

/** The organization's repositories: the home and Reference repositories, a Run of three, and a probe that is no Run repository. */
function runRepositories(): Record<string, Answer> {
  const names = ["aidlc", "reference", "depreciation", "depreciation-service", "depreciation-app", "probe-02", "old-run"];
  return {
    [`${ORG}/repos?per_page=100&page=1`]: ok(names.map((name) => ({ name, archived: name === "old-run" }))),
    [contents("reference", ".github/workflows/aidlc.yml")]: notFound,
    [contents("depreciation", ".github/workflows/aidlc.yml")]: file(stub(null)),
    [contents("depreciation-service", ".github/workflows/aidlc.yml")]: file(stub("aidlc-sandbox/depreciation")),
    [contents("depreciation-service", ".github/workflows/checks.yml")]: file("    with:\n      kind: service\n"),
    [contents("depreciation-app", ".github/workflows/aidlc.yml")]: file(stub("aidlc-sandbox/depreciation")),
    [contents("depreciation-app", ".github/workflows/checks.yml")]: file("    with:\n      kind: app\n"),
    [contents("probe-02", ".github/workflows/aidlc.yml")]: notFound,
    ...runRepository("depreciation", deliveryRuleset(), DELIVERY_TEAMS),
    ...runRepository("depreciation-service", targetRuleset(12), ["tech-lead"]),
    ...runRepository("depreciation-app", targetRuleset(13), ["tech-lead"]),
  };
}

/** What GitHub answers in a well set-up sandbox, path by path. */
function world(): Record<string, Answer> {
  return {
    [`${ORG}/actions/permissions/workflow`]: ok({ default_workflow_permissions: "read", can_approve_pull_request_reviews: false }),
    [`${ORG}/interaction-limits`]: ok({ limit: "collaborators_only", origin: "organization", expires_at: "2027-06-07T08:10:06Z" }),
    [`${ORG}/actions/permissions/fork-pr-contributor-approval`]: ok({ approval_policy: "all_external_contributors" }),
    [`${ORG}/installations?per_page=100`]: ok({ total_count: 2, installations: [AGENT_INSTALLATION, PROVISIONING_INSTALLATION] }),
    [ORG]: ok({ login: "aidlc-sandbox", plan: { name: "free" } }),
    [`${ORG}/teams?per_page=100&page=1`]: ok(TEAMS.map((slug, i) => ({ slug, id: 100 + i }))),
    ...Object.fromEntries(TEAMS.map((slug, i) => [`${ORG}/teams/${slug}`, ok({ slug, id: 100 + i })])),
    [`${ORG}/teams/functional-expert/memberships/aidlc-proxy-reviewer`]: ok({ state: "active", role: "member" }),
    [`${ORG}/actions/permissions`]: ok({ enabled_repositories: "all", allowed_actions: "selected", sha_pinning_required: true }),
    [`${ORG}/actions/permissions/selected-actions`]: ok({ github_owned_allowed: true, patterns_allowed: ["actions/create-github-app-token@*"], verified_allowed: false }),
    [`${ORG}/actions/permissions/artifact-and-log-retention`]: ok({ days: 90, maximum_allowed_days: 400 }),
    [`${ORG}/actions/secrets`]: ok({ total_count: 0, secrets: [] }),
    ...home(),
    ...reference(),
    ...runRepositories(),
  };
}

/** Runs one check as the executor does: answers what it asks for until it gives a result. */
function run(id: string, answers: Record<string, Answer> = world(), ctx: PreflightContext = context()): CheckResult {
  const check = CATALOG.find((c) => c.id === id);
  if (!check) throw new Error(`no check ${id}`);
  const reads: Record<string, Answer> = {};
  for (let round = 0; round < 20; round++) {
    const evaluation = evaluateCheck(check, ctx, reads);
    if (!("need" in evaluation)) return evaluation;
    for (const path of evaluation.need) {
      const answer = answers[path];
      if (!answer) throw new Error(`${id} reads ${path}, which the fixture does not answer`);
      reads[path] = answer;
    }
  }
  throw new Error(`${id} never gives a result`);
}

test("the workflow token read-only and unable to approve is ok", () => {
  assert.equal(run("github.workflow-token").outcome, "ok");
});

test("a workflow token that can approve pull requests is a fail that names the setting", () => {
  const answers = world();
  answers[`${ORG}/actions/permissions/workflow`] = ok({ default_workflow_permissions: "read", can_approve_pull_request_reviews: true });
  const result = run("github.workflow-token", answers);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /can_approve_pull_request_reviews/);
});

test("a read the token is refused is check by hand with the manual instruction, never ok", () => {
  const answers = world();
  answers[`${ORG}/actions/permissions/workflow`] = refused;
  const result = run("github.workflow-token", answers);
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /403/);
  assert.match(result.detail, /gh api orgs\/aidlc-sandbox\/actions\/permissions\/workflow/);
});

test("a check whose value the environment file leaves null is not configured, and reads nothing", () => {
  const result = run("github.workflow-token", {}, context({ environment: corporate, environmentName: "corporate" }));
  assert.equal(result.outcome, "not configured");
  assert.match(result.detail, /github\.organization/);
});

const check = (id: string) => CATALOG.find((c) => c.id === id)!;
const withVisibility = (visibility: string): unknown => ({ ...(sandbox as object), github: { ...(sandbox as any).github, new_repository_visibility: visibility } });

test("the interaction limit and the fork approval apply only where new repositories are public", () => {
  for (const id of ["github.interaction-limit", "github.fork-approval"]) {
    assert.equal(applies(check(id), sandbox), true, id);
    assert.equal(applies(check(id), withVisibility("private")), false, id);
    assert.equal(applies(check(id), corporate), false, id);
  }
});

test("an interaction limit that expires after 30 days is ok and gives its date", () => {
  const result = run("github.interaction-limit");
  assert.equal(result.outcome, "ok");
  assert.match(result.detail, /2027-06-07/);
});

test("an interaction limit that expires within 30 days is a fail with its date and renewal command", () => {
  const result = run("github.interaction-limit", world(), context({ now: "2027-05-10T00:00:00Z" }));
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /2027-06-07/);
  assert.match(result.detail, /gh api -X PUT orgs\/aidlc-sandbox\/interaction-limits -f limit=collaborators_only -f expiry=six_months/);
});

test("an interaction limit that expires a second after the 30 days is still ok", () => {
  assert.equal(run("github.interaction-limit", world(), context({ now: "2027-05-07T08:10:05Z" })).outcome, "ok");
});

test("no interaction limit, or another limit, is a fail", () => {
  const none = world();
  none[`${ORG}/interaction-limits`] = ok({});
  assert.equal(run("github.interaction-limit", none).outcome, "fail");
  const other = world();
  other[`${ORG}/interaction-limits`] = ok({ limit: "existing_users", origin: "organization", expires_at: "2027-06-07T08:10:06Z" });
  assert.equal(run("github.interaction-limit", other).outcome, "fail");
});

test("fork pull requests of every external contributor need approval", () => {
  assert.equal(run("github.fork-approval").outcome, "ok");
  const answers = world();
  answers[`${ORG}/actions/permissions/fork-pr-contributor-approval`] = ok({ approval_policy: "first_time_contributors" });
  assert.equal(run("github.fork-approval", answers).outcome, "fail");
});

test("the Apps installed on all repositories with exactly their permissions are ok", () => {
  assert.equal(run("github.agent-app").outcome, "ok");
  assert.equal(run("github.provisioning-app").outcome, "ok");
});

test("an extra App permission is a fail, for least privilege", () => {
  const result = run("github.provisioning-app", installations((_, p) => (p.permissions.secrets = "write")));
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /secrets: write/);
});

test("a missing App permission, or a lower one, is a fail", () => {
  const missing = run("github.agent-app", installations((a) => delete a.permissions.actions));
  assert.equal(missing.outcome, "fail");
  assert.match(missing.detail, /actions: read/);
  const lower = run("github.agent-app", installations((a) => (a.permissions.contents = "read")));
  assert.equal(lower.outcome, "fail");
  assert.match(lower.detail, /contents/);
});

test("an App installed on selected repositories only, or not installed, is a fail", () => {
  assert.equal(run("github.agent-app", installations((a) => (a.repository_selection = "selected"))).outcome, "fail");
  assert.equal(run("github.agent-app", installations((a) => (a.app_slug = "another-app"))).outcome, "fail");
});

test("the installations refused to a token that does not own the organization are check by hand", () => {
  const answers = { ...world(), [`${ORG}/installations?per_page=100`]: refused };
  for (const id of ["github.agent-app", "github.provisioning-app"]) assert.equal(run(id, answers).outcome, "check by hand", id);
});


test("the organization on Free is ok while new repositories are public, and a fail when they are private", () => {
  assert.equal(run("github.organization").outcome, "ok");
  const result = run("github.organization", world(), context({ environment: withVisibility("private") }));
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /free/);
});

test("an organization whose plan the token cannot see is check by hand when new repositories are private", () => {
  const answers = { ...world(), [ORG]: ok({ login: "aidlc-sandbox" }) };
  assert.equal(run("github.organization", answers).outcome, "ok");
  assert.equal(run("github.organization", answers, context({ environment: withVisibility("private") })).outcome, "check by hand");
});

test("an organization that does not exist is a fail", () => {
  assert.equal(run("github.organization", { ...world(), [ORG]: notFound }).outcome, "fail");
});

test("every Role's team exists, and a missing one is a fail that names it", () => {
  assert.equal(run("github.teams").outcome, "ok");
  const answers = { ...world(), [`${ORG}/teams?per_page=100&page=1`]: ok(TEAMS.filter((t) => t !== "ui-ux").map((slug) => ({ slug }))) };
  const result = run("github.teams", answers);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /ui-ux/);
});

test("the teams are read a hundred to a page", () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ slug: `other-${i}` }));
  const answers = { ...world(), [`${ORG}/teams?per_page=100&page=1`]: ok(many), [`${ORG}/teams?per_page=100&page=2`]: ok(TEAMS.map((slug) => ({ slug }))) };
  assert.equal(run("github.teams", answers).outcome, "ok");
});

test("a Role with no team yet makes the teams not configured", () => {
  const environment = structuredClone(sandbox) as any;
  environment.roles["ui-ux"].team = null;
  const result = run("github.teams", world(), context({ environment }));
  assert.equal(result.outcome, "not configured");
  assert.match(result.detail, /roles\.ui-ux\.team/);
});

test("a Proxy reviewer is an active member of its Role's team", () => {
  assert.equal(run("github.proxy-reviewers").outcome, "ok");
  const pending = { ...world(), [`${ORG}/teams/functional-expert/memberships/aidlc-proxy-reviewer`]: ok({ state: "pending", role: "member" }) };
  assert.equal(run("github.proxy-reviewers", pending).outcome, "fail");
  const absent = { ...world(), [`${ORG}/teams/functional-expert/memberships/aidlc-proxy-reviewer`]: notFound };
  const result = run("github.proxy-reviewers", absent);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /aidlc-proxy-reviewer/);
});

test("the Proxy reviewers apply where a Role has holders in Jira, and a holder with no Proxy reviewer is not configured", () => {
  const none = structuredClone(sandbox) as any;
  none.roles["functional-expert"].jira_account_ids = [];
  none.roles["functional-expert"].proxy_reviewer = null;
  assert.equal(applies(check("github.proxy-reviewers"), none), false);
  const unknown = structuredClone(sandbox) as any;
  unknown.roles["functional-expert"].proxy_reviewer = null;
  const result = run("github.proxy-reviewers", world(), context({ environment: unknown }));
  assert.equal(result.outcome, "not configured");
  assert.match(result.detail, /roles\.functional-expert\.proxy_reviewer/);
});

test("the Actions policy enables every repository, allows GitHub-owned actions only by selection and requires full SHAs", () => {
  assert.equal(run("github.actions-policy").outcome, "ok");
  const all = { ...world(), [`${ORG}/actions/permissions`]: ok({ enabled_repositories: "all", allowed_actions: "all", sha_pinning_required: true }) };
  assert.equal(run("github.actions-policy", all).outcome, "fail");
  const unpinned = { ...world(), [`${ORG}/actions/permissions`]: ok({ enabled_repositories: "all", allowed_actions: "selected", sha_pinning_required: false }) };
  assert.match(run("github.actions-policy", unpinned).detail, /sha_pinning_required/);
});

test("the organization keeps Actions logs at least as long as the baseline asks of a Run repository", () => {
  assert.equal(run("github.actions-retention").outcome, "ok");
  const short = { ...world(), [`${ORG}/actions/permissions/artifact-and-log-retention`]: ok({ days: 30, maximum_allowed_days: 400 }) };
  const result = run("github.actions-retention", short);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /90/);
});

test("an organization secret is a fail: every credential is an environment secret", () => {
  assert.equal(run("github.organization-secrets").outcome, "ok");
  const one = { ...world(), [`${ORG}/actions/secrets`]: ok({ total_count: 1, secrets: [{ name: "LEAKED" }] }) };
  const result = run("github.organization-secrets", one);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /LEAKED/);
});

test("each home environment holds exactly its secrets and admits main", () => {
  for (const id of ["home.agent-environment", "home.provisioning-environment", "home.jira-environment", "home.gate-environment"]) {
    assert.equal(run(id).outcome, "ok", id);
  }
});

test("the agent environment's model token follows the runtime and the engine", () => {
  const environment = { ...(sandbox as object), runtime: "gh-aw", engine: "copilot" };
  const result = run("home.agent-environment", world(), context({ environment }));
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /missing secrets[^;]*COPILOT_GITHUB_TOKEN/);
  assert.match(result.detail, /extra secrets[^;]*CLAUDE_CODE_OAUTH_TOKEN/);
});

test("an extra secret in a home environment is a fail", () => {
  const answers = { ...world(), ...environmentAnswers(HOME, "jira", ["JIRA_API_TOKEN", "JIRA_EMAIL", "ANTHROPIC_API_KEY"], ["main"]) };
  const result = run("home.jira-environment", answers);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /ANTHROPIC_API_KEY/);
});

test("a home environment that is missing, open to every branch or not admitting main is a fail", () => {
  assert.equal(run("home.gate-environment", { ...world(), [`${HOME}/environments/gate`]: notFound }).outcome, "fail");
  const open = { ...world(), [`${HOME}/environments/gate`]: ok({ name: "gate", deployment_branch_policy: null }) };
  assert.match(run("home.gate-environment", open).detail, /every branch/);
  const noMain = { ...world(), ...environmentAnswers(HOME, "gate", HOME_ENVIRONMENTS["gate"]!.secrets, ["release"]) };
  assert.match(run("home.gate-environment", noMain).detail, /main/);
});

test("an environment's secrets refused to the token are check by hand", () => {
  const answers = { ...world(), [`${HOME}/environments/agent/secrets?per_page=100`]: refused };
  assert.equal(run("home.agent-environment", answers).outcome, "check by hand");
});

test("the jira environment is not configured until the Jira site is, and the gate environment applies only with Proxy reviewers", () => {
  const environment = structuredClone(sandbox) as any;
  environment.jira.site = null;
  assert.equal(run("home.jira-environment", world(), context({ environment })).outcome, "not configured");
  const none = structuredClone(sandbox) as any;
  none.roles["functional-expert"].jira_account_ids = [];
  none.roles["functional-expert"].proxy_reviewer = null;
  assert.equal(applies(check("home.gate-environment"), none), false);
});

test("the home repository's AIDLC_ENVIRONMENT names the environment file being checked", () => {
  assert.equal(run("home.environment-variable").outcome, "ok");
  const other = { ...world(), [`${HOME}/actions/variables/AIDLC_ENVIRONMENT`]: ok({ name: "AIDLC_ENVIRONMENT", value: "corporate" }) };
  assert.equal(run("home.environment-variable", other).outcome, "fail");
  assert.equal(run("home.environment-variable", { ...world(), [`${HOME}/actions/variables/AIDLC_ENVIRONMENT`]: notFound }).outcome, "fail");
});

test("a repository secret of the home repository is a fail", () => {
  assert.equal(run("home.repository-secrets").outcome, "ok");
  const one = { ...world(), [`${HOME}/actions/secrets`]: ok({ total_count: 1, secrets: [{ name: "OLD" }] }) };
  assert.equal(run("home.repository-secrets", one).outcome, "fail");
});

test("a public home repository's reusable workflows are reachable from every repository", () => {
  assert.equal(run("home.reusable-workflows-access").outcome, "ok");
});

test("a private home repository cannot serve public Run repositories", () => {
  const answers = { ...world(), [HOME]: ok({ visibility: "private" }), [`${HOME}/actions/permissions/access`]: ok({ access_level: "organization" }) };
  const result = run("home.reusable-workflows-access", answers);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /public/);
});

test("a private home repository must open its reusable workflows to the organization's private Run repositories", () => {
  const ctx = context({ environment: withVisibility("private") });
  const privateHome = { ...world(), [HOME]: ok({ visibility: "private" }), [`${HOME}/actions/permissions/access`]: ok({ access_level: "none" }) };
  const result = run("home.reusable-workflows-access", privateHome, ctx);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /none/);
  const opened = { ...privateHome, [`${HOME}/actions/permissions/access`]: ok({ access_level: "organization" }) };
  assert.equal(run("home.reusable-workflows-access", opened, ctx).outcome, "ok");
});

test("from the command, the Proxy reviewer's token is check by hand: run the preflight workflow", () => {
  const result = run("gate.proxy-reviewer-token");
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /run the preflight workflow with gate\.proxy-reviewer-token/);
});

test("from the workflow, the Proxy reviewer's token is ok far from its expiry and a fail within 30 days", () => {
  const ctx = context({ executor: "workflow" });
  const path = asSecret("PROXY_REVIEWER_TOKEN", "/user");
  const answer = (expiration: string): Record<string, Answer> => ({ [path]: { status: 200, body: { login: "aidlc-proxy-reviewer" }, expiration } });
  assert.equal(run("gate.proxy-reviewer-token", answer("2027-06-01 00:00:00 UTC"), ctx).outcome, "ok");
  const soon = run("gate.proxy-reviewer-token", answer("2026-12-31 00:00:00 UTC"), ctx);
  assert.equal(soon.outcome, "fail");
  assert.match(soon.detail, /2026-12-31/);
  assert.match(soon.detail, /gh secret set PROXY_REVIEWER_TOKEN --env gate --repo aidlc-sandbox\/aidlc/);
  assert.equal(run("gate.proxy-reviewer-token", { [path]: { status: 401, body: { message: "Bad credentials" } } }, ctx).outcome, "fail");
  const someoneElse = { [path]: { status: 200, body: { login: "fabio-vitali" }, expiration: "2027-06-01 00:00:00 UTC" } };
  assert.equal(run("gate.proxy-reviewer-token", someoneElse, ctx).outcome, "fail");
});

test("the pinned tag of the Reference repository exists and no tag can be moved or deleted", () => {
  assert.equal(run("reference.pinned-tag").outcome, "ok");
  assert.match(run("reference.pinned-tag", { ...world(), [`${REF}/git/ref/tags/v0.7.0`]: notFound }).detail, /v0\.7\.0/);
  const movable = { ...world(), [`${REF}/rulesets/2`]: ok({ id: 2, target: "tag", enforcement: "active", conditions: { ref_name: { exclude: [], include: ["~ALL"] } }, rules: [{ type: "deletion" }] }) };
  assert.equal(run("reference.pinned-tag", movable).outcome, "fail");
  const none = { ...world(), [`${REF}/rulesets?per_page=100`]: ok([]) };
  assert.equal(run("reference.pinned-tag", none).outcome, "fail");
});

const RUN_CHECKS = ["gate.ruleset-stale-dismissal", "runs.ruleset", "runs.agent-environment", "runs.settings"];

test("Run repositories found by their stubs, each as its baseline asks, are ok", () => {
  for (const id of RUN_CHECKS) {
    const result = run(id);
    assert.equal(result.outcome, "ok", `${id}: ${result.detail}`);
    assert.match(result.detail, /3 Run repositories/, id);
  }
});

test("with no Run repository yet, the Run repository checks are ok and say so", () => {
  const answers = { ...world(), [`${ORG}/repos?per_page=100&page=1`]: ok([{ name: "aidlc", archived: false }]) };
  for (const id of RUN_CHECKS) assert.match(run(id, answers).detail, /no Run repository/, id);
});

test("stale approvals kept on a push is a fail named as the one that carries the Gate", () => {
  const ruleset = targetRuleset(12);
  ruleset.rules[2].parameters.dismiss_stale_reviews_on_push = false;
  const answers = { ...world(), [`/repos/aidlc-sandbox/depreciation-service/rulesets/12`]: ok(ruleset) };
  const result = run("gate.ruleset-stale-dismissal", answers);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /depreciation-service/);
  assert.match(result.detail, /Gate/);
  assert.equal(run("runs.ruleset", answers).outcome, "ok", "the rest of the ruleset is unchanged");
});

test("a Run repository with no main ruleset is a fail of both ruleset checks", () => {
  const answers = { ...world(), [`/repos/aidlc-sandbox/depreciation-app/rulesets?per_page=100`]: ok([]) };
  for (const id of ["gate.ruleset-stale-dismissal", "runs.ruleset"]) {
    const result = run(id, answers);
    assert.equal(result.outcome, "fail", id);
    assert.match(result.detail, /depreciation-app/, id);
  }
});

test("any other difference from the derived ruleset is a fail that names it", () => {
  const cases: Array<[string, (r: any) => void, RegExp]> = [
    ["a required check missing", (r) => r.rules[3].parameters.required_status_checks.pop(), /retrospective/],
    ["a required reviewer missing", (r) => r.rules[2].parameters.required_reviewers.pop(), /required_reviewers/],
    ["code-owner review off", (r) => (r.rules[2].parameters.require_code_owner_review = false), /require_code_owner_review/],
    ["a bypass actor", (r) => r.bypass_actors.push({ actor_id: 1, actor_type: "OrganizationAdmin", bypass_mode: "always" }), /bypass_actors/],
    ["an extra rule", (r) => r.rules.push({ type: "required_signatures" }), /required_signatures/],
    ["the ruleset disabled", (r) => (r.enforcement = "evaluate"), /enforcement/],
  ];
  for (const [name, change, pattern] of cases) {
    const ruleset = deliveryRuleset();
    change(ruleset);
    const result = run("runs.ruleset", { ...world(), [`/repos/aidlc-sandbox/depreciation/rulesets/11`]: ok(ruleset) });
    assert.equal(result.outcome, "fail", name);
    assert.match(result.detail, pattern, name);
  }
});

test("bypass actors hidden from a token that does not administer the repository are check by hand", () => {
  const ruleset = deliveryRuleset();
  delete ruleset.bypass_actors;
  const result = run("runs.ruleset", { ...world(), [`/repos/aidlc-sandbox/depreciation/rulesets/11`]: ok(ruleset) });
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /bypass/);
});

test("a Run repository's agent environment admits exactly the baseline's branches and holds exactly its secrets", () => {
  const narrow = { ...world(), ...environmentAnswers("/repos/aidlc-sandbox/depreciation-app", "agent", ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN"], ["main"]) };
  const result = run("runs.agent-environment", narrow);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /depreciation-app/);
  assert.match(result.detail, /refs\/pull\/\*\/merge/);
  const extra = { ...world(), ...environmentAnswers("/repos/aidlc-sandbox/depreciation", "agent", ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "X"], ["main", "refs/pull/*/merge"]) };
  assert.match(run("runs.agent-environment", extra).detail, /extra secrets[^;]*X/);
});

test("a Run repository's settings, team access and retention are the baseline's", () => {
  const missingTeam = { ...world(), [`/repos/aidlc-sandbox/depreciation/teams?per_page=100&page=1`]: ok(DELIVERY_TEAMS.filter((t) => t !== "product-steward").map((slug) => ({ slug, permission: "push" }))) };
  const result = run("runs.settings", missingTeam);
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /depreciation[^-].*product-steward/);
  const extraTeam = { ...world(), [`/repos/aidlc-sandbox/depreciation-app/teams?per_page=100&page=1`]: ok([{ slug: "tech-lead", permission: "push" }, { slug: "security", permission: "admin" }]) };
  assert.match(run("runs.settings", extraTeam).detail, /security/);
  const squash = structuredClone(world());
  (squash["/repos/aidlc-sandbox/depreciation-app"]!.body as any).allow_squash_merge = true;
  assert.match(run("runs.settings", squash).detail, /allow_squash_merge/);
  const wiki = structuredClone(world());
  (wiki["/repos/aidlc-sandbox/depreciation"]!.body as any).has_wiki = true;
  assert.match(run("runs.settings", wiki).detail, /has_wiki/);
  const retention = { ...world(), [`/repos/aidlc-sandbox/depreciation/actions/permissions/artifact-and-log-retention`]: ok({ days: 30 }) };
  assert.match(run("runs.settings", retention).detail, /30/);
});

test("merge settings hidden from a token that cannot administer the repository are check by hand", () => {
  const hidden = structuredClone(world());
  const body = hidden["/repos/aidlc-sandbox/depreciation"]!.body as any;
  delete body.allow_merge_commit;
  delete body.allow_squash_merge;
  delete body.allow_rebase_merge;
  const result = run("runs.settings", hidden);
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /merge settings/);
});

test("a stub that names a Delivery repository that is not one is no Run repository", () => {
  const answers = { ...world(), [contents("depreciation-app", ".github/workflows/aidlc.yml")]: file(stub("aidlc-sandbox/elsewhere")) };
  assert.match(run("runs.settings", answers).detail, /2 Run repositories/);
});

test("one catalog: every check has a unique id, a known owner and what it verifies", () => {
  const ids = CATALOG.map((c) => c.id);
  assert.deepEqual(ids, [...new Set(ids)]);
  for (const c of CATALOG) {
    assert.ok((OWNERS as readonly string[]).includes(c.owner), c.id);
    assert.match(c.verifies, /Adoption guide|setup checklist/, c.id);
  }
});

test("a selection runs one check by id, one owner's checks, or all of them, only where they apply", () => {
  assert.deepEqual(selectChecks({ id: "github.workflow-token" }, sandbox).map((c) => c.id), ["github.workflow-token"]);
  const operator = selectChecks({ owner: "operator" }, sandbox);
  assert.ok(operator.length > 0 && operator.every((c) => c.owner === "operator"));
  const all = selectChecks({}, sandbox).map((c) => c.id);
  assert.ok(all.includes("github.interaction-limit"));
  assert.ok(all.includes("home.reusable-workflows-access"));
  assert.ok(!selectChecks({}, withVisibility("private")).map((c) => c.id).includes("github.interaction-limit"));
});

test("an unknown id or owner is refused, and a check asked by id that does not apply says so", () => {
  assert.throws(() => selectChecks({ id: "github.nothing" }, sandbox), /github\.nothing/);
  assert.throws(() => selectChecks({ owner: "nobody" }, sandbox), /nobody/);
  assert.throws(() => selectChecks({ id: "github.interaction-limit" }, withVisibility("private")), /does not apply/);
});

test("on corporate.yaml every check that applies is not configured, without a single read", () => {
  const ctx = context({ environment: corporate, environmentName: "corporate" });
  const checks = selectChecks({}, corporate);
  assert.ok(checks.length > 10);
  for (const c of checks) {
    const result = evaluateCheck(c, ctx, {});
    assert.ok(!("need" in result), `${c.id} reads GitHub`);
    assert.equal((result as CheckResult).outcome, "not configured", c.id);
  }
});

test("the whole sandbox, well set up, is green but for what the command cannot read", () => {
  const results = selectChecks({}, sandbox).map((c) => run(c.id));
  const notOk = results.filter((r) => r.outcome !== "ok").map((r) => r.id);
  const withSecrets = ["home.agent-keys", "home.provisioning-keys", "gate.proxy-reviewer-token", "jira.project", "jira.site", "gate.jira-token", "engine.model-request"];
  assert.deepEqual(notOk.sort(), [...withSecrets, "jira.automation-rule", "engine.usage-credits"].sort());
  assert.ok(results.every((r) => r.outcome === "ok" || r.outcome === "check by hand"));
});

const result = (id: string, outcome: CheckResult["outcome"]): CheckResult => ({ id, owner: "operator", verifies: "setup checklist, line 1", outcome, detail: `${id} detail` });

test("the report lists fail and not configured, then check by hand, then ok", () => {
  const report = preflightReport([result("a", "ok"), result("b", "check by hand"), result("c", "not configured"), result("d", "fail"), result("e", "ok")]);
  assert.deepEqual(report.results.map((r) => r.id), ["c", "d", "b", "a", "e"]);
  const rows = report.markdown.split("\n").filter((l) => /^\| (ok|fail|not configured|check by hand) \|/.test(l));
  assert.deepEqual(rows.map((r) => r.match(/`([a-z])`/)?.[1]), ["c", "d", "b", "a", "e"]);
});

test("the Preflight is red on any fail or not configured, and check by hand does not make it red", () => {
  assert.equal(preflightReport([result("a", "ok"), result("b", "fail")]).red, true);
  assert.equal(preflightReport([result("a", "ok"), result("b", "not configured")]).red, true);
  assert.equal(preflightReport([result("a", "ok"), result("b", "check by hand")]).red, false);
  assert.match(preflightReport([result("a", "ok")]).markdown, /green/);
  assert.match(preflightReport([result("b", "fail")]).markdown, /red/);
});

test("a pipe in a detail does not break the report's table", () => {
  const report = preflightReport([{ ...result("a", "fail"), detail: "x | y" }]);
  assert.match(report.markdown, /x \\\| y/);
});

test("a 404 on a repository the token cannot see is check by hand, not a fail of what lies under it", () => {
  const hidden = { ...world(), [HOME]: notFound, [`${HOME}/environments/agent`]: notFound, [`${HOME}/actions/variables/AIDLC_ENVIRONMENT`]: notFound };
  for (const id of ["home.agent-environment", "home.environment-variable", "home.reusable-workflows-access"]) {
    const result = run(id, hidden);
    assert.equal(result.outcome, "check by hand", id);
    assert.match(result.detail, /does not exist or this token cannot see it/, id);
  }
  assert.equal(run("reference.pinned-tag", { ...world(), [REF]: notFound }).outcome, "check by hand");
});

// ---------------------------------------------------------------------------------------------
// The checks the workflow makes with the secrets of the home environments.

const workflow = (change: Partial<PreflightContext> = {}): PreflightContext => context({ executor: "workflow", ...change });
const model = (alias: string): string => asSecret("CLAUDE_CODE_OAUTH_TOKEN", `model ${alias}`);
const answered = (models: string[]): Answer => ok({ result: "ready", models });

test("the model token answers one minimal request for each model alias the Agents use", () => {
  const result = run("engine.model-request", { [model("opus")]: answered(["claude-opus-5-5"]), [model("sonnet")]: answered(["claude-sonnet-5-5"]) }, workflow());
  assert.equal(result.outcome, "ok");
  assert.match(result.detail, /opus answered as claude-opus-5-5/);
  assert.match(result.detail, /sonnet answered as claude-sonnet-5-5/);
});

test("a model request the engine refuses is a fail with its answer and the renewal", () => {
  const refusedModel: Answer = { status: 1, body: "Failed to authenticate. API Error: 401 OAuth access token is invalid." };
  const result = run("engine.model-request", { [model("opus")]: refusedModel, [model("sonnet")]: answered(["claude-sonnet-5-5"]) }, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /opus: Failed to authenticate/);
  assert.match(result.detail, /claude setup-token/);
  assert.match(result.detail, /gh secret set CLAUDE_CODE_OAUTH_TOKEN --env agent --repo aidlc-sandbox\/aidlc/);
});

test("the model request follows the runtime and the engine: the API key on gh-aw with Claude, the Copilot token on Copilot", () => {
  const ghAw = (engine: string, copilotCli: string | null = "1.0.40"): unknown => ({ ...(sandbox as object), runtime: "gh-aw", engine, versions: { ...(sandbox as any).versions, copilot_cli: copilotCli } });
  const key = (secret: string, alias: string): string => asSecret(secret, `model ${alias}`);
  const claude = run("engine.model-request", { [key("ANTHROPIC_API_KEY", "opus")]: answered(["claude-opus-5-5"]), [key("ANTHROPIC_API_KEY", "sonnet")]: answered(["claude-sonnet-5-5"]) }, workflow({ environment: ghAw("claude") }));
  assert.equal(claude.outcome, "ok");
  // Early check 2: an alias the organization's Copilot catalog lacks is the CLI's error.
  const unavailable: Answer = { status: 1, body: "Error: Model \"opus\" from --model flag is not available." };
  const copilot = run("engine.model-request", { [key("COPILOT_GITHUB_TOKEN", "opus")]: unavailable, [key("COPILOT_GITHUB_TOKEN", "sonnet")]: answered(["sonnet"]) }, workflow({ environment: ghAw("copilot") }));
  assert.equal(copilot.outcome, "fail");
  assert.match(copilot.detail, /opus: Error: Model "opus" from --model flag is not available/);
  assert.equal(run("engine.model-request", {}, workflow({ environment: ghAw("copilot", null) })).outcome, "not configured");
});

test("from the command, the model request is check by hand: run the preflight workflow", () => {
  const result = run("engine.model-request", {});
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /run the preflight workflow with engine\.model-request/);
});

const INSTALLATION = "/installation/repositories?per_page=1";
const minted = ok({ total_count: 12, repositories: [{ name: "aidlc" }] });
const notMinted: Answer = { status: 0, body: "no token: the App's token could not be minted with this key" };

test("the agent App's key of the agent environment mints a token its installation accepts", () => {
  assert.equal(run("home.agent-keys", { [asSecret("AGENT_PRIVATE_KEY", INSTALLATION)]: minted }, workflow()).outcome, "ok");
  const result = run("home.agent-keys", { [asSecret("AGENT_PRIVATE_KEY", INSTALLATION)]: notMinted }, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /AGENT_CLIENT_ID and AGENT_PRIVATE_KEY of `agent`/);
});

test("the provisioning environment proves its own key and its copy of the agent App's", () => {
  const both = { [asSecret("PROVISIONING_PRIVATE_KEY", INSTALLATION)]: minted, [asSecret("AGENT_PRIVATE_KEY", INSTALLATION)]: minted };
  assert.equal(run("home.provisioning-keys", both, workflow()).outcome, "ok");
  const result = run("home.provisioning-keys", { ...both, [asSecret("AGENT_PRIVATE_KEY", INSTALLATION)]: { status: 401, body: { message: "Bad credentials" } } }, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /AGENT_CLIENT_ID and AGENT_PRIVATE_KEY of `provisioning`/);
  assert.doesNotMatch(result.detail, /PROVISIONING_CLIENT_ID/);
});

const jira = (path: string): string => asSecret("JIRA_API_TOKEN", path);
const status = (id: string, name: string, key: string) => ({ id, name, statusCategory: { key } });

/** What the scripts' token reads of the sandbox's project. */
function jiraProject(): Record<string, Answer> {
  return {
    [jira("/project/AIDLC")]: ok({ id: "10000", key: "AIDLC", issueTypes: [{ id: "10000", name: "Epic" }, { id: "10002", name: "Story" }, { id: "10001", name: "Subtask" }, { id: "10005", name: "Review" }] }),
    [jira("/project/AIDLC/statuses")]: ok([
      { id: "10000", name: "Epic", statuses: [status("10000", "To Do", "new")] },
      {
        id: "10005",
        name: "Review",
        statuses: [status("10002", "Waiting for review", "new"), status("10003", "Approved", "indeterminate"), status("10004", "Changes requested", "indeterminate"), status("10005", "Merged", "done"), status("6", "Closed", "done")],
      },
    ]),
  };
}

test("the scripts' Jira token reads the project, which has the issue types and Review statuses the environment file names", () => {
  const result = run("jira.project", jiraProject(), workflow());
  assert.equal(result.outcome, "ok");
});

test("an issue type the project lacks, or a Review type with another name, is a fail", () => {
  const answers = jiraProject();
  answers[jira("/project/AIDLC")] = ok({ id: "10000", key: "AIDLC", issueTypes: [{ id: "10000", name: "Epic" }, { id: "10002", name: "Story" }, { id: "10005", name: "Bug" }] });
  const result = run("jira.project", answers, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /jira\.issue_types\.task.*10001/);
  assert.match(result.detail, /jira\.issue_types\.review.*Bug/);
});

test("a Review status the workflow lacks, or under another name, is a fail", () => {
  const answers = jiraProject();
  const statuses = (answers[jira("/project/AIDLC/statuses")]!.body as any[])[1].statuses;
  statuses.splice(3, 1);
  statuses[0].name = "Open";
  const result = run("jira.project", answers, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /merged/);
  assert.match(result.detail, /waiting_for_review.*Open/);
});

test("the scripts' Jira token refused is a fail with its renewal in both environments", () => {
  const answers = { ...jiraProject(), [jira("/project/AIDLC")]: { status: 401, body: { code: 401, message: "Unauthorized" } } };
  const result = run("jira.project", answers, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /401/);
  assert.match(result.detail, /--env jira/);
  assert.match(result.detail, /--env gate/);
});

const SANDBOX_SITE = {
  holder: "712020:76c95afb-a9e6-43db-855e-3b27bcea318b",
  product: "557058:1ada7a4d-f524-4092-8473-09eb31f55d14",
  feGroup: "5e1d9bed-8560-43c0-bfd4-9c785f5e94d5",
  productGroup: "8561298e-43b7-4a28-8811-4e44bf235fcf",
};
const site = (change: (site: SiteSnapshot) => void = () => {}): Record<string, Answer> => ({ [jira("jira-site")]: ok(configuredSite(change, SANDBOX_SITE)) });

test("a Jira site whose plan is Nothing to change, with the ids the environment file records, is ok", () => {
  const result = run("jira.site", site(), workflow());
  assert.equal(result.outcome, "ok");
  assert.match(result.detail, /Nothing to change/);
});

test("the site's configuration refused to the scripts' token is check by hand: the administrator's plan", () => {
  const answers = { [jira("jira-site")]: { status: 401, body: "GET /screens?maxResults=100 answered 401" } };
  const result = run("jira.site", answers, workflow());
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /GET \/screens/);
  assert.match(result.detail, /node product\/scripts\/jira-site\.ts plan/);
});

test("a site that differs from the plan is a fail that lists the differences", () => {
  const result = run("jira.site", site((s) => (s.groups[0]!.members = [])), workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /add 712020:76c95afb-a9e6-43db-855e-3b27bcea318b to aidlc-functional-expert/);
});

test("an id the site has that the environment file does not record is a fail", () => {
  const environment = structuredClone(sandbox) as any;
  environment.jira.review_workflow.screen = "10009";
  const result = run("jira.site", site(), workflow({ environment }));
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /jira\.review_workflow\.screen.*10009.*10003/);
});

test("the gate environment's copy of the Jira token reads the project", () => {
  assert.equal(run("gate.jira-token", jiraProject(), workflow()).outcome, "ok");
  const result = run("gate.jira-token", { [jira("/project/AIDLC")]: { status: 401, body: { message: "Unauthorized" } } }, workflow());
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /gh secret set JIRA_API_TOKEN --env gate/);
  assert.equal(applies(check("gate.jira-token"), (() => { const e = structuredClone(sandbox) as any; for (const r of Object.values<any>(e.roles)) { r.jira_account_ids = []; r.proxy_reviewer = null; } return e; })()), false);
});

test("a setting with no API is check by hand from both executors, with where to look", () => {
  for (const ctx of [context(), workflow()]) {
    const credits = run("engine.usage-credits", {}, ctx);
    assert.equal(credits.outcome, "check by hand");
    assert.match(credits.detail, /claude\.ai/);
    const rule = run("jira.automation-rule", {}, ctx);
    assert.equal(rule.outcome, "check by hand");
    assert.match(rule.detail, /AIDLC Review decision to GitHub/);
  }
});

test("the usage credits concern the subscription only", () => {
  assert.equal(applies(check("engine.usage-credits"), sandbox), true);
  assert.equal(applies(check("engine.usage-credits"), corporate), false);
});

test("each check runs in the job of the environment whose secret it reads, and GitHub's reads in provisioning", () => {
  const jobs = Object.fromEntries(JOBS.map((job) => [job, CATALOG.filter((c) => jobOf(c) === job).map((c) => c.id)]));
  assert.deepEqual(jobs["agent"], ["home.agent-keys", "engine.model-request"]);
  assert.deepEqual(jobs["jira"], ["jira.project", "jira.site"]);
  assert.deepEqual(jobs["gate"], ["gate.proxy-reviewer-token", "gate.jira-token"]);
  assert.ok(jobs["provisioning"]!.includes("home.provisioning-keys"));
  assert.ok(jobs["provisioning"]!.includes("github.workflow-token"));
  assert.ok(jobs["provisioning"]!.includes("engine.usage-credits"));
});

test("the whole sandbox, well set up, from the workflow, is green and by hand only where there is no API", () => {
  const secrets: Record<string, Answer> = {
    ...world(),
    ...jiraProject(),
    ...site(),
    [asSecret("AGENT_PRIVATE_KEY", INSTALLATION)]: minted,
    [asSecret("PROVISIONING_PRIVATE_KEY", INSTALLATION)]: minted,
    [model("opus")]: answered(["claude-opus-5-5"]),
    [model("sonnet")]: answered(["claude-sonnet-5-5"]),
    [asSecret("PROXY_REVIEWER_TOKEN", "/user")]: { status: 200, body: { login: "aidlc-proxy-reviewer" }, expiration: "2027-12-07 00:00:00 UTC" },
  };
  const report = preflightReport(selectChecks({}, sandbox).map((c) => run(c.id, secrets, workflow())));
  assert.equal(report.red, false);
  assert.deepEqual(report.results.filter((r) => r.outcome !== "ok").map((r) => r.id).sort(), ["engine.usage-credits", "jira.automation-rule"]);
});

test("from the workflow, a read the App's token is refused is check by hand: run the command with an owner's token", () => {
  const answers = { ...world(), [`${ORG}/actions/permissions/workflow`]: refused };
  const result = run("github.workflow-token", answers, workflow());
  assert.equal(result.outcome, "check by hand");
  assert.match(result.detail, /403/);
  assert.match(result.detail, /run the command with an owner's token: `node product\/scripts\/preflight\.ts --check github\.workflow-token`/);
});

test("each Proxy reviewer can dispatch the home repository's review workflow: write on it", () => {
  const path = `${HOME}/collaborators/aidlc-proxy-reviewer/permission`;
  assert.equal(run("home.proxy-reviewer-write", { ...world(), [path]: ok({ permission: "write", role_name: "write" }) }).outcome, "ok");
  const result = run("home.proxy-reviewer-write", { ...world(), [path]: ok({ permission: "read", role_name: "read" }) });
  assert.equal(result.outcome, "fail");
  assert.match(result.detail, /aidlc-proxy-reviewer.*read/);
  assert.equal(run("home.proxy-reviewer-write", { ...world(), [path]: refused }).outcome, "check by hand");
});

test("the workflow's plan: the jobs that have checks, and the CLI and token of the model request", () => {
  assert.deepEqual(workflowPlan(selectChecks({}, sandbox), sandbox), {
    jobs: ["agent", "provisioning", "jira", "gate"],
    modelRequest: { cli: "claude-code", version: "2.1.337", token: "CLAUDE_CODE_OAUTH_TOKEN" },
  });
  assert.deepEqual(workflowPlan(selectChecks({ id: "jira.site" }, sandbox), sandbox), { jobs: ["jira"], modelRequest: null });
  const copilot = { ...(sandbox as object), runtime: "gh-aw", engine: "copilot", versions: { ...(sandbox as any).versions, copilot_cli: "1.0.40" } };
  assert.deepEqual(workflowPlan(selectChecks({ id: "engine.model-request" }, copilot), copilot).modelRequest, { cli: "copilot", version: "1.0.40", token: "COPILOT_GITHUB_TOKEN" });
  // No pinned CLI: the check is not configured, and nothing is installed.
  assert.equal(workflowPlan(selectChecks({ id: "engine.model-request" }, corporate), corporate).modelRequest, null);
});

test("a selected check that no job reported is a fail that names its job", () => {
  const checks = selectChecks({ owner: "jira-administrator" }, sandbox);
  const merged = mergedResults(checks, [{ id: "jira.project", owner: "jira-administrator", verifies: "x", outcome: "ok", detail: "fine" }]);
  assert.deepEqual(merged.map((r) => `${r.id} ${r.outcome}`), ["jira.project ok", "jira.site fail"]);
  assert.match(merged[1]!.detail, /the jira job gave no result/);
});
