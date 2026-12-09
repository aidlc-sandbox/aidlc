import { test } from "node:test";
import assert from "node:assert/strict";
import { dispatchActors, environmentForOrganization, MANIFEST, stubDispatches, type StubEvent } from "./stub-dispatches.ts";

const DELIVERY = "northwind/depreciation";
const TARGET = "northwind/asset-service";

function event(overrides: Partial<StubEvent>): StubEvent {
  return {
    name: "push",
    action: null,
    ref: "refs/heads/main",
    repository: DELIVERY,
    delivery: null,
    pullRequest: null,
    comment: null,
    changedPaths: [],
    ...overrides,
  };
}

const pr = (action: string, headRef = "aidlc/planning/DEP", merged = false): Partial<StubEvent> => ({
  name: "pull_request",
  action,
  ref: "refs/pull/7/merge",
  pullRequest: { number: 7, headRef, merged },
});

const types = (e: StubEvent): string[] => stubDispatches(e).map((d) => d.event_type);

test("a push to main of a Delivery repository reaches the Jira mirror", () => {
  assert.deepEqual(stubDispatches(event({ changedPaths: ["docs/plan.md"] })), [
    { event_type: "jira-mirror", client_payload: { repository: DELIVERY } },
  ]);
});

test("a push to main that changes the manifest also reaches provisioning", () => {
  assert.deepEqual(types(event({ changedPaths: ["docs/adr/DEP-AD-001-x.md", MANIFEST] })), ["provisioning", "jira-mirror"]);
});

test("a push whose changed paths are unknown does not reach provisioning", () => {
  assert.deepEqual(types(event({ changedPaths: null })), ["jira-mirror"]);
});

test("a push to another branch sends nothing", () => {
  assert.deepEqual(types(event({ ref: "refs/heads/aidlc/planning/DEP", changedPaths: [MANIFEST] })), []);
});

test("a push to main of a Target repository sends nothing: its merged code pull request does", () => {
  assert.deepEqual(types(event({ repository: TARGET, delivery: DELIVERY })), []);
});

test("pull request events on an aidlc branch reach review, naming the pull request", () => {
  for (const action of ["opened", "ready_for_review", "synchronize", "closed"]) {
    assert.deepEqual(stubDispatches(event(pr(action))), [
      { event_type: "review", client_payload: { repository: DELIVERY, pull_request: 7 } },
    ], action);
  }
});

test("other pull request actions and branches outside aidlc/ send nothing", () => {
  assert.deepEqual(types(event(pr("labeled"))), []);
  assert.deepEqual(types(event(pr("opened", "fix-readme"))), []);
});

test("a merged code pull request of a Target reaches review and the mirror of its Delivery repository", () => {
  assert.deepEqual(stubDispatches(event({ ...pr("closed", "aidlc/code/DEP-E01-S01", true), repository: TARGET, delivery: DELIVERY })), [
    { event_type: "review", client_payload: { repository: TARGET, pull_request: 7 } },
    { event_type: "jira-mirror", client_payload: { repository: DELIVERY } },
  ]);
});

test("a code pull request closed without merging does not reach the mirror", () => {
  assert.deepEqual(types(event({ ...pr("closed", "aidlc/code/DEP-E01-S01", false), repository: TARGET, delivery: DELIVERY })), ["review"]);
});

test("a submitted review on an aidlc branch reaches review", () => {
  assert.deepEqual(types(event({ ...pr("submitted"), name: "pull_request_review" })), ["review"]);
  assert.deepEqual(types(event({ ...pr("submitted", "fix-readme"), name: "pull_request_review" })), []);
  assert.deepEqual(types(event({ ...pr("dismissed"), name: "pull_request_review" })), []);
});

test("the agent App's Work item stopped comment on a pull request reaches review", () => {
  const comment = (body: string, authorType = "Bot", onPullRequest = true): StubEvent =>
    event({ name: "issue_comment", action: "created", ref: "refs/heads/main", comment: { issueNumber: 9, onPullRequest, authorType, body } });
  assert.deepEqual(stubDispatches(comment("### Work item stopped\n\nThe agent job failed.")), [
    { event_type: "review", client_payload: { repository: DELIVERY, pull_request: 9 } },
  ]);
  assert.deepEqual(types(comment("**Work item stopped**: the Revision limit is reached.")), ["review"]);
  assert.deepEqual(types(comment("Work item stopped", "User")), []);
  assert.deepEqual(types(comment("Work item stopped", "Bot", false)), []);
  assert.deepEqual(types(comment("Looks good to me")), []);
});

test("a Revision's reply comment reaches review, which tells the holder in Jira", () => {
  const comment = (body: string, authorType = "Bot"): StubEvent =>
    event({ name: "issue_comment", action: "created", ref: "refs/heads/main", comment: { issueNumber: 9, onPullRequest: true, authorType, body } });
  const reply = "### Revision 1 of 5 · for the review of Product Manager\n\n...\n<!-- aidlc:revision 1 -->\n";
  assert.deepEqual(stubDispatches(comment(reply)), [{ event_type: "review", client_payload: { repository: DELIVERY, pull_request: 9 } }]);
  assert.deepEqual(types(comment(reply, "User")), []);
});

test("a dispatch of the stub with no inputs sends nothing: it only wakes an evaluation", () => {
  assert.deepEqual(types(event({ name: "workflow_dispatch" })), []);
});

const environment = {
  github: { organization: "northwind", operator: "the-operator", agent_app: "northwind-agent" },
  roles: {
    architect: { team: "a", jira_account_ids: [], proxy_reviewer: null },
    "functional-expert": { team: "fe", jira_account_ids: ["1"], proxy_reviewer: "fe-proxy" },
    "product-manager": { team: "pm", jira_account_ids: ["2"], proxy_reviewer: "fe-proxy" },
  },
};

test("dispatches may be caused by the operator and the agent App, and by the Proxy reviewers with a review only", () => {
  assert.deepEqual(dispatchActors(environment, "pull_request_review"), ["the-operator", "fe-proxy", "northwind-agent[bot]"]);
  for (const name of ["pull_request", "issue_comment", "push", "workflow_dispatch"]) assert.deepEqual(dispatchActors(environment, name), ["the-operator", "northwind-agent[bot]"]);
});

test("unknown logins are left out of the dispatch actors", () => {
  const unknown = { github: { organization: null, operator: null, agent_app: null }, roles: { architect: { team: null, proxy_reviewer: null } } };
  assert.deepEqual(dispatchActors(unknown, "pull_request_review"), []);
});

test("the environment of a called workflow is the one file naming the caller's organization", () => {
  type Env = { name: string; value: { github: { organization: string | null } } };
  const corporate: Env = { name: "corporate", value: { github: { organization: null } } };
  const sandbox: Env = { name: "sandbox", value: { github: { organization: "northwind" } } };
  assert.equal(environmentForOrganization([corporate, sandbox], "northwind").name, "sandbox");
  assert.throws(() => environmentForOrganization([corporate, sandbox], "elsewhere"), /no environment file names the organization elsewhere/);
  assert.throws(() => environmentForOrganization([sandbox, { ...sandbox, name: "copy" }], "northwind"), /several environment files/);
});
