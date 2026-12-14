import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { applies, asSecret, evaluateCheck, preflightReport, selectChecks, CATALOG, OWNERS, type Answer, type CheckResult, type PreflightContext } from "./preflight.ts";

const read = (path: string): unknown => parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const product = read("../../config/product.yaml");
const sandbox = read("../../config/environments/sandbox.yaml");
const corporate = read("../../config/environments/corporate.yaml");

const ORG = "/orgs/aidlc-sandbox";

function context(change: Partial<PreflightContext> = {}): PreflightContext {
  return { product, environment: sandbox, environmentName: "sandbox", home: "aidlc-sandbox/aidlc", now: "2026-12-14T09:00:00Z", executor: "command", ...change };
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
  const notOk = results.filter((r) => r.outcome !== "ok").map((r) => `${r.id}: ${r.outcome}`);
  assert.deepEqual(notOk, ["gate.proxy-reviewer-token: check by hand"]);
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
