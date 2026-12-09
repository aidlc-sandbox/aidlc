// What a Run repository's stub event sends to the home repository (ADR-0008). The stubs hold
// no logic: they pass every event to the home repository's reusable workflow, and this core
// decides which `repository_dispatch` events it becomes. A dispatch only wakes its receiver,
// which reads every fact again from protected `main`; its payload names where to look and is
// never trusted.
//
// - `provisioning`: a push to `main` of a Delivery repository that changes the repository
//   manifest.
// - `jira-mirror`: every push to `main` of a Delivery repository, and every merged code pull
//   request of a Target repository (naming its Delivery repository).
// - `review`: every pull request event that may concern a Review issue, on an `aidlc/**`
//   branch: opened or marked ready, a push, a review, the agent App's "Work item stopped"
//   comment and a Revision's reply, closed. The reply follows the Revision's push, so the
//   push alone would leave it to the next event.
//
// The dispatches are sent with the agent App's token, so the job that sends them holds the
// `agent` environment and carries an actor guard: it admits the operator, the Proxy reviewers
// for their reviews, and the agent App, whose events (a pull request opened, a Revision pushed, a stopped Work
// item) are the very ones the `review` workflow must hear about.

export type DispatchType = "provisioning" | "jira-mirror" | "review";

export type Dispatch = {
  event_type: DispatchType;
  client_payload: { repository: string; pull_request?: number };
};

/** What the reusable workflow's guard job read from the stub's event. */
export type StubEvent = {
  /** `github.event_name`. */
  name: string;
  /** `github.event.action`, null when the event has none. */
  action: string | null;
  /** `github.ref`. */
  ref: string;
  /** `owner/name` of the repository whose stub ran. */
  repository: string;
  /** The Delivery repository a Target's stub names; null in a Delivery repository. */
  delivery: string | null;
  pullRequest: { number: number; headRef: string; merged: boolean } | null;
  /** An `issue_comment` event: the comment and whether its issue is a pull request. */
  comment: { issueNumber: number; onPullRequest: boolean; authorType: string; body: string } | null;
  /** The paths a push changed; null when they cannot be known, as for a branch's first push. */
  changedPaths: readonly string[] | null;
};

/** The repository manifest of a Delivery repository. */
export const MANIFEST = "docs/repositories.yaml";
/** The first line of the agent App's comment on a pull request whose Work item stopped. */
export const WORK_ITEM_STOPPED = "Work item stopped";

/** The marker that ends a Revision's reply comment (revision.ts). */
const REVISION_REPLY = /<!-- aidlc:revision \d+ -->/;

const PULL_REQUEST_ACTIONS = new Set(["opened", "ready_for_review", "synchronize", "closed"]);

export function stubDispatches(event: StubEvent): Dispatch[] {
  const here = { repository: event.repository };
  const isTarget = event.delivery !== null;
  const dispatches: Dispatch[] = [];
  const review = (number: number): void => {
    dispatches.push({ event_type: "review", client_payload: { ...here, pull_request: number } });
  };

  switch (event.name) {
    case "push":
      if (event.ref !== "refs/heads/main" || isTarget) break;
      if (event.changedPaths?.includes(MANIFEST)) dispatches.push({ event_type: "provisioning", client_payload: here });
      dispatches.push({ event_type: "jira-mirror", client_payload: here });
      break;
    case "pull_request": {
      const pr = event.pullRequest;
      if (!pr || !event.action || !PULL_REQUEST_ACTIONS.has(event.action) || !pr.headRef.startsWith("aidlc/")) break;
      review(pr.number);
      if (event.action === "closed" && pr.merged && isTarget && pr.headRef.startsWith("aidlc/code/")) {
        dispatches.push({ event_type: "jira-mirror", client_payload: { repository: event.delivery! } });
      }
      break;
    }
    case "pull_request_review":
      if (event.action === "submitted" && event.pullRequest?.headRef.startsWith("aidlc/")) review(event.pullRequest.number);
      break;
    case "issue_comment": {
      const comment = event.comment;
      if (event.action === "created" && comment?.onPullRequest && comment.authorType === "Bot" && (isWorkItemStopped(comment.body) || REVISION_REPLY.test(comment.body))) {
        review(comment.issueNumber);
      }
      break;
    }
  }
  return dispatches;
}

/**
 * The logins that may cause a dispatch: the operator and the agent App, and every Proxy reviewer
 * for a review only, since a recorded Jira decision is the one event a Proxy reviewer causes.
 */
export function dispatchActors(environment: unknown, eventName: string): string[] {
  const github = field(environment, "github");
  const actors = new Set<string>();
  const operator = field(github, "operator");
  if (typeof operator === "string") actors.add(operator);
  for (const holders of Object.values(asRecord(field(environment, "roles")))) {
    const proxy = field(holders, "proxy_reviewer");
    if (typeof proxy === "string" && eventName === "pull_request_review") actors.add(proxy);
  }
  const app = field(github, "agent_app");
  if (typeof app === "string") actors.add(`${app}[bot]`);
  return [...actors];
}

/**
 * The environment file that applies to a run of the reusable workflow. A called workflow sees
 * the caller's variables, not the home repository's `AIDLC_ENVIRONMENT`, so it takes the one
 * environment file whose organization is the caller's.
 */
export function environmentForOrganization<T>(
  environments: ReadonlyArray<{ name: string; value: T }>,
  organization: string,
): { name: string; value: T } {
  const matching = environments.filter((env) => field(field(env.value, "github"), "organization") === organization);
  if (matching.length === 1) return matching[0]!;
  throw new Error(
    matching.length === 0
      ? `no environment file names the organization ${organization}`
      : `several environment files name the organization ${organization}: ${matching.map((env) => env.name).join(", ")}`,
  );
}

function isWorkItemStopped(body: string): boolean {
  const first = body.split("\n").find((line) => line.trim() !== "") ?? "";
  return first.replace(/[#*_`]/g, "").trim().startsWith(WORK_ITEM_STOPPED);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("expected a mapping");
  return value as Record<string, unknown>;
}

function field(value: unknown, key: string): unknown {
  const record = asRecord(value);
  if (!(key in record)) throw new Error(`the configuration has no \`${key}\` where expected`);
  return record[key];
}
