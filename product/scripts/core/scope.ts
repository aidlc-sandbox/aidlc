// The Run scope (ADR-0011; spec, user stories 7–9 and "Orchestration"): the operator chooses the
// epics a Run takes beyond Architecture with a `scope` dispatch in the home repository. It opens
// a pull request on `aidlc/scope/<code>` in the Delivery repository that changes only
// `docs/run.yaml`, which the operator owns, approves and merges like any other. It is no Work
// item and runs no Agent. This core decides, from what the dispatch named and a snapshot of the
// Delivery repository's `main`, either why nothing is opened or the pull request to open.
//
// - Step 1 (`scopeDispatch`) reads nothing but the dispatch: the operator only, from `main`, a
//   Bounded context that can name a repository, and `all` or a list of epic identifiers.
// - Step 2 (`planScope`) reads the Delivery repository: its stub must call the home repository's
//   workflow, the Plan must be on `main`, and every identifier named must be an epic on `main`.
// - A pull request of the Run scope that is still open is merged or closed before another one is
//   opened. A branch left by an earlier one is moved to the new commit.
// - A scope equal to the one on `main` opens nothing.
// - Removing an epic closes nothing already open ("next work" only keeps new work from starting).

import { isDeliveryStub } from "./provisioning.ts";
import { deliveryMain, type DeliveryMain, type MainFiles } from "./run-snapshot.ts";
import { isRepositoryName } from "./start-run.ts";

/** Where the Run scope lives in a Delivery repository. */
export const SCOPE_FILE = "docs/run.yaml";
/** The prefix of the branch of a pull request of the Run scope: `aidlc/scope/<code>`. */
export const SCOPE_BRANCH_PREFIX = "aidlc/scope/";

/** The inputs of the `scope` dispatch. */
export type ScopeRequest = {
  /** The Bounded context, kebab-case: the name of its Delivery repository. */
  context: string;
  /** `all`, or epic identifiers separated by commas or spaces. */
  epics: string;
};

/** All the Plan's epics, or the named ones in the order given, without repeats. */
export type RequestedScope = "all" | readonly string[];

export type ScopeDispatch = {
  request: ScopeRequest;
  actor: string;
  triggeringActor: string;
  /** `github.ref` of the dispatch. */
  ref: string;
  /** The selected environment file, parsed and validated against its schema. */
  environment: unknown;
};

export type ScopeSnapshot = {
  /** `owner/name` of the home repository, which the stubs call. */
  homeRepository: string;
  /** The Delivery repository step 1 admitted, `owner/name`. */
  delivery: string;
  scope: RequestedScope;
  /** The Delivery repository's stub at `main`; null when it has none or the repository does not exist. */
  deliveryStub: string | null;
  /** `main` of the Delivery repository: its commit and the files "next work" reads; null when there is none. */
  main: { sha: string; files: MainFiles } | null;
  /** The Delivery repository's branches under `aidlc/scope/`. */
  scopeBranches: readonly string[];
  /** Its open pull requests from a branch under `aidlc/scope/`. */
  openScopePullRequests: ReadonlyArray<{ number: number; headRef: string }>;
  /** `owner/name@sha` of the product that runs the dispatch, for the commit's trailer. */
  product: string;
  /** The dispatch's run, linked from the pull request. */
  runUrl: string;
  /** Who sent the dispatch. */
  actor: string;
};

/** The pull request to open: one commit on `main` changing only `docs/run.yaml`, on the branch. */
export type ScopePlan = {
  repository: string;
  branch: string;
  /** The `main` commit the new commit goes on. */
  base: string;
  path: typeof SCOPE_FILE;
  content: string;
  /** Whether the branch exists, left by an earlier pull request of the Run scope, and is moved. */
  moveBranch: boolean;
  commitMessage: string;
  title: string;
  body: string;
};

export type ScopeResult = { plan: ScopePlan } | { refusals: string[] };

/** Step 1: the Delivery repository and the scope the dispatch names, or why it is refused. Nothing is read before. */
export function scopeDispatch(input: ScopeDispatch): { delivery: string; scope: RequestedScope } | { refusals: string[] } {
  const named = operatorDispatch({ ...input, context: input.request.context }, { dispatch: "scope", does: "chooses the Run scope" });
  const refusals = "refusals" in named ? named.refusals : [];
  const scope = requestedScope(input.request.epics);
  if ("refusal" in scope) refusals.push(scope.refusal);
  if ("refusals" in named || "refusal" in scope) return { refusals };
  return { delivery: named.delivery, scope: scope.scope };
}

/**
 * What every operator's dispatch of a Run checks before it reads anything: the operator only,
 * from `main`, and a Bounded context that can name its Delivery repository, `owner/<context>`.
 */
export function operatorDispatch(
  input: { context: string; actor: string; triggeringActor: string; ref: string; environment: unknown },
  what: { dispatch: string; does: string },
): { delivery: string } | { refusals: string[] } {
  const refusals: string[] = [];
  const github = field(input.environment, "github");
  const organization = field(github, "organization");
  const operator = field(github, "operator");
  if (typeof organization !== "string") refusals.push("the environment file has no value for github.organization yet");
  if (typeof operator !== "string") refusals.push("the environment file has no value for github.operator yet");
  else if (input.actor !== operator || input.triggeringActor !== operator) {
    refusals.push(
      `only the operator ${operator} ${what.does}; this dispatch came from ${input.actor}` +
        (input.triggeringActor === input.actor ? "" : ` (triggered by ${input.triggeringActor})`),
    );
  }
  if (input.ref !== "refs/heads/main") refusals.push(`the ${what.dispatch} dispatch runs from main only, not from ${input.ref}`);
  if (!isRepositoryName(input.context)) {
    refusals.push(`the Bounded context "${input.context}" must be kebab-case (lower-case letters and digits, single hyphens): it names the Delivery repository`);
  }
  return refusals.length > 0 ? { refusals } : { delivery: `${String(organization)}/${input.context}` };
}

/** `all`, or the identifiers named, separated by commas or spaces, without repeats. */
export function requestedScope(epics: string): { scope: RequestedScope } | { refusal: string } {
  const names = [...new Set(epics.split(/[\s,]+/).filter((name) => name !== ""))];
  if (names.length === 0) return { refusal: "the scope dispatch names no epic: give `all` or epic identifiers such as DEP-E01" };
  if (names.includes("all")) {
    return names.length === 1 ? { scope: "all" } : { refusal: "`all` takes every epic of the Plan: name it alone, or name epics without it" };
  }
  return { scope: names };
}

/** Step 2: the pull request of the Run scope to open, or why nothing is opened. */
export function planScope(snapshot: ScopeSnapshot): ScopeResult {
  const { delivery } = snapshot;
  if (!isDeliveryStub(snapshot.deliveryStub, snapshot.homeRepository)) {
    return { refusals: [`${delivery} is not a Delivery repository of ${snapshot.homeRepository}: its .github/workflows/aidlc.yml does not call the home repository's workflow`] };
  }
  if (snapshot.main === null) return { refusals: [`${delivery} has no main branch`] };

  let read: { code: string; main: DeliveryMain };
  try {
    read = deliveryMain(delivery.split("/")[0]!, snapshot.main.files);
  } catch (error) {
    return { refusals: [`main of ${delivery} cannot be read: ${error instanceof Error ? error.message : String(error)}`] };
  }
  const { code, main } = read;
  if (main.plan === null) return { refusals: [`docs/plan.md is not on main of ${delivery} yet: the Run scope names epics of the approved Plan`] };

  const refusals: string[] = [];
  const requested = snapshot.scope;
  const planEpics = main.plan.epics;
  let epics: string[];
  if (requested === "all") {
    epics = [...planEpics];
  } else {
    for (const name of requested.filter((n) => !main.epics.includes(n))) {
      refusals.push(`${name} is not an epic on main of ${delivery}; its epics are ${main.epics.join(", ") || "none"}`);
    }
    // The Plan's order, which is the order the Run delivers them in.
    epics = effective(requested.filter((n) => main.epics.includes(n)), planEpics);
  }

  const branch = `${SCOPE_BRANCH_PREFIX}${code}`;
  for (const pull of snapshot.openScopePullRequests.filter((p) => p.headRef === branch)) {
    refusals.push(`${delivery}#${pull.number}, a pull request of the Run scope, is open: merge or close it first`);
  }
  const current = effective(main.scope, planEpics);
  if (refusals.length === 0 && sameScope(requested, epics, main.scope, current)) {
    refusals.push(`the Run scope on main of ${delivery} is already ${describe(requested, epics)}: nothing to open`);
  }
  if (refusals.length > 0) return { refusals };

  const added = epics.filter((e) => !current.includes(e));
  const removed = current.filter((e) => !epics.includes(e));
  const named = describe(requested, epics);
  return {
    plan: {
      repository: delivery,
      branch,
      base: snapshot.main.sha,
      path: SCOPE_FILE,
      content: scopeFile(requested, epics, snapshot.homeRepository),
      moveBranch: snapshot.scopeBranches.includes(branch),
      commitMessage: `Set the Run scope to ${named}\n\nScope dispatch: ${snapshot.runUrl}\nProduct: ${snapshot.product}\n`,
      title: `Run scope of ${code}: ${named}`,
      body: scopeBody({ delivery, homeRepository: snapshot.homeRepository, actor: snapshot.actor, runUrl: snapshot.runUrl, named, onMain: main.scope.length === 0 ? "no epic yet" : describe(main.scope, current), added, removed }),
    },
  };
}

/** The text of `docs/run.yaml`: `all`, or the list of epic identifiers. */
export function scopeFile(scope: RequestedScope, epics: readonly string[], homeRepository: string): string {
  const header = [
    "# The Run scope: the epics this Run takes beyond Architecture, all of the Plan's or the named",
    `# ones. Changed only through a pull request that the scope dispatch of ${homeRepository} opens.`,
  ];
  return `${[...header, ...(scope === "all" ? ["all"] : epics.map((e) => `- ${e}`))].join("\n")}\n`;
}

/** The epics a scope takes: all the Plan's, or the named ones in the Plan's order, then any the Plan does not list. */
function effective(scope: DeliveryMain["scope"], planEpics: readonly string[]): string[] {
  return scope === "all" ? [...planEpics] : planEpics.filter((e) => scope.includes(e)).concat(scope.filter((e) => !planEpics.includes(e)));
}

/** `all` stays `all` as the Plan grows, so it equals only `all`; lists are equal as sets. */
function sameScope(requested: RequestedScope, epics: readonly string[], onMain: DeliveryMain["scope"], current: readonly string[]): boolean {
  if (requested === "all" || onMain === "all") return requested === onMain;
  return epics.length === current.length && epics.every((e) => current.includes(e));
}

function describe(scope: RequestedScope | DeliveryMain["scope"], epics: readonly string[]): string {
  return scope === "all" ? "all epics" : epics.join(", ");
}

function scopeBody(input: { delivery: string; homeRepository: string; actor: string; runUrl: string; named: string; onMain: string; added: string[]; removed: string[] }): string {
  const lines = [
    `The Run scope of \`${input.delivery}\` becomes **${input.named}**. This pull request changes only \`${SCOPE_FILE}\`.`,
    "",
    `- On \`main\`: ${input.onMain}.`,
    `- Comes into the Run scope: ${input.added.join(", ") || "nothing"}.`,
    `- Leaves the Run scope: ${input.removed.join(", ") || "nothing"}.`,
    "",
    "Once it is merged, the evaluation of the Run starts Stories of each epic in the Run scope, as soon as the repository manifest and the architecture decisions are on `main`. An epic that leaves the Run scope keeps what is already open: leaving only keeps new work from starting.",
    "",
    `Opened by the [\`scope\` dispatch](${input.runUrl}) of \`${input.homeRepository}\`, sent by \`${input.actor}\`. It is no Work item and no Agent wrote it. The operator owns \`${SCOPE_FILE}\`, approves and merges.`,
  ];
  return `${lines.join("\n")}\n`;
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[key] ?? null : null;
}
