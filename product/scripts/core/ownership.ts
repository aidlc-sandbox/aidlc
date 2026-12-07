// What a new repository's ownership is, derived from the Approval matrix of its kind and the
// environment's Role-to-team mapping (ADR-0010): its CODEOWNERS and its `main` ruleset.
// Start-run and provisioning call these when they create a repository; nothing derived is
// committed to a Run repository by hand. Owners in the matrix are Roles or `operator`, never
// team handles: the environment turns a Role into `@<organization>/<team>` and `operator`
// into the operator's login.

import { matchesGlob } from "./path-check.ts";

export const REPOSITORY_KINDS = ["delivery", "service", "app"] as const;
export type RepositoryKind = (typeof REPOSITORY_KINDS)[number];

/** `approval_matrix.<kind>` of product.yaml. */
export type Ownership = {
  default_owner: string;
  rules: ReadonlyArray<{
    artifact: string;
    paths: readonly string[];
    owners: readonly string[];
    required_reviewers?: boolean;
  }>;
};

/** `baseline.<kind>.ruleset` of product.yaml. */
export type BaselineRuleset = {
  require_code_owner_review: boolean;
  required_checks: readonly string[];
  dismiss_stale_reviews_on_push: boolean;
  allowed_merge_methods: readonly string[];
  bypass_actors: readonly unknown[];
};

/** What the environment file says about who a Role or `operator` is. */
export type OwnershipEnvironment = {
  organization: string;
  operator: string;
  /** Role name to team slug. */
  teams: Readonly<Record<string, string | null>>;
};

export const OPERATOR = "operator";

/** A `required_reviewers` entry naming its team by slug; withTeamIds() turns it into the API's id. */
export type RequiredReviewer = {
  file_patterns: string[];
  minimum_approvals: number;
  reviewer: { type: "Team"; slug: string };
};

export type Rule =
  | { type: "deletion" }
  | { type: "non_fast_forward" }
  | {
      type: "pull_request";
      parameters: {
        required_approving_review_count: number;
        dismiss_stale_reviews_on_push: boolean;
        require_code_owner_review: boolean;
        require_last_push_approval: boolean;
        required_review_thread_resolution: boolean;
        allowed_merge_methods: string[];
        required_reviewers?: RequiredReviewer[];
      };
    }
  | {
      type: "required_status_checks";
      parameters: {
        strict_required_status_checks_policy: boolean;
        do_not_enforce_on_create: boolean;
        required_status_checks: Array<{ context: string }>;
      };
    };

/** The body of `POST /repos/{owner}/{repo}/rulesets`, with teams still named by slug. */
export type Ruleset = {
  name: string;
  target: "branch";
  enforcement: "active";
  bypass_actors: unknown[];
  conditions: { ref_name: { include: string[]; exclude: string[] } };
  rules: Rule[];
};

/**
 * The owners of a change: for each path the owners of the last rule of the matrix that matches
 * it, as in CODEOWNERS, or the default owner; each owner once, in the order of the matrix.
 * The head line of a pull request names them.
 */
export function ownersOfPaths(paths: readonly string[], ownership: Ownership): string[] {
  const owners = new Set<string>();
  for (const path of paths) {
    const rule = ownership.rules.findLast((r) => r.paths.some((glob) => matchesGlob(path, glob)));
    for (const owner of rule ? rule.owners : [ownership.default_owner]) owners.add(owner);
  }
  const order = [...ownership.rules.flatMap((r) => r.owners), ownership.default_owner];
  return [...owners].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/** The repository's `.github/CODEOWNERS`. The default owner comes first: in CODEOWNERS the last match wins. */
export function deriveCodeowners(ownership: Ownership, environment: OwnershipEnvironment): string {
  const lines = [
    "# Derived from the Approval matrix of product.yaml and the environment's Role-to-team mapping.",
    "# Never edited by hand: the last matching line wins.",
    "",
    "# Everything else",
    `* ${handle(ownership.default_owner, environment)}`,
  ];
  for (const rule of ownership.rules) {
    const owners = rule.owners.map((owner) => handle(owner, environment)).join(" ");
    lines.push("", `# ${rule.artifact}`, ...rule.paths.map((path) => `${codeownersPattern(path)} ${owners}`));
  }
  return `${lines.join("\n")}\n`;
}

/**
 * The `main` ruleset: the baseline's pull request settings with code-owner review, and one
 * `required_reviewers` entry per owner Role of the rows that ask for it, so that every one of
 * them must approve. The status-check rule appears only when the kind has required checks.
 */
export function deriveRuleset(ownership: Ownership, baseline: BaselineRuleset, environment: OwnershipEnvironment): Ruleset {
  // GitHub refuses two entries for the same team, so each Role gets one entry with the paths
  // of every row that asks for it, in the order of the matrix.
  const byTeam = new Map<string, RequiredReviewer>();
  for (const rule of ownership.rules) {
    if (rule.required_reviewers !== true) continue;
    for (const owner of rule.owners) {
      if (owner === OPERATOR) {
        throw new Error(`${rule.artifact}: \`operator\` is a login, and a required_reviewers rule names only teams`);
      }
      const slug = teamOf(owner, environment);
      const entry = byTeam.get(slug) ?? { file_patterns: [], minimum_approvals: 1, reviewer: { type: "Team", slug } };
      for (const path of rule.paths) if (!entry.file_patterns.includes(path)) entry.file_patterns.push(path);
      byTeam.set(slug, entry);
    }
  }
  const requiredReviewers = [...byTeam.values()];
  const rules: Rule[] = [
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        required_approving_review_count: 1,
        dismiss_stale_reviews_on_push: baseline.dismiss_stale_reviews_on_push,
        require_code_owner_review: baseline.require_code_owner_review,
        require_last_push_approval: false,
        required_review_thread_resolution: false,
        allowed_merge_methods: [...baseline.allowed_merge_methods],
        ...(requiredReviewers.length > 0 ? { required_reviewers: requiredReviewers } : {}),
      },
    },
  ];
  if (baseline.required_checks.length > 0) {
    rules.push({
      type: "required_status_checks",
      parameters: {
        strict_required_status_checks_policy: false,
        do_not_enforce_on_create: true,
        required_status_checks: baseline.required_checks.map((context) => ({ context })),
      },
    });
  }
  return {
    name: "main",
    target: "branch",
    enforcement: "active",
    bypass_actors: [...baseline.bypass_actors],
    conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } },
    rules,
  };
}

/**
 * The API body: each `required_reviewers` team slug replaced by the team's id, which the executor
 * reads from GitHub (`GET /orgs/{org}/teams/{slug}`). Throws when an id is missing.
 */
export function withTeamIds(ruleset: Ruleset, teamIds: Readonly<Record<string, number>>): unknown {
  return {
    ...ruleset,
    rules: ruleset.rules.map((rule) => {
      if (rule.type !== "pull_request" || !rule.parameters.required_reviewers) return rule;
      return {
        ...rule,
        parameters: {
          ...rule.parameters,
          required_reviewers: rule.parameters.required_reviewers.map((entry) => {
            const id = teamIds[entry.reviewer.slug];
            if (id === undefined) throw new Error(`no id for the team ${entry.reviewer.slug}`);
            return { ...entry, reviewer: { id, type: "Team" } };
          }),
        },
      };
    }),
  };
}

/**
 * A product.yaml glob as a CODEOWNERS pattern: anchored at the root, `dir/**` as `dir/`, `**`
 * alone as `*`, a leading `**` kept. CODEOWNERS has no `!`, `[ ]` or escaped spaces, so a glob
 * with them is refused rather than silently changed.
 */
export function codeownersPattern(glob: string): string {
  if (/[![\]\\\s#]/.test(glob)) throw new Error(`the glob "${glob}" has no CODEOWNERS equivalent`);
  if (glob === "**") return "*";
  const directory = glob.endsWith("/**") ? glob.slice(0, -"**".length) : glob;
  return directory.startsWith("**/") ? directory : `/${directory}`;
}

/**
 * The inputs of a kind, read from the parsed product.yaml and environment file. Both are
 * validated against their schemas first (the static checks, and the executor), so only the
 * shape this module needs is looked at here.
 */
export function ownershipInputs(
  product: unknown,
  environment: unknown,
  kind: RepositoryKind,
): { ownership: Ownership; baseline: BaselineRuleset; environment: OwnershipEnvironment } {
  const matrix = field(field(product, "approval_matrix"), kind) as Ownership;
  const baseline = field(field(field(product, "baseline"), kind), "ruleset") as BaselineRuleset;
  const github = field(environment, "github");
  const roles = field(environment, "roles");
  const teams: Record<string, string | null> = {};
  for (const [role, value] of Object.entries(roles as Record<string, unknown>)) {
    teams[role] = field(value, "team") as string | null;
  }
  return {
    ownership: matrix,
    baseline,
    environment: {
      organization: field(github, "organization") as string,
      operator: field(github, "operator") as string,
      teams,
    },
  };
}

function field(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value) || !(key in value)) {
    throw new Error(`the configuration has no \`${key}\` where expected`);
  }
  return (value as Record<string, unknown>)[key];
}

function handle(owner: string, environment: OwnershipEnvironment): string {
  if (owner === OPERATOR) return `@${environment.operator}`;
  return `@${environment.organization}/${teamOf(owner, environment)}`;
}

function teamOf(role: string, environment: OwnershipEnvironment): string {
  const team = environment.teams[role];
  if (team === undefined) throw new Error(`the Role ${role} is not in the environment's Role-to-team mapping`);
  if (team === null) throw new Error(`the Role ${role} has no team in this environment yet`);
  return team;
}
