import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import {
  categoryOfKey,
  COMMENT_REQUIRED,
  planRound,
  recordedIds,
  REQUEST_CHANGES_SCREEN,
  REVIEW_WORKFLOW,
  siteInputs,
  type RawWorkflow,
  type Round,
  type SiteInputs,
  type SiteSnapshot,
  type Step,
} from "./jira-site.ts";

const sandbox: unknown = parse(readFileSync(new URL("../../config/environments/sandbox.yaml", import.meta.url), "utf8"));
const corporate: unknown = parse(readFileSync(new URL("../../config/environments/corporate.yaml", import.meta.url), "utf8"));

const HOLDER = "712020:holder";
const PRODUCT = "557058:product";
const FE_GROUP = "group-fe";
const PRODUCT_GROUP = "group-product";

function environment(change: (env: any) => void = () => {}): unknown {
  const env: any = {
    roles: {
      "functional-expert": { team: "functional-expert", jira_account_ids: [HOLDER], proxy_reviewer: "proxy" },
      "product-manager": { team: "product-manager", jira_account_ids: [], proxy_reviewer: null },
    },
    jira: {
      project_key: "AIDLC",
      issue_types: { review: null },
      product_account_id: PRODUCT,
      groups: {
        "functional-expert": { name: "aidlc-functional-expert", id: null },
        product: { name: "aidlc-product", id: null },
      },
    },
  };
  change(env);
  return env;
}

function inputs(change?: (env: any) => void): SiteInputs {
  const result = siteInputs(environment(change));
  if ("refusals" in result) throw new Error(result.refusals.join("; "));
  return result;
}

function round(result: ReturnType<typeof planRound>): Round {
  if ("refusals" in result) throw new Error(result.refusals.join("; "));
  return result;
}

const STATUSES = [
  { id: "10000", name: "To Do", category: "TODO" as const },
  { id: "3", name: "In Progress", category: "IN_PROGRESS" as const },
  { id: "10001", name: "Done", category: "DONE" as const },
  { id: "6", name: "Closed", category: "DONE" as const },
];
const REVIEW_STATUSES = [
  { id: "10002", name: "Waiting for review", category: "TODO" as const },
  { id: "10003", name: "Approved", category: "IN_PROGRESS" as const },
  { id: "10004", name: "Changes requested", category: "IN_PROGRESS" as const },
  { id: "10005", name: "Merged", category: "DONE" as const },
];

/** A transition as the bulk get of workflows returns it. */
function transition(id: string, name: string, type: string, to: string, from: string[], groupId: string | null, extra: Record<string, unknown> = {}): unknown {
  return {
    id,
    type,
    toStatusReference: to,
    links: from.map((fromStatusReference) => ({ fromStatusReference })),
    name,
    description: "",
    actions: [],
    validators: [],
    ...(groupId
      ? {
          conditions: {
            operation: "ALL",
            conditionGroups: [],
            conditions: [{ ruleKey: "system:restrict-issue-transition", parameters: { accountIds: "", roleIds: "", groupIds: groupId, permissionKeys: "" }, id: `c-${id}` }],
          },
        }
      : {}),
    triggers: [],
    properties: {},
    ...extra,
  };
}

/** The workflow as the sandbox holds it once configured. */
function configuredWorkflow(message = COMMENT_REQUIRED): RawWorkflow {
  return {
    id: "e4e884dd",
    version: { id: "v0", versionNumber: 0 },
    statuses: ["10002", "10003", "10004", "10005", "6"].map((statusReference) => ({ statusReference })),
    transitions: [
      transition("41", "Merge", "GLOBAL", "10005", [], PRODUCT_GROUP),
      transition("51", "Close", "GLOBAL", "6", [], PRODUCT_GROUP),
      transition("1", "Create", "INITIAL", "10002", [], null),
      transition("11", "Approve", "DIRECTED", "10003", ["10002"], FE_GROUP),
      transition("21", "Request changes", "DIRECTED", "10004", ["10002"], FE_GROUP, {
        validators: [
          {
            ruleKey: "system:validate-field-value",
            parameters: { ruleType: "fieldRequired", fieldsRequired: "comment", ignoreContext: "true", errorMessage: message },
            id: "v-21",
          },
        ],
        transitionScreen: { ruleKey: "system:transition-screen", parameters: { screenId: "10003" }, id: "s-21" },
      }),
      transition("31", "Back to review", "DIRECTED", "10002", ["10004", "10003"], PRODUCT_GROUP),
    ],
  };
}

function configuredSite(change: (site: SiteSnapshot) => void = () => {}): SiteSnapshot {
  const site: SiteSnapshot = {
    project: {
      id: "10000",
      issueTypeSchemeId: "10142",
      issueTypeIds: ["10000", "10001", "10002", "10005"],
      workflowSchemeId: "10001",
      workflowMappings: { "10005": REVIEW_WORKFLOW },
      reviewStatuses: [...REVIEW_STATUSES, STATUSES[3]!],
    },
    issueTypes: [
      { id: "10000", name: "Epic" },
      { id: "10002", name: "Story" },
      { id: "10001", name: "Subtask" },
      { id: "10005", name: "Review" },
    ],
    groups: [
      { id: FE_GROUP, name: "aidlc-functional-expert", members: [HOLDER] },
      { id: PRODUCT_GROUP, name: "aidlc-product", members: [PRODUCT] },
    ],
    screens: [{ id: "10003", name: REQUEST_CHANGES_SCREEN }],
    statuses: [...STATUSES, ...REVIEW_STATUSES],
    workflow: configuredWorkflow(),
  };
  change(site);
  return site;
}

function emptySite(): SiteSnapshot {
  return {
    project: {
      id: "10000",
      issueTypeSchemeId: "10142",
      issueTypeIds: ["10000", "10001", "10002"],
      workflowSchemeId: "10001",
      workflowMappings: {},
      reviewStatuses: [],
    },
    issueTypes: [
      { id: "10000", name: "Epic" },
      { id: "10002", name: "Story" },
      { id: "10001", name: "Subtask" },
    ],
    groups: [],
    screens: [],
    statuses: STATUSES,
    workflow: null,
  };
}

const kinds = (steps: readonly Step[]): string[] => steps.map((s) => s.kind);

// ---- Inputs ------------------------------------------------------------------------------

test("the sandbox's environment file asks for the holders' group and the product's group", () => {
  const result = siteInputs(sandbox);
  assert.ok(!("refusals" in result), JSON.stringify(result));
  assert.equal(result.projectKey, "AIDLC");
  assert.deepEqual(
    result.groups.map((g) => [g.key, g.name, g.guard]),
    [
      ["functional-expert", "aidlc-functional-expert", "holders"],
      ["product", "aidlc-product", "product"],
    ],
  );
});

test("the corporate environment file is refused until its Jira values are known", () => {
  const result = siteInputs(corporate);
  assert.ok("refusals" in result);
  assert.ok(result.refusals.includes("jira.project_key has no value"));
  assert.ok(result.refusals.includes("jira.product_account_id has no value"));
});

test("a Role with holders in Jira needs a group, and every group names a Role or the product", () => {
  const result = siteInputs(
    environment((env) => {
      env.jira.groups["functional-expert"].name = null;
      env.jira.groups["architects"] = { name: "aidlc-architects", id: null };
    }),
  );
  assert.ok("refusals" in result);
  assert.deepEqual(result.refusals, [
    "roles.functional-expert has holders in Jira, but jira.groups.functional-expert.name has no value",
    "jira.groups.architects names no Role",
  ]);
});

test("nothing is configured when no Role has holders in Jira", () => {
  const result = siteInputs(environment((env) => (env.roles["functional-expert"].jira_account_ids = [])));
  assert.deepEqual(result, { refusals: ["no Role has holders in Jira, so no Review issue is ever decided there"] });
});

test("two keys naming the same group are refused", () => {
  const result = siteInputs(environment((env) => (env.jira.groups.product.name = "aidlc-functional-expert")));
  assert.deepEqual(result, { refusals: ["the group aidlc-functional-expert is named twice in jira.groups"] });
});

test("status categories map from the keys of /status", () => {
  assert.deepEqual(["new", "indeterminate", "done"].map(categoryOfKey), ["TODO", "IN_PROGRESS", "DONE"]);
});

// ---- Rounds ------------------------------------------------------------------------------

test("on an empty site the first round creates what has no dependency, and says more follows", () => {
  const result = round(planRound(inputs(), emptySite()));
  assert.deepEqual(result.steps, [
    { kind: "create-group", name: "aidlc-functional-expert" },
    { kind: "create-group", name: "aidlc-product" },
    { kind: "create-screen", name: REQUEST_CHANGES_SCREEN },
    { kind: "create-issue-type", name: "Review", description: "A pull request waiting for a reviewer who decides in Jira (Northwind AI-SDLC)." },
  ]);
  assert.equal(result.more, true);
});

test("once the groups, the screen and the type exist, the members, the scheme and the workflow follow", () => {
  const site = emptySite();
  site.groups = [
    { id: FE_GROUP, name: "aidlc-functional-expert", members: [] },
    { id: PRODUCT_GROUP, name: "aidlc-product", members: [] },
  ];
  site.screens = [{ id: "10003", name: REQUEST_CHANGES_SCREEN }];
  site.issueTypes.push({ id: "10005", name: "Review" });
  const result = round(planRound(inputs(), site));
  assert.deepEqual(kinds(result.steps), ["add-member", "add-member", "add-issue-type-to-project", "create-workflow"]);
  assert.deepEqual(result.steps[0], { kind: "add-member", groupId: FE_GROUP, groupName: "aidlc-functional-expert", accountId: HOLDER });
  assert.deepEqual(result.steps[1], { kind: "add-member", groupId: PRODUCT_GROUP, groupName: "aidlc-product", accountId: PRODUCT });
  assert.deepEqual(result.steps[2], { kind: "add-issue-type-to-project", issueTypeSchemeId: "10142", issueTypeId: "10005" });

  const body = (result.steps[3] as { body: any }).body;
  // Closed exists and is referred to by its id; the four others are created.
  assert.deepEqual(
    body.statuses.map((s: any) => [s.name, s.statusCategory, s.id ?? null]),
    [
      ["Waiting for review", "TODO", null],
      ["Approved", "IN_PROGRESS", null],
      ["Changes requested", "IN_PROGRESS", null],
      ["Merged", "DONE", null],
      ["Closed", "DONE", "6"],
    ],
  );
  const workflow = body.workflows[0];
  assert.equal(workflow.name, REVIEW_WORKFLOW);
  const byName = Object.fromEntries(workflow.transitions.map((t: any) => [t.name, t]));
  assert.deepEqual(Object.keys(byName), ["Create", "Approve", "Request changes", "Back to review", "Merge", "Close"]);
  const groupOf = (name: string): string | undefined => byName[name].conditions?.conditions[0].parameters.groupIds;
  assert.equal(groupOf("Approve"), FE_GROUP);
  assert.equal(groupOf("Request changes"), FE_GROUP);
  for (const name of ["Back to review", "Merge", "Close"]) assert.equal(groupOf(name), PRODUCT_GROUP);
  assert.equal(groupOf("Create"), undefined);
  assert.deepEqual(byName["Request changes"].validators, [
    {
      ruleKey: "system:validate-field-value",
      parameters: { ruleType: "fieldRequired", fieldsRequired: "comment", ignoreContext: "true", errorMessage: COMMENT_REQUIRED },
    },
  ]);
  assert.deepEqual(byName["Request changes"].transitionScreen, { ruleKey: "system:transition-screen", parameters: { screenId: "10003" } });
  assert.equal(byName["Approve"].validators, undefined);
  // Back to review leaves Approved and Changes requested; Merge and Close leave any status.
  const reference = (name: string): string => body.statuses.find((s: any) => s.name === name).statusReference;
  assert.deepEqual(
    byName["Back to review"].links.map((l: any) => l.fromStatusReference).sort(),
    [reference("Approved"), reference("Changes requested")].sort(),
  );
  assert.equal(byName["Merge"].type, "GLOBAL");
  assert.deepEqual(byName["Merge"].links, []);
});

test("the workflow is mapped to Review once it is as it should be, moving each old status by category", () => {
  const site = configuredSite((s) => {
    s.project.workflowMappings = {};
    s.project.reviewStatuses = STATUSES.slice(0, 3);
  });
  const result = round(planRound(inputs(), site));
  assert.deepEqual(result.steps, [
    {
      kind: "map-workflow",
      workflowSchemeId: "10001",
      issueTypeId: "10005",
      workflow: REVIEW_WORKFLOW,
      statusMappings: [
        { issueTypeId: "10005", statusId: "10000", newStatusId: "10002" },
        { issueTypeId: "10005", statusId: "3", newStatusId: "10004" },
        { issueTypeId: "10005", statusId: "10001", newStatusId: "6" },
      ],
    },
  ]);
});

test("a configured site needs nothing, and its ids are recorded", () => {
  const site = configuredSite();
  const result = round(planRound(inputs(), site));
  assert.deepEqual(result, { steps: [], more: false, notes: [] });
  assert.deepEqual(recordedIds(inputs(), site), {
    reviewIssueTypeId: "10005",
    groupIds: { "functional-expert": FE_GROUP, product: PRODUCT_GROUP },
    screen: "10003",
    statuses: { waiting_for_review: "10002", approved: "10003", changes_requested: "10004", merged: "10005", closed: "6" },
    transitions: { approve: "11", request_changes: "21", back_to_review: "31", merge: "41", close: "51" },
  });
});

test("a workflow that differs is updated in place, naming each difference", () => {
  const site = configuredSite((s) => {
    s.workflow = configuredWorkflow("Say why.");
    // Approve open to the product's group too.
    const approve = s.workflow.transitions.find((t: any) => t.name === "Approve") as any;
    approve.conditions.conditions[0].parameters.groupIds = `${PRODUCT_GROUP},${FE_GROUP}`;
  });
  const result = round(planRound(inputs(), site));
  assert.deepEqual(kinds(result.steps), ["update-workflow"]);
  const step = result.steps[0] as { body: any; changes: string[] };
  assert.deepEqual(step.changes, [
    `transition Approve: groupIds is ["${FE_GROUP}","${PRODUCT_GROUP}"] instead of ["${FE_GROUP}"]`,
    `transition Request changes: commentRequired is "Say why." instead of "${COMMENT_REQUIRED}"`,
  ]);
  assert.equal(step.body.workflows[0].id, "e4e884dd");
  assert.deepEqual(step.body.workflows[0].version, { id: "v0", versionNumber: 0 });
  // Existing statuses are referred to by their ids.
  assert.deepEqual(
    step.body.statuses.map((s: any) => [s.id, s.statusReference]),
    [
      ["10002", "10002"],
      ["10003", "10003"],
      ["10004", "10004"],
      ["10005", "10005"],
      ["6", "6"],
    ],
  );
});

test("a transition that is not part of the workflow is a difference", () => {
  const site = configuredSite((s) => {
    s.workflow!.transitions.push(transition("61", "Reopen", "GLOBAL", "10002", [], null));
  });
  const result = round(planRound(inputs(), site));
  assert.deepEqual((result.steps[0] as { changes: string[] }).changes, ["transition Reopen is not part of the workflow"]);
});

test("a missing member is added, and a member the file does not list is reported and left alone", () => {
  const site = configuredSite((s) => {
    s.groups[0]!.members = ["712020:someone-else"];
  });
  const result = round(planRound(inputs(), site));
  assert.deepEqual(result.steps, [{ kind: "add-member", groupId: FE_GROUP, groupName: "aidlc-functional-expert", accountId: HOLDER }]);
  assert.deepEqual(result.notes, ["aidlc-functional-expert also holds 712020:someone-else, which the environment file does not list: left alone"]);
});

test("the Review issue type the environment file names must exist and be called Review", () => {
  const missing = planRound(inputs((env) => (env.jira.issue_types.review = "10099")), configuredSite());
  assert.deepEqual(missing, { refusals: ["jira.issue_types.review is 10099, which the site does not have"] });
  const wrong = planRound(inputs((env) => (env.jira.issue_types.review = "10002")), configuredSite());
  assert.deepEqual(wrong, { refusals: ['jira.issue_types.review is 10002, which is the issue type "Story", not "Review"'] });
});

test("two issue types named Review are refused unless the environment file picks one", () => {
  const site = configuredSite((s) => s.issueTypes.push({ id: "10077", name: "Review" }));
  assert.deepEqual(planRound(inputs(), site), {
    refusals: ['the site has 2 issue types named "Review": set jira.issue_types.review to the one to use'],
  });
  assert.deepEqual(round(planRound(inputs((env) => (env.jira.issue_types.review = "10005")), site)).steps, []);
});
