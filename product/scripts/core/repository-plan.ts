// What start-run and provisioning share when they create a Run repository (ADR-0008): from the
// kind of repository, its name and its first commits, every action that makes it a repository
// of the Run:
//
// - the repository, with merge commits only and the collaborator-only settings of the baseline;
// - the commits, pushed to `main` before the ruleset exists;
// - write access for every Role team that owns a path of the kind;
// - the `main` ruleset derived from the Approval matrix and the baseline;
// - the `agent` environment with its branch policy and the names of its secrets, which follow
//   the environment's Runtime;
// - Actions retention.
//
// The CODEOWNERS of the kind is derived here too, for the caller to put in its first commit.

import { deriveCodeowners, deriveRuleset, ownershipInputs, OPERATOR, type RepositoryKind, type Ruleset } from "./ownership.ts";

/** A file of a commit or of a folder the product reads. An executable file keeps its mode when pushed. */
export type SnapshotFile = { path: string; text: string; executable?: boolean };

/** The body of `POST /orgs/{org}/repos`. */
export type RepositoryCreation = {
  name: string;
  description: string;
  visibility: string;
  auto_init: false;
  has_issues: true;
  has_wiki: boolean;
  has_projects: boolean;
  has_discussions: boolean;
  allow_merge_commit: boolean;
  allow_squash_merge: boolean;
  allow_rebase_merge: boolean;
};

export type Commit = { message: string; files: SnapshotFile[] };

export type RepositoryPlan = {
  organization: string;
  name: string;
  create: RepositoryCreation;
  /** The body of `PATCH /repos/{owner}/{repo}` for what creation does not take. */
  settings: { pull_request_creation_policy: string };
  /** Pushed in order to `main` before the ruleset exists. */
  commits: Commit[];
  /** `PUT /orgs/{org}/teams/{team}/repos/{owner}/{repo}`, permission as the API names it. */
  teams: Array<{ team: string; permission: "pull" | "push" }>;
  /** Teams still named by slug: the executor resolves their ids (withTeamIds). */
  ruleset: Ruleset;
  agentEnvironment: { name: "agent"; deploymentBranches: string[]; secrets: string[] };
  actionsRetentionDays: number;
};

/** The agent App's credentials, which the `agent` environment of every Run repository holds. */
const AGENT_APP_SECRETS = ["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY"] as const;

/** The model token each Runtime's Agent job reads, by `runtime`, then by `engine` for `gh-aw` (ADR-0013). */
const MODEL_TOKENS: Readonly<Record<string, string | Readonly<Record<string, string>>>> = {
  "claude-code": "CLAUDE_CODE_OAUTH_TOKEN",
  "gh-aw": { claude: "ANTHROPIC_API_KEY", copilot: "COPILOT_GITHUB_TOKEN" },
};

/**
 * What the `agent` environment of every Run repository holds, written from `provisioning`: the
 * agent App's credentials and the model token of the environment's Runtime, so that switching
 * `runtime` or `engine` in the environment file is the whole switch for new repositories.
 */
export function agentSecrets(environment: unknown): string[] {
  const runtime = field(environment, "runtime");
  const byRuntime = typeof runtime === "string" ? MODEL_TOKENS[runtime] : undefined;
  if (byRuntime === undefined) throw new Error(`the environment's runtime ${String(runtime)} names no model token`);
  if (typeof byRuntime === "string") return [...AGENT_APP_SECRETS, byRuntime];
  const engine = field(environment, "engine");
  const token = typeof engine === "string" ? byRuntime[engine] : undefined;
  if (token === undefined) throw new Error(`the environment's engine ${String(engine)} names no model token for ${String(runtime)}`);
  return [...AGENT_APP_SECRETS, token];
}
export const CODEOWNERS = ".github/CODEOWNERS";

const PLACEHOLDER = /__[A-Z][A-Z_]*__/g;
const TEAM_PERMISSION: Record<string, "pull" | "push"> = { read: "pull", write: "push" };

/**
 * A skeleton with its placeholders filled. A placeholder is `__NAME__`; one left unfilled is an
 * error of the product, never something to commit.
 */
export function renderSkeleton(skeleton: readonly SnapshotFile[], values: Readonly<Record<string, string>>): SnapshotFile[] {
  return skeleton.map((file) => {
    const text = file.text.replace(PLACEHOLDER, (placeholder) => {
      const value = values[placeholder.slice(2, -2)];
      if (value === undefined) throw new Error(`${file.path}: the placeholder ${placeholder} has no value`);
      return value;
    });
    return { ...file, text };
  });
}

/** The `.github/CODEOWNERS` of a repository of the kind, derived from the Approval matrix. */
export function codeownersFile(product: unknown, environment: unknown, kind: RepositoryKind): SnapshotFile {
  const inputs = ownershipInputs(product, environment, kind);
  return { path: CODEOWNERS, text: deriveCodeowners(inputs.ownership, inputs.environment) };
}

export function planRepository(args: {
  product: unknown;
  environment: unknown;
  kind: RepositoryKind;
  name: string;
  description: string;
  commits: Commit[];
}): RepositoryPlan {
  const { product, environment, kind } = args;
  const inputs = ownershipInputs(product, environment, kind);
  const baseline = field(field(product, "baseline"), kind);
  const collaboratorsOnly = field(baseline, "collaborators_only");
  const github = field(environment, "github");
  const methods = inputs.baseline.allowed_merge_methods;

  const roles = new Set(inputs.ownership.rules.flatMap((rule) => rule.owners));
  roles.add(inputs.ownership.default_owner);
  roles.delete(OPERATOR);
  const permission = TEAM_PERMISSION[String(field(baseline, "role_team_access"))];
  if (!permission) throw new Error(`baseline.${kind}.role_team_access is not read or write`);

  return {
    organization: String(field(github, "organization")),
    name: args.name,
    create: {
      name: args.name,
      description: args.description,
      visibility: String(field(github, "new_repository_visibility")),
      auto_init: false,
      has_issues: true,
      has_wiki: field(collaboratorsOnly, "has_wiki") === true,
      has_projects: field(collaboratorsOnly, "has_projects") === true,
      has_discussions: field(collaboratorsOnly, "has_discussions") === true,
      allow_merge_commit: methods.includes("merge"),
      allow_squash_merge: methods.includes("squash"),
      allow_rebase_merge: methods.includes("rebase"),
    },
    settings: { pull_request_creation_policy: String(field(collaboratorsOnly, "pull_request_creation_policy")) },
    commits: args.commits,
    teams: [...roles].map((role) => ({ team: teamOf(inputs.environment.teams, role), permission })),
    ruleset: deriveRuleset(inputs.ownership, inputs.baseline, inputs.environment),
    agentEnvironment: {
      name: "agent",
      deploymentBranches: stringList(field(field(baseline, "agent_environment"), "deployment_branches")),
      secrets: agentSecrets(environment),
    },
    actionsRetentionDays: Number(field(baseline, "actions_retention_days")),
  };
}

function teamOf(teams: Readonly<Record<string, string | null>>, role: string): string {
  const team = teams[role];
  if (typeof team !== "string") throw new Error(`the Role ${role} has no team in this environment`);
  return team;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) throw new Error("expected a list of strings");
  return value;
}

function field(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value) || !(key in value)) {
    throw new Error(`the configuration has no \`${key}\` where expected`);
  }
  return (value as Record<string, unknown>)[key];
}
