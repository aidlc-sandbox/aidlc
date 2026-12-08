// Start-run (ADR-0008): one dispatch in the home repository turns an approved functional
// specification into a Delivery repository. This core decides, from a snapshot of what the
// dispatch named and what the home and Reference repositories hold, either why the Run is
// refused or every action that creates the repository:
//
// - the repository, public in the sandbox, with merge commits only and the collaborator-only
//   settings of the baseline;
// - a first commit with the delivery skeleton (stubs, no agent files) and the CODEOWNERS
//   derived from the Approval matrix;
// - a second commit with the specification and its Specification index, together;
// - write access for every Role team that owns a path of the delivery kind;
// - the `main` ruleset derived from the matrix and the baseline;
// - the `agent` environment with its branch policy and the names of its secrets;
// - Actions retention.
//
// Nothing is refused halfway: every refusal is found before anything is created.

import { isAgentConfiguration } from "./agent-configuration.ts";
import { codeownersFile, planRepository, renderSkeleton, type Commit, type RepositoryPlan, type SnapshotFile } from "./repository-plan.ts";
import { indexSpecification, renderIndex } from "./specification-index.ts";

export { AGENT_SECRETS, renderSkeleton, type Commit, type RepositoryCreation, type SnapshotFile } from "./repository-plan.ts";

/** The inputs of the start-run dispatch. */
export type StartRunRequest = {
  /** The Bounded context, kebab-case: the name of its Delivery repository. */
  context: string;
  /** The Bounded context code that qualifies every identifier, such as DEP. */
  code: string;
  /** The specification's path in the Reference repository. */
  specification: string;
};

export type StartRunSnapshot = {
  request: StartRunRequest;
  actor: string;
  triggeringActor: string;
  /** `github.ref` of the dispatch. */
  ref: string;
  /** `owner/name` of the home repository, which the stubs call. */
  homeRepository: string;
  /** product.yaml and the selected environment file, parsed and validated against their schemas. */
  product: unknown;
  environment: unknown;
  /** The Reference repository's `standards/index.yaml`, parsed. */
  standardsIndex: unknown;
  /** The specification's text at the pinned tag; null when the path holds no file. */
  specificationText: string | null;
  /** The delivery skeleton, paths relative to the skeleton's folder. */
  skeleton: readonly SnapshotFile[];
  /** Whether a repository of that name already exists in the organization. */
  repositoryExists: boolean;
};

/** A Delivery repository: the skeleton, then the specification with its index. */
export type StartRunPlan = RepositoryPlan & { commits: [Commit, Commit] };

export type StartRunResult = { plan: StartRunPlan } | { refusals: string[] };

/** Where the specification and its index live in a Delivery repository. */
export const SPECIFICATION = "docs/specification.md";
export const SPECIFICATION_INDEX = "docs/specification.index.md";
/** Where the Standards index lives in the Reference repository. */
export const STANDARDS_INDEX = "standards/index.yaml";

const REPOSITORY_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const CODE = /^[A-Z][A-Z0-9]*$/;

/** Whether a Bounded context can name a repository: kebab-case, lower-case letters and digits. */
export function isRepositoryName(context: string): boolean {
  return REPOSITORY_NAME.test(context);
}

/** Refusals of a specification path, before anything reads it. Empty when it is a plain relative path to a Markdown file. */
export function specificationPathProblems(path: string): string[] {
  const parts = path.split("/");
  if (path === "" || path.startsWith("/") || path.includes("\\") || parts.some((p) => p === "" || p === "." || p === "..")) {
    return [`the specification path "${path}" must be a relative path inside the Reference repository, with no "." or ".." part`];
  }
  if (!path.endsWith(".md")) return [`the specification path "${path}" must name a Markdown file`];
  return [];
}

/** The rule prefixes of the Standards, read from the Reference repository's Standards index. */
export function standardsPrefixes(standardsIndex: unknown): string[] {
  const entries = isRecord(standardsIndex) ? standardsIndex["entries"] : undefined;
  if (!Array.isArray(entries)) throw new Error(`${STANDARDS_INDEX} has no \`entries\` list`);
  return entries.map((entry, i) => {
    const prefix = isRecord(entry) ? entry["prefix"] : undefined;
    if (typeof prefix !== "string") throw new Error(`${STANDARDS_INDEX}: entry ${i + 1} has no \`prefix\``);
    return prefix;
  });
}

export function planStartRun(snapshot: StartRunSnapshot): StartRunResult {
  const { request } = snapshot;
  const refusals: string[] = [];
  const github = field(snapshot.environment, "github");
  const organization = field(github, "organization");
  const operator = field(github, "operator");
  const visibility = field(github, "new_repository_visibility");
  const reference = `${String(organization)}/${String(field(github, "reference_repository"))}@${String(field(github, "reference_tag"))}`;

  const settings = {
    organization,
    operator,
    new_repository_visibility: visibility,
    reference_repository: field(github, "reference_repository"),
    reference_tag: field(github, "reference_tag"),
  };
  for (const [key, value] of Object.entries(settings)) {
    if (value === null) refusals.push(`the environment file has no value for github.${key} yet`);
  }
  if (operator !== null && (snapshot.actor !== operator || snapshot.triggeringActor !== operator)) {
    refusals.push(
      `only the operator ${String(operator)} starts a Run; this dispatch came from ${snapshot.actor}` +
        (snapshot.triggeringActor === snapshot.actor ? "" : ` (triggered by ${snapshot.triggeringActor})`),
    );
  }
  if (snapshot.ref !== "refs/heads/main") refusals.push(`start-run runs from main only, not from ${snapshot.ref}`);

  if (!isRepositoryName(request.context)) {
    refusals.push(`the Bounded context "${request.context}" must be kebab-case (lower-case letters and digits, single hyphens): it names the Delivery repository`);
  } else if (snapshot.repositoryExists) {
    refusals.push(`${String(organization)}/${request.context} already exists: start-run only creates a repository, it never overwrites one`);
  }

  let codeAccepted = false;
  if (!CODE.test(request.code)) {
    refusals.push(`the Bounded context code "${request.code}" must be upper-case letters and digits, starting with a letter`);
  } else if (standardsPrefixes(snapshot.standardsIndex).includes(request.code)) {
    refusals.push(
      `the Bounded context code "${request.code}" equals the prefix of a Standards file in ${STANDARDS_INDEX}: ` +
        `${request.code}-… would name both a rule of the Standards and an identifier of this Run`,
    );
  } else {
    codeAccepted = true;
  }

  const pathProblems = specificationPathProblems(request.specification);
  refusals.push(...pathProblems);
  let indexText: string | null = null;
  let version: string | null = null;
  if (pathProblems.length === 0) {
    if (snapshot.specificationText === null) {
      refusals.push(`${request.specification} is not in the Reference repository at ${reference}`);
    } else if (codeAccepted) {
      // Indexed only under an accepted code: under a refused one every rule would also be refused.
      const result = indexSpecification(snapshot.specificationText, request.code);
      if ("problems" in result) {
        refusals.push(
          ...result.problems.map(
            (p) => `${request.specification}${p.line === null ? "" : `:${p.line}`} does not follow the format contract: ${p.message}`,
          ),
        );
      } else {
        indexText = renderIndex(result.index);
        version = result.index.version;
      }
    }
  }

  const agentFiles = snapshot.skeleton.filter((f) => isAgentConfiguration(f.path)).map((f) => f.path);
  if (agentFiles.length > 0) {
    refusals.push(`the delivery skeleton holds agent configuration, which no Run repository may carry: ${agentFiles.join(", ")}`);
  }

  if (refusals.length > 0 || indexText === null) return { refusals };

  const name = request.context;
  const full = `${String(organization)}/${name}`;
  const skeleton = renderSkeleton(snapshot.skeleton, {
    HOME_REPOSITORY: snapshot.homeRepository,
    REPOSITORY: full,
    CONTEXT: name,
    CODE: request.code,
    SPECIFICATION_SOURCE: `${request.specification} at ${reference}`,
  });
  const codeowners = codeownersFile(snapshot.product, snapshot.environment, "delivery");
  if (skeleton.some((f) => f.path === codeowners.path)) throw new Error(`the delivery skeleton must not hold ${codeowners.path}: it is derived`);

  const commits: [Commit, Commit] = [
    {
      message: `Start the Run of ${name} (${request.code}): the delivery skeleton\n\nStubs that call ${snapshot.homeRepository} at main, and the CODEOWNERS derived from the Approval matrix.`,
      files: [...skeleton, codeowners].sort((a, b) => a.path.localeCompare(b.path)),
    },
    {
      message: `Add the specification of ${name}, version ${version ?? "?"}, and its index\n\nFrom ${request.specification} at ${reference}, frozen for the Run.`,
      files: [
        { path: SPECIFICATION, text: snapshot.specificationText ?? "" },
        { path: SPECIFICATION_INDEX, text: indexText },
      ],
    },
  ];
  const plan = planRepository({
    product: snapshot.product,
    environment: snapshot.environment,
    kind: "delivery",
    name,
    description: `Delivery repository of the Bounded context ${name} (${request.code}), created by start-run of ${snapshot.homeRepository}.`,
    commits,
  });
  return { plan: { ...plan, commits } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(value: unknown, key: string): unknown {
  if (!isRecord(value) || !(key in value)) throw new Error(`the configuration has no \`${key}\` where expected`);
  return value[key];
}
