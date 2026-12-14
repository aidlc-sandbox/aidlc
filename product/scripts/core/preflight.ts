// The Preflight: the Product's only check of an environment, started by someone and never by a
// Run (GLOSSARY.md). It reads live settings only: what `test` and `npm run check` already check
// in the home repository's content is not repeated here.
//
// The unit is a check. Each has a stable id, one owner (who fixes it), the step of the Adoption
// guide or line of the setup checklist it verifies, and declares when it applies from the
// environment file. One catalog, no per-environment list. A check is evaluated over a snapshot
// of GitHub's answers to GET requests, keyed by path: when it needs a path the snapshot lacks it
// asks for it, and the executor reads it and evaluates again, so a check can discover what to
// read (the Run repositories) and runs alone, by id, by owner or with all the others.
//
// Outcomes: `ok`, `fail`, `check by hand` and `not configured`. What the caller's token is
// refused, and a setting with no API, is `check by hand` with the manual instruction, never
// `ok`. A null value the check needs in the environment file is `not configured`.

import { withTeamIds, type RepositoryKind } from "./ownership.ts";
import { callsHome, deliveryNamedBy, isDeliveryStub, STUB } from "./provisioning.ts";
import { agentSecrets, planRepository, type RepositoryPlan } from "./repository-plan.ts";

export const OUTCOMES = ["fail", "not configured", "check by hand", "ok"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Who fixes a check. */
export const OWNERS = ["organization-owner", "operator", "security"] as const;
export type Owner = (typeof OWNERS)[number];

/** GitHub's answer to `GET <path>`. `expiration` is the `GitHub-Authentication-Token-Expiration` header. */
export type Answer = { status: number; body: unknown; expiration?: string | null };
export type Reads = Readonly<Record<string, Answer>>;

/** The key of a read made with a secret of a home environment, which only the workflow can make. */
export function asSecret(secret: string, path: string): string {
  return `${secret} ${path}`;
}

export type PreflightContext = {
  /** product.yaml and the environment file, parsed and validated against their schemas. */
  product: unknown;
  environment: unknown;
  /** The environment file's name, which `AIDLC_ENVIRONMENT` must give. */
  environmentName: string;
  /** `owner/name` of the home repository. */
  home: string;
  /** ISO time of the run, for expiries. */
  now: string;
  /** The command runs with the caller's token; the workflow with the environments' secrets. */
  executor: "command" | "workflow";
};

export type CheckResult = { id: string; owner: Owner; verifies: string; outcome: Outcome; detail: string };
export type Evaluation = { need: string[] } | CheckResult;

type Verdict = { outcome: Outcome; detail: string };
type Step = { need: string[] } | Verdict;

export type Check = {
  id: string;
  owner: Owner;
  /** The Adoption guide step or setup checklist line it verifies. */
  verifies: string;
  /**
   * When it applies: the environment file's fields it needs (a null one makes it `not
   * configured`), and, when given, whether the environment brings it at all.
   */
  needs: (environment: unknown) => string[];
  appliesTo?: (environment: unknown) => boolean;
  /** The secret of a home environment it reads with: from the command it is `check by hand`. */
  secret?: string;
  evaluate: (context: PreflightContext, reader: Reader) => Step;
};

/** Evaluates one check over the reads made so far: its result, or the paths it still needs. */
export function evaluateCheck(check: Check, context: PreflightContext, reads: Reads): Evaluation {
  const head = { id: check.id, owner: check.owner, verifies: check.verifies };
  const missing = check.needs(context.environment).filter((path) => valueAt(context.environment, path) === null);
  if (missing.length > 0) {
    return { ...head, outcome: "not configured", detail: `set ${missing.map((m) => `\`${m}\``).join(", ")} in the environment file` };
  }
  if (check.secret !== undefined && context.executor === "command") {
    return { ...head, outcome: "check by hand", detail: `run the preflight workflow with ${check.id}: it reads with ${check.secret}` };
  }
  const step = check.evaluate(context, new Reader(reads));
  return "need" in step ? { need: [...new Set(step.need)] } : { ...head, ...step };
}

/** Whether a check applies to the environment at all; a check that does not is left out of the run. */
export function applies(check: Check, environment: unknown): boolean {
  return check.appliesTo === undefined || check.appliesTo(environment);
}

/** Which checks to run: one by id, one owner's, or all; only those that apply to the environment. */
export function selectChecks(selection: { id?: string; owner?: string }, environment: unknown): Check[] {
  if (selection.id !== undefined) {
    const check = CATALOG.find((c) => c.id === selection.id);
    if (check === undefined) throw new Error(`no check is called ${selection.id}: the checks are ${CATALOG.map((c) => c.id).join(", ")}`);
    if (!applies(check, environment)) throw new Error(`${check.id} does not apply to this environment file`);
    return [check];
  }
  if (selection.owner !== undefined && !(OWNERS as readonly string[]).includes(selection.owner)) {
    throw new Error(`no owner is called ${selection.owner}: the owners are ${OWNERS.join(", ")}`);
  }
  return CATALOG.filter((c) => (selection.owner === undefined || c.owner === selection.owner) && applies(c, environment));
}

export type PreflightReport = { red: boolean; results: CheckResult[]; markdown: string };

/** The report: `fail` and `not configured` first, then `check by hand`, then `ok`; red on any of the first two. */
export function preflightReport(results: readonly CheckResult[]): PreflightReport {
  const rank = (outcome: Outcome): number => (outcome === "fail" || outcome === "not configured" ? 0 : outcome === "check by hand" ? 1 : 2);
  const ordered = results.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r.outcome) - rank(b.r.outcome) || a.i - b.i).map(({ r }) => r);
  const red = ordered.some((r) => rank(r.outcome) === 0);
  const count = (outcome: Outcome): number => ordered.filter((r) => r.outcome === outcome).length;
  const cell = (text: string): string => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const markdown = [
    `## Preflight: ${red ? "red" : "green"}`,
    "",
    OUTCOMES.map((o) => `${count(o)} ${o}`).join(", "),
    "",
    "| Outcome | Check | Owner | Verifies | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...ordered.map((r) => `| ${r.outcome} | \`${r.id}\` | ${r.owner} | ${cell(r.verifies)} | ${cell(r.detail)} |`),
  ].join("\n");
  return { red, results: ordered, markdown };
}

// ---------------------------------------------------------------------------------------------
// Reading the snapshot.

/** Thrown inside a check when a path is not read yet; evaluateCheck turns it into `need`. */
class Pending {
  readonly paths: string[];
  constructor(paths: string[]) {
    this.paths = paths;
  }
}

/** Thrown inside a check when an answer settles its outcome (a refusal, an absence). */
class Settled {
  readonly verdict: Verdict;
  constructor(verdict: Verdict) {
    this.verdict = verdict;
  }
}

type Refusal = {
  /** What to run or where to look instead, when the token is refused. */
  byHand: string;
  /** Whether a 404 means the token may not see it (true) or that it does not exist (false). */
  notFoundIsRefusal?: boolean;
  /** The fail when a 404 means that it does not exist. */
  absent?: string;
};

export class Reader {
  private readonly reads: Reads;
  constructor(reads: Reads) {
    this.reads = reads;
  }

  /** The answers to every path, or Pending naming those not read yet. */
  answers(paths: readonly string[]): Answer[] {
    const missing = paths.filter((p) => !(p in this.reads));
    if (missing.length > 0) throw new Pending(missing);
    return paths.map((p) => this.reads[p]!);
  }

  /** The body of a 200, or the check settled: a refusal is `check by hand`, an absence a `fail`. */
  body(path: string, refusal: Refusal): unknown {
    const [answer] = this.answers([path]);
    return bodyOf(path, answer!, refusal);
  }

  /** The body of a 200, or null on a 404: something that may not exist. */
  optional(path: string, refusal: Refusal): unknown {
    const [answer] = this.answers([path]);
    return answer!.status === 404 ? null : bodyOf(path, answer!, refusal);
  }

  /** Every item of a listing, a hundred to a page: `<path>?per_page=100&page=<n>`. */
  pages(path: string, refusal: Refusal): unknown[] {
    const items: unknown[] = [];
    for (let page = 1; ; page++) {
      const batch = list(this.body(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`, refusal));
      items.push(...batch);
      if (batch.length < 100) return items;
    }
  }

  /** The bodies of several paths, read together. */
  bodies(paths: readonly string[], refusal: Refusal): unknown[] {
    const answers = this.answers(paths);
    return answers.map((answer, i) => bodyOf(paths[i]!, answer, refusal));
  }
}

function bodyOf(path: string, answer: Answer, refusal: Refusal): unknown {
  if (answer.status === 200) return answer.body;
  if (answer.status === 404 && !refusal.notFoundIsRefusal && refusal.absent !== undefined) {
    throw new Settled({ outcome: "fail", detail: refusal.absent });
  }
  const why = answer.status === 401 || answer.status === 403 || answer.status === 404 ? "refused this token" : "answered";
  throw new Settled({ outcome: "check by hand", detail: `GitHub ${why} \`GET ${path}\` (${answer.status}): ${refusal.byHand}` });
}

/** Runs `read` on every item, so that the reads all of them still need are asked for at once. */
function eachRead<T>(items: readonly T[], read: (item: T) => void): void {
  const pending: string[] = [];
  for (const item of items) {
    try {
      read(item);
    } catch (thrown) {
      if (!(thrown instanceof Pending)) throw thrown;
      pending.push(...thrown.paths);
    }
  }
  if (pending.length > 0) throw new Pending(pending);
}

function settle(evaluate: Check["evaluate"]): Check["evaluate"] {
  return (context, reader) => {
    try {
      return evaluate(context, reader);
    } catch (thrown) {
      if (thrown instanceof Pending) return { need: thrown.paths };
      if (thrown instanceof Settled) return thrown.verdict;
      throw thrown;
    }
  };
}

// ---------------------------------------------------------------------------------------------
// The catalog.

const ORGANIZATION = "github.organization";

function organization(context: PreflightContext): string {
  return String(valueAt(context.environment, ORGANIZATION));
}

/** The manual instruction for a GET: the same read with an owner's token. */
function ghApi(path: string): string {
  return `check with an owner's token: \`gh api ${path.replace(/^\//, "")}\``;
}

function differences(expected: Readonly<Record<string, unknown>>, actual: unknown): string[] {
  return Object.entries(expected)
    .filter(([key, value]) => JSON.stringify(field(actual, key)) !== JSON.stringify(value))
    .map(([key, value]) => `\`${key}\` is ${JSON.stringify(field(actual, key) ?? null)}, not ${JSON.stringify(value)}`);
}

/** A credential or setting that expires: a `fail` when expired or expiring within 30 days. */
export const EXPIRY_WINDOW_DAYS = 30;

function expiry(what: string, expiresAt: string, now: string, renewal: string): Verdict {
  const expires = Date.parse(expiresAt);
  if (Number.isNaN(expires)) return { outcome: "fail", detail: `${what} gives no readable expiry (${JSON.stringify(expiresAt)}); renew it: ${renewal}` };
  const date = new Date(expires).toISOString().slice(0, 10);
  const days = (expires - Date.parse(now)) / 86_400_000;
  if (days <= 0) return { outcome: "fail", detail: `${what} expired on ${date}; renew it: ${renewal}` };
  if (days <= EXPIRY_WINDOW_DAYS) return { outcome: "fail", detail: `${what} expires on ${date}, within ${EXPIRY_WINDOW_DAYS} days; renew it: ${renewal}` };
  return { outcome: "ok", detail: `${what} expires on ${date}` };
}

/** The Roles of the environment file. */
function roles(environment: unknown): string[] {
  return Object.keys(record(valueAt(environment, "roles")));
}

/** The Roles whose holders decide from Jira, or may (their holders not known yet): they need a Proxy reviewer. */
function rolesWithJiraHolders(environment: unknown): string[] {
  return roles(environment).filter((role) => {
    const ids = valueAt(environment, `roles.${role}.jira_account_ids`);
    return ids === null || list(ids).length > 0 || valueAt(environment, `roles.${role}.proxy_reviewer`) !== null;
  });
}

const hasJiraHolders = (environment: unknown): boolean => rolesWithJiraHolders(environment).length > 0;

const isPublic = (environment: unknown): boolean => valueAt(environment, "github.new_repository_visibility") === "public";

/** The fields the model token of the `agent` environment follows. */
function runtimeFields(environment: unknown): string[] {
  return valueAt(environment, "runtime") === "gh-aw" ? ["runtime", "engine"] : ["runtime"];
}

/** Compares a list of names exactly: what is missing and what is extra. */
function exactNames(what: string, expected: readonly string[], actual: readonly string[]): string[] {
  const missing = expected.filter((n) => !actual.includes(n)).sort();
  const extra = actual.filter((n) => !expected.includes(n)).sort();
  return [...(missing.length > 0 ? [`missing ${what}: ${missing.join(", ")}`] : []), ...(extra.length > 0 ? [`extra ${what}: ${extra.join(", ")}`] : [])];
}

/**
 * A repository, read before anything under it: GitHub answers 404 for a private repository the
 * token cannot see, so a 404 here is `check by hand`, and a 404 under it then means absent.
 */
function visibleRepository(reader: Reader, repository: string): unknown {
  const path = `/repos/${repository}`;
  return reader.body(path, { byHand: `${repository} does not exist or this token cannot see it: ${ghApi(path)}`, notFoundIsRefusal: true });
}

/**
 * An environment of a repository: it exists, it admits only the branches its policy names, among
 * them `branches` (all of them, and nothing else, when `exact`), and it holds exactly `secrets`.
 */
function environmentProblems(reader: Reader, repository: string, name: string, secrets: readonly string[], branches: readonly string[], exact: boolean): string[] {
  visibleRepository(reader, repository);
  const path = `/repos/${repository}/environments/${name}`;
  const environment = reader.body(path, { byHand: ghApi(path), absent: `${repository} has no environment \`${name}\`` });
  const problems: string[] = [];
  const policy = field(environment, "deployment_branch_policy");
  if (policy === null || policy === undefined) problems.push(`\`${name}\` admits every branch`);
  else if (field(policy, "custom_branch_policies") === true) {
    const policiesPath = `${path}/deployment-branch-policies?per_page=100`;
    const admitted = list(field(reader.body(policiesPath, { byHand: ghApi(policiesPath), notFoundIsRefusal: true }), "branch_policies")).map((b) => String(field(b, "name")));
    if (exact) problems.push(...exactNames(`deployment branches of \`${name}\``, branches, admitted));
    else {
      const missing = branches.filter((b) => !admitted.includes(b));
      if (missing.length > 0) problems.push(`\`${name}\` does not admit ${missing.join(", ")}`);
    }
  } else if (exact || !branches.every((b) => b === "main")) problems.push(`\`${name}\` admits the protected branches, not ${branches.join(", ")}`);
  const secretsPath = `${path}/secrets?per_page=100`;
  const held = list(field(reader.body(secretsPath, { byHand: ghApi(`${path}/secrets`), notFoundIsRefusal: true }), "secrets")).map((s) => String(field(s, "name")));
  problems.push(...exactNames(`secrets of \`${name}\``, secrets, held));
  return problems;
}

/** No secret at the level of the organization or the repository: every credential is an environment secret. */
function noSecrets(reader: Reader, path: string, level: string): Verdict {
  const body = reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true });
  const names = list(field(body, "secrets")).map((s) => String(field(s, "name")));
  const count = Number(field(body, "total_count") ?? names.length);
  return verdictOf(count > 0 ? [`${count} ${level} secrets (${names.join(", ")}); every credential is an environment secret of the home repository`] : [], "none");
}

const JIRA_SECRETS = ["JIRA_API_TOKEN", "JIRA_EMAIL"];
const PROXY_REVIEWER_TOKEN = "PROXY_REVIEWER_TOKEN";

/** A home environment: the secrets it holds, from the environment file, and `main` admitted. */
function homeEnvironmentCheck(name: string, line: number, secrets: (environment: unknown) => string[], options: Pick<Check, "appliesTo"> & { needs: (environment: unknown) => string[] }): Check {
  return {
    id: `home.${name}-environment`,
    owner: "operator",
    verifies: `Adoption guide: GitHub, step 6; setup checklist, line ${line}`,
    needs: options.needs,
    ...(options.appliesTo ? { appliesTo: options.appliesTo } : {}),
    evaluate: settle((context, reader) => {
      const expected = secrets(context.environment);
      return verdictOf(environmentProblems(reader, context.home, name, expected, ["main"], false), `${expected.join(", ")}; admits main`);
    }),
  };
}

/** Parses GitHub's token expiration header (`2027-01-01 00:00:00 UTC`, or with an offset). */
function expirationTime(header: string): string {
  return header.trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ?(UTC|[+-]\d{2}:?\d{2})$/, (_, d: string, t: string, z: string) => `${d}T${t}${z === "UTC" ? "Z" : z}`);
}

// The Run repositories: Delivery repositories found by their stub, which calls the home
// repository and names no Delivery repository, and the Targets whose stub names one of them.

/** A Target's checks overlay, whose `kind:` gives the Target's kind to the home repository. */
const CHECKS_OVERLAY = ".github/workflows/checks.yml";

type RunRepository = { name: string; kind: RepositoryKind };

function runRepositories(context: PreflightContext, reader: Reader): RunRepository[] {
  const org = organization(context);
  const listing = reader.pages(`/orgs/${org}/repos`, { byHand: ghApi(`/orgs/${org}/repos`), notFoundIsRefusal: true });
  const homeName = context.home.split("/")[1];
  const names = listing.filter((r) => field(r, "archived") !== true && field(r, "name") !== homeName).map((r) => String(field(r, "name")));
  const stubs = new Map<string, string | null>();
  const text = (repository: string, path: string): string | null => {
    const body = reader.optional(`/repos/${org}/${repository}/contents/${path}`, { byHand: ghApi(`/repos/${org}/${repository}/contents/${path}`), notFoundIsRefusal: false });
    return body === null ? null : decoded(body);
  };
  eachRead(names, (name) => stubs.set(name, text(name, STUB)));
  const deliveries = names.filter((name) => isDeliveryStub(stubs.get(name) ?? null, context.home));
  const targets = names.filter((name) => {
    const stub = stubs.get(name) ?? null;
    return stub !== null && callsHome(stub, context.home) && deliveries.some((d) => deliveryNamedBy(stub) === `${org}/${d}`);
  });
  const kinds = reader.bodies(
    targets.map((name) => `/repos/${org}/${name}/contents/${CHECKS_OVERLAY}`),
    { byHand: ghApi(`/repos/${org}/<target>/contents/${CHECKS_OVERLAY}`), notFoundIsRefusal: false, absent: `a Target has no ${CHECKS_OVERLAY}` },
  );
  return [
    ...deliveries.map((name): RunRepository => ({ name, kind: "delivery" })),
    ...targets.map((name, i): RunRepository => {
      const kind = decoded(kinds[i]).match(/^\s*kind:\s*["']?(service|app)["']?\s*$/m)?.[1];
      if (kind === undefined) throw new Settled({ outcome: "fail", detail: `${org}/${name}: its ${CHECKS_OVERLAY} names no kind` });
      return { name, kind: kind as RepositoryKind };
    }),
  ];
}

function decoded(body: unknown): string {
  return Buffer.from(String(field(body, "content") ?? ""), "base64").toString("utf8");
}

/** What the baseline makes of a Run repository of the kind, as start-run and provisioning apply it. */
function baselineOf(context: PreflightContext, repository: RunRepository): RepositoryPlan {
  return planRepository({ product: context.product, environment: context.environment, kind: repository.kind, name: repository.name, description: "", commits: [] });
}

/** The fields the baseline of a Run repository reads from the environment file. */
function baselineFields(environment: unknown): string[] {
  return [ORGANIZATION, "github.operator", "github.new_repository_visibility", ...roles(environment).map((role) => `roles.${role}.team`), ...runtimeFields(environment)];
}

/**
 * A check over every Run repository: `problems` lists, for one repository, how it differs from
 * the baseline; a repository that cannot be read settles the whole check.
 */
function runRepositoriesCheck(id: string, verifies: string, problems: (context: PreflightContext, reader: Reader, repository: RunRepository) => string[], ok: string): Check {
  return {
    id,
    owner: "operator",
    verifies,
    needs: baselineFields,
    evaluate: settle((context, reader) => {
      const repositories = runRepositories(context, reader);
      if (repositories.length === 0) return { outcome: "ok", detail: "no Run repository exists yet" };
      const found: string[] = [];
      eachRead(repositories, (repository) => found.push(...problems(context, reader, repository).map((p) => `\`${repository.name}\`: ${p}`)));
      return verdictOf(found, `${repositories.length} Run repositories ${ok}`);
    }),
  };
}

/** The live `main` ruleset of a Run repository, or null when it has none. */
function mainRuleset(context: PreflightContext, reader: Reader, name: string): unknown {
  const repo = `/repos/${organization(context)}/${name}`;
  const listing = list(reader.body(`${repo}/rulesets?per_page=100`, { byHand: ghApi(`${repo}/rulesets`), notFoundIsRefusal: true }));
  const summary = listing.find((r) => field(r, "name") === "main" && field(r, "target") === "branch" && field(r, "source_type") !== "Organization");
  if (summary === undefined) return null;
  return reader.body(`${repo}/rulesets/${String(field(summary, "id"))}`, { byHand: ghApi(`${repo}/rulesets/${String(field(summary, "id"))}`), notFoundIsRefusal: true });
}

const STALE_DISMISSAL = "dismiss_stale_reviews_on_push";

function pullRequestRule(ruleset: unknown): unknown {
  return list(field(ruleset, "rules")).find((r) => field(r, "type") === "pull_request");
}

/** A parameter's value made comparable: an absent required_reviewers is none; lists GitHub may reorder are sorted. */
function normalized(key: string, value: unknown): unknown {
  if (key === "required_reviewers") {
    return list(value ?? [])
      .map((r) => ({ id: field(field(r, "reviewer"), "id"), type: field(field(r, "reviewer"), "type"), minimum_approvals: field(r, "minimum_approvals"), file_patterns: [...list(field(r, "file_patterns"))].map(String).sort() }))
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (key === "required_status_checks") return list(value).map((c) => String(field(c, "context"))).sort();
  if (key === "allowed_merge_methods" || key === "include" || key === "exclude") return [...list(value)].map(String).sort();
  return value;
}

/** How a live ruleset differs from the derived one, but for the stale-review dismissal, which has its own check. */
function rulesetProblems(expected: unknown, actual: unknown): string[] {
  const problems: string[] = [];
  if (!("bypass_actors" in record(actual))) {
    throw new Settled({ outcome: "check by hand", detail: "the token cannot see the rulesets' bypass actors: run the command with a token that administers the Run repositories" });
  }
  for (const key of ["target", "enforcement", "bypass_actors"]) {
    if (JSON.stringify(field(actual, key)) !== JSON.stringify(field(expected, key))) problems.push(`\`${key}\` is ${JSON.stringify(field(actual, key))}, not ${JSON.stringify(field(expected, key))}`);
  }
  for (const key of ["include", "exclude"]) {
    const want = normalized(key, field(field(field(expected, "conditions"), "ref_name"), key));
    const have = normalized(key, field(field(field(actual, "conditions"), "ref_name"), key));
    if (JSON.stringify(want) !== JSON.stringify(have)) problems.push(`the branches it ${key}s are ${JSON.stringify(have)}, not ${JSON.stringify(want)}`);
  }
  const expectedRules = list(field(expected, "rules"));
  const actualRules = list(field(actual, "rules"));
  problems.push(...exactNames("rules", expectedRules.map((r) => String(field(r, "type"))), actualRules.map((r) => String(field(r, "type")))));
  for (const rule of expectedRules) {
    const type = String(field(rule, "type"));
    const live = actualRules.find((r) => field(r, "type") === type);
    if (live === undefined) continue;
    for (const [key, value] of Object.entries(record(field(rule, "parameters")))) {
      if (key === STALE_DISMISSAL) continue;
      const want = normalized(key, value);
      const have = normalized(key, field(field(live, "parameters"), key));
      if (JSON.stringify(want) !== JSON.stringify(have)) problems.push(`${type} \`${key}\` is ${JSON.stringify(have ?? null)}, not ${JSON.stringify(want)}`);
    }
  }
  return problems;
}

/** The ids of the teams a derived ruleset names, read from the organization. */
function teamIds(context: PreflightContext, reader: Reader, plan: RepositoryPlan): Record<string, number> {
  const slugs = [...new Set(plan.ruleset.rules.flatMap((r) => (r.type === "pull_request" ? (r.parameters.required_reviewers ?? []).map((e) => e.reviewer.slug) : [])))];
  const paths = slugs.map((slug) => `/orgs/${organization(context)}/teams/${slug}`);
  const bodies = reader.bodies(paths, { byHand: ghApi(`/orgs/${organization(context)}/teams/<team>`), notFoundIsRefusal: false, absent: "a team the ruleset names does not exist" });
  return Object.fromEntries(slugs.map((slug, i) => [slug, Number(field(bodies[i], "id"))]));
}

function settingsProblems(context: PreflightContext, reader: Reader, repository: RunRepository): string[] {
  const plan = baselineOf(context, repository);
  const repo = `/repos/${organization(context)}/${repository.name}`;
  const live = reader.body(repo, { byHand: ghApi(repo), notFoundIsRefusal: true });
  const { name: _name, description: _description, auto_init: _init, ...creation } = plan.create;
  const problems = differences({ ...creation, ...plan.settings }, live);
  const teams = reader.pages(`${repo}/teams`, { byHand: ghApi(`${repo}/teams`), notFoundIsRefusal: true });
  const expected = plan.teams.map((t) => `${t.team} ${t.permission}`);
  problems.push(...exactNames("team access", expected, teams.map((t) => `${String(field(t, "slug"))} ${String(field(t, "permission"))}`)));
  const retentionPath = `${repo}/actions/permissions/artifact-and-log-retention`;
  const days = field(reader.body(retentionPath, { byHand: ghApi(retentionPath), notFoundIsRefusal: true }), "days");
  if (days !== plan.actionsRetentionDays) problems.push(`Actions retention is ${String(days)} days, not ${plan.actionsRetentionDays}`);
  return problems;
}

function verdictOf(problems: readonly string[], ok: string): Verdict {
  return problems.length > 0 ? { outcome: "fail", detail: problems.join("; ") } : { outcome: "ok", detail: ok };
}

/**
 * The permissions each App's installation has, exactly: an extra one is a `fail`, for least
 * privilege (Adoption guide: Prerequisites, step 6).
 */
export const APP_PERMISSIONS = {
  agent: { actions: "read", contents: "write", issues: "write", members: "read", metadata: "read", pull_requests: "write" },
  provisioning: { administration: "write", contents: "write", environments: "write", members: "read", metadata: "read", repository_creation: "write", workflows: "write" },
} as const satisfies Record<string, Record<string, "read" | "write">>;

function appCheck(app: keyof typeof APP_PERMISSIONS, line: number): Check {
  const slugField = `github.${app}_app`;
  return {
    id: `github.${app}-app`,
    owner: "organization-owner",
    verifies: `Adoption guide: Prerequisites, step 6; setup checklist, line ${line}`,
    needs: () => [ORGANIZATION, slugField],
    evaluate: settle((context, reader) => {
      const slug = String(valueAt(context.environment, slugField));
      const path = `/orgs/${organization(context)}/installations?per_page=100`;
      const body = reader.body(path, { byHand: ghApi(`/orgs/${organization(context)}/installations`), notFoundIsRefusal: true });
      const installation = list(field(body, "installations")).find((i) => field(i, "app_slug") === slug);
      if (installation === undefined) return { outcome: "fail", detail: `the App \`${slug}\` is not installed on the organization` };
      const problems: string[] = [];
      if (field(installation, "repository_selection") !== "all") problems.push(`installed on ${String(field(installation, "repository_selection"))} repositories, not all`);
      const expected: Record<string, string> = APP_PERMISSIONS[app];
      const actual = record(field(installation, "permissions"));
      const extra = Object.keys(actual).filter((k) => !(k in expected)).sort();
      const missing = Object.keys(expected).filter((k) => !(k in actual)).sort();
      const other = Object.keys(expected).filter((k) => k in actual && actual[k] !== expected[k]).sort();
      if (extra.length > 0) problems.push(`extra permissions: ${extra.map((k) => `${k}: ${String(actual[k])}`).join(", ")}`);
      if (missing.length > 0) problems.push(`missing permissions: ${missing.map((k) => `${k}: ${expected[k]}`).join(", ")}`);
      if (other.length > 0) problems.push(`permissions at another level: ${other.map((k) => `${k} is ${String(actual[k])}, not ${expected[k]}`).join(", ")}`);
      return verdictOf(problems, `installed on all repositories with exactly ${Object.keys(expected).length} permissions`);
    }),
  };
}

export const CATALOG: readonly Check[] = [
  {
    id: ORGANIZATION,
    owner: "organization-owner",
    verifies: "Adoption guide: Prerequisites, step 1; setup checklist, line 1",
    needs: () => [ORGANIZATION, "github.new_repository_visibility"],
    evaluate: settle((context, reader) => {
      const org = organization(context);
      const body = reader.body(`/orgs/${org}`, { byHand: ghApi(`/orgs/${org}`), absent: `there is no organization \`${org}\`` });
      const visibility = String(valueAt(context.environment, "github.new_repository_visibility"));
      const plan = field(field(body, "plan"), "name");
      if (visibility === "public") return { outcome: "ok", detail: `\`${org}\` exists; new repositories are public, so any plan enforces their rulesets` };
      if (plan === undefined) return { outcome: "check by hand", detail: `the token cannot see the plan of \`${org}\`: a plan that enforces rulesets and CODEOWNERS on ${visibility} repositories; ${ghApi(`/orgs/${org}`)}` };
      if (plan === "free") return { outcome: "fail", detail: `\`${org}\` is on free, which enforces no ruleset or CODEOWNERS on ${visibility} repositories` };
      return { outcome: "ok", detail: `\`${org}\` is on ${String(plan)}` };
    }),
  },
  {
    id: "github.teams",
    owner: "organization-owner",
    verifies: "Adoption guide: GitHub, step 3; setup checklist, line 2",
    needs: (environment) => [ORGANIZATION, ...roles(environment).map((role) => `roles.${role}.team`)],
    evaluate: settle((context, reader) => {
      const org = organization(context);
      const slugs = new Set(reader.pages(`/orgs/${org}/teams`, { byHand: ghApi(`/orgs/${org}/teams`), notFoundIsRefusal: true }).map((t) => field(t, "slug")));
      const missing = roles(context.environment).filter((role) => !slugs.has(valueAt(context.environment, `roles.${role}.team`)));
      return verdictOf(
        missing.map((role) => `the team \`${String(valueAt(context.environment, `roles.${role}.team`))}\` of ${role} does not exist`),
        `a team for each of the ${roles(context.environment).length} Roles`,
      );
    }),
  },
  {
    id: "github.proxy-reviewers",
    owner: "organization-owner",
    verifies: "Adoption guide: Prerequisites, step 5; setup checklist, line 3",
    needs: (environment) => [ORGANIZATION, ...rolesWithJiraHolders(environment).flatMap((role) => [`roles.${role}.jira_account_ids`, `roles.${role}.proxy_reviewer`, `roles.${role}.team`])],
    appliesTo: hasJiraHolders,
    evaluate: settle((context, reader) => {
      const org = organization(context);
      const problems: string[] = [];
      const fine: string[] = [];
      for (const role of rolesWithJiraHolders(context.environment)) {
        const team = String(valueAt(context.environment, `roles.${role}.team`));
        const login = String(valueAt(context.environment, `roles.${role}.proxy_reviewer`));
        const teamPath = `/orgs/${org}/teams/${team}`;
        reader.body(teamPath, { byHand: ghApi(teamPath), notFoundIsRefusal: true });
        const path = `${teamPath}/memberships/${login}`;
        const membership = reader.body(path, { byHand: ghApi(path), absent: `\`${login}\`, the Proxy reviewer of ${role}, is not a member of \`${team}\`` });
        if (field(membership, "state") === "active") fine.push(`\`${login}\` in \`${team}\``);
        else problems.push(`\`${login}\`, the Proxy reviewer of ${role}, is ${String(field(membership, "state"))} in \`${team}\`, not active`);
      }
      return verdictOf(problems, fine.join(", "));
    }),
  },
  {
    id: "github.actions-policy",
    owner: "organization-owner",
    verifies: "Adoption guide: GitHub, step 1; setup checklist, line 4",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      const org = organization(context);
      const path = `/orgs/${org}/actions/permissions`;
      const selectedPath = `${path}/selected-actions`;
      const [policy] = reader.bodies([path], { byHand: ghApi(path), notFoundIsRefusal: true });
      const problems = differences({ enabled_repositories: "all", allowed_actions: "selected", sha_pinning_required: true }, policy);
      if (field(policy, "allowed_actions") === "selected") {
        const selected = reader.body(selectedPath, { byHand: ghApi(selectedPath), notFoundIsRefusal: true });
        problems.push(...differences({ github_owned_allowed: true }, selected));
      }
      return verdictOf(problems, "Actions on every repository, GitHub-owned actions allowed by selection, full SHAs required");
    }),
  },
  {
    id: "github.actions-retention",
    owner: "organization-owner",
    verifies: "Adoption guide: GitHub, step 1; setup checklist, line 7",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      const path = `/orgs/${organization(context)}/actions/permissions/artifact-and-log-retention`;
      const days = Number(field(reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true }), "days"));
      const baseline = Math.max(...Object.values(record(valueAt(context.product, "baseline"))).map((kind) => Number(field(kind, "actions_retention_days"))));
      return days >= baseline
        ? { outcome: "ok", detail: `${days} days, at least the baseline's ${baseline}` }
        : { outcome: "fail", detail: `${days} days, shorter than the baseline's ${baseline}, which a Run repository cannot exceed` };
    }),
  },
  {
    id: "github.organization-secrets",
    owner: "organization-owner",
    verifies: "Adoption guide: GitHub, step 6; setup checklist, line 9",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      return noSecrets(reader, `/orgs/${organization(context)}/actions/secrets`, "organization");
    }),
  },
  {
    id: "github.workflow-token",
    owner: "organization-owner",
    verifies: "Adoption guide: GitHub, step 1; setup checklist, line 5",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      const path = `/orgs/${organization(context)}/actions/permissions/workflow`;
      const body = reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true });
      const expected = { default_workflow_permissions: "read", can_approve_pull_request_reviews: false };
      return verdictOf(differences(expected, body), "read-only, and unable to approve pull requests");
    }),
  },
  {
    id: "github.fork-approval",
    owner: "organization-owner",
    verifies: "setup checklist, line 6",
    needs: () => [ORGANIZATION],
    appliesTo: isPublic,
    evaluate: settle((context, reader) => {
      const path = `/orgs/${organization(context)}/actions/permissions/fork-pr-contributor-approval`;
      const body = reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true });
      return verdictOf(differences({ approval_policy: "all_external_contributors" }, body), "workflows of every external contributor need approval");
    }),
  },
  {
    id: "github.interaction-limit",
    owner: "organization-owner",
    verifies: "setup checklist, line 8",
    needs: () => [ORGANIZATION],
    appliesTo: isPublic,
    evaluate: settle((context, reader) => {
      const org = organization(context);
      const path = `/orgs/${org}/interaction-limits`;
      const body = reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true });
      const renewal = `\`gh api -X PUT orgs/${org}/interaction-limits -f limit=collaborators_only -f expiry=six_months\``;
      const limit = field(body, "limit");
      if (limit !== "collaborators_only") return { outcome: "fail", detail: `the limit is ${JSON.stringify(limit ?? null)}, not "collaborators_only"; set it: ${renewal}` };
      return expiry("the interaction limit", String(field(body, "expires_at")), context.now, renewal);
    }),
  },
  appCheck("agent", 10),
  appCheck("provisioning", 11),
  {
    id: "home.environment-variable",
    owner: "operator",
    verifies: "Adoption guide: GitHub, step 4; setup checklist, line 12",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      visibleRepository(reader, context.home);
      const path = `/repos/${context.home}/actions/variables/AIDLC_ENVIRONMENT`;
      const body = reader.body(path, { byHand: ghApi(path), absent: `${context.home} has no variable AIDLC_ENVIRONMENT` });
      return verdictOf(differences({ value: context.environmentName }, body), `\`${context.environmentName}\``);
    }),
  },
  homeEnvironmentCheck("agent", 13, (environment) => agentSecrets(environment), { needs: (environment) => [ORGANIZATION, ...runtimeFields(environment)] }),
  homeEnvironmentCheck("provisioning", 13, (environment) => [...agentSecrets(environment), "PROVISIONING_CLIENT_ID", "PROVISIONING_PRIVATE_KEY"], {
    needs: (environment) => [ORGANIZATION, ...runtimeFields(environment)],
  }),
  homeEnvironmentCheck("jira", 13, () => JIRA_SECRETS, { needs: () => [ORGANIZATION, "jira.site"] }),
  homeEnvironmentCheck("gate", 13, () => [...JIRA_SECRETS, PROXY_REVIEWER_TOKEN], {
    needs: () => [ORGANIZATION, "jira.site"],
    appliesTo: hasJiraHolders,
  }),
  {
    id: "home.repository-secrets",
    owner: "operator",
    verifies: "Adoption guide: GitHub, step 6; setup checklist, line 9",
    needs: () => [ORGANIZATION],
    evaluate: settle((context, reader) => {
      return noSecrets(reader, `/repos/${context.home}/actions/secrets`, "repository");
    }),
  },
  {
    id: "home.reusable-workflows-access",
    owner: "operator",
    verifies: "Adoption guide: GitHub, step 5",
    needs: () => [ORGANIZATION, "github.new_repository_visibility"],
    evaluate: settle((context, reader) => {
      const visibility = field(visibleRepository(reader, context.home), "visibility");
      if (visibility === "public") return { outcome: "ok", detail: "the home repository is public: its reusable workflows are reachable from every repository" };
      if (isPublic(context.environment)) {
        return { outcome: "fail", detail: `the home repository is ${String(visibility)} and new Run repositories are public: a public repository cannot call a ${String(visibility)} repository's workflows` };
      }
      const path = `/repos/${context.home}/actions/permissions/access`;
      const level = field(reader.body(path, { byHand: ghApi(path), notFoundIsRefusal: true }), "access_level");
      return level === "organization" || level === "enterprise"
        ? { outcome: "ok", detail: `accessible from repositories of the ${String(level)}` }
        : { outcome: "fail", detail: `the access level is ${JSON.stringify(level ?? null)}: the Run repositories' stubs cannot call the home repository's workflows; set "Accessible from repositories in the organization"` };
    }),
  },
  {
    id: "reference.pinned-tag",
    owner: "operator",
    verifies: "Adoption guide: GitHub, step 8",
    needs: () => [ORGANIZATION, "github.reference_repository", "github.reference_tag"],
    evaluate: settle((context, reader) => {
      const repository = `${organization(context)}/${String(valueAt(context.environment, "github.reference_repository"))}`;
      const tag = String(valueAt(context.environment, "github.reference_tag"));
      const repo = `/repos/${repository}`;
      visibleRepository(reader, repository);
      const [, rulesets] = reader.bodies([`${repo}/git/ref/tags/${tag}`, `${repo}/rulesets?per_page=100`], {
        byHand: ghApi(`${repo}/git/ref/tags/${tag}`),
        absent: `${repository} has no tag ${tag}, which the environment file pins`,
      });
      const tagRulesets = list(rulesets).filter((r) => field(r, "target") === "tag" && field(r, "enforcement") === "active");
      const bodies = reader.bodies(tagRulesets.map((r) => `${repo}/rulesets/${String(field(r, "id"))}`), { byHand: ghApi(`${repo}/rulesets`), notFoundIsRefusal: true });
      const immutable = bodies.some((r) => {
        const include = list(field(field(field(r, "conditions"), "ref_name"), "include"));
        const types = list(field(r, "rules")).map((rule) => field(rule, "type"));
        return (include.includes("~ALL") || include.includes(`refs/tags/${tag}`)) && types.includes("update") && types.includes("deletion");
      });
      return immutable
        ? { outcome: "ok", detail: `${tag} exists, and an active ruleset forbids moving or deleting it` }
        : { outcome: "fail", detail: `no active tag ruleset of ${repository} forbids moving and deleting ${tag}: a pinned tag is never moved` };
    }),
  },
  runRepositoriesCheck(
    "gate.ruleset-stale-dismissal",
    "Adoption guide: GitHub, step 10",
    (context, reader, repository) => {
      const ruleset = mainRuleset(context, reader, repository.name);
      if (ruleset === null) return ["no `main` ruleset, so no stale approval is dismissed on a push"];
      const expected = valueAt(context.product, `baseline.${repository.kind}.ruleset.${STALE_DISMISSAL}`);
      const actual = field(field(pullRequestRule(ruleset), "parameters"), STALE_DISMISSAL);
      return actual === expected ? [] : [`\`${STALE_DISMISSAL}\` is ${JSON.stringify(actual ?? null)}, not ${JSON.stringify(expected)}: it carries the Gate's integrity, an approval must not cover a commit its reviewer has not seen`];
    },
    `dismiss stale approvals on a push`,
  ),
  runRepositoriesCheck(
    "runs.ruleset",
    "Adoption guide: GitHub, step 10",
    (context, reader, repository) => {
      const ruleset = mainRuleset(context, reader, repository.name);
      if (ruleset === null) return ["no `main` ruleset"];
      const plan = baselineOf(context, repository);
      return rulesetProblems(withTeamIds(plan.ruleset, teamIds(context, reader, plan)), ruleset);
    },
    "have the derived `main` ruleset",
  ),
  runRepositoriesCheck(
    "runs.agent-environment",
    "Adoption guide: GitHub, step 7",
    (context, reader, repository) => {
      const plan = baselineOf(context, repository);
      return environmentProblems(reader, `${organization(context)}/${repository.name}`, plan.agentEnvironment.name, plan.agentEnvironment.secrets, plan.agentEnvironment.deploymentBranches, true);
    },
    "have the baseline's `agent` environment",
  ),
  runRepositoriesCheck("runs.settings", "Adoption guide: GitHub, step 10", settingsProblems, "have the baseline's settings, team access and retention"),
  {
    id: "gate.proxy-reviewer-token",
    owner: "security",
    verifies: "Adoption guide: Prerequisites, Tokens; setup checklist, line 13",
    needs: (environment) => [ORGANIZATION, ...rolesWithJiraHolders(environment).map((role) => `roles.${role}.proxy_reviewer`)],
    appliesTo: hasJiraHolders,
    secret: PROXY_REVIEWER_TOKEN,
    evaluate: settle((context, reader) => {
      const [answer] = reader.answers([asSecret(PROXY_REVIEWER_TOKEN, "/user")]);
      const renewal = `a new fine-grained token of the Proxy reviewer, then \`gh secret set ${PROXY_REVIEWER_TOKEN} --env gate --repo ${context.home}\``;
      if (answer!.status !== 200) return { outcome: "fail", detail: `GitHub answers ${answer!.status} to ${PROXY_REVIEWER_TOKEN}: it is expired or revoked; renew it: ${renewal}` };
      const login = field(answer!.body, "login");
      const reviewers = rolesWithJiraHolders(context.environment).map((role) => valueAt(context.environment, `roles.${role}.proxy_reviewer`));
      if (!reviewers.includes(login)) return { outcome: "fail", detail: `${PROXY_REVIEWER_TOKEN} belongs to \`${String(login)}\`, who is no Proxy reviewer; renew it: ${renewal}` };
      if (!answer!.expiration) return { outcome: "ok", detail: `\`${String(login)}\`'s token, with no expiry` };
      return expiry(`\`${String(login)}\`'s token`, expirationTime(answer!.expiration), context.now, renewal);
    }),
  },
];

// ---------------------------------------------------------------------------------------------

/** The value at a dotted path of the environment file; undefined when a key is absent. */
export function valueAt(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((v, key) => field(v, key), value);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined;
}
