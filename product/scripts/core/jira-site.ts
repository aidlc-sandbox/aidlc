// The Jira side of the Gate (ADR-0014, ADR-0015): the issue type `Review` with its own
// workflow, the groups that guard its transitions and the transition screen, on the site and
// project the environment file names. Run by someone with Administer Jira, and safe to run again:
// each round compares a snapshot of the site with what this file describes and returns only the
// steps that are missing, and only those whose ids are already known. The executor applies them
// and takes a new snapshot, until a round has no step; then `recordedIds` gives the ids that go
// back into the environment file.
//
// What the site holds:
// - a group per Role with holders in Jira, holding its `jira_account_ids`, and the product's
//   group, holding the product's account. A member found in a group but not in the environment
//   file is reported and left alone;
// - the issue type `Review`, in the project's issue type scheme;
// - the transition screen of Request changes: it has no field, and Jira adds the comment box;
// - the workflow below, mapped to `Review` in the project's workflow scheme. Epic, Story and
//   Sub-task keep the project's own.
//
// The Automation rule and its token are not here: they are made by hand from the checklist next
// to the environment file.

export type Category = "TODO" | "IN_PROGRESS" | "DONE";
export const STATUS_KEYS = ["waiting_for_review", "approved", "changes_requested", "merged", "closed"] as const;
export type StatusKey = (typeof STATUS_KEYS)[number];
export const TRANSITION_KEYS = ["approve", "request_changes", "back_to_review", "merge", "close"] as const;
export type TransitionKey = (typeof TRANSITION_KEYS)[number];

export const REVIEW_ISSUE_TYPE = {
  name: "Review",
  description: "A pull request waiting for a reviewer who decides in Jira (Northwind AI-SDLC).",
} as const;
export const REVIEW_WORKFLOW = "AIDLC Review workflow";
export const REQUEST_CHANGES_SCREEN = "AIDLC Review: request changes";
export const COMMENT_REQUIRED =
  "Write what has to change and which Artifact it is about. A request without a comment is not recorded.";
/** The key of `jira.groups` whose group holds the product's account. */
export const PRODUCT_GROUP = "product";

export const STATUSES: ReadonlyArray<{ key: StatusKey; name: string; category: Category }> = [
  { key: "waiting_for_review", name: "Waiting for review", category: "TODO" },
  { key: "approved", name: "Approved", category: "IN_PROGRESS" },
  { key: "changes_requested", name: "Changes requested", category: "IN_PROGRESS" },
  { key: "merged", name: "Merged", category: "DONE" },
  { key: "closed", name: "Closed", category: "DONE" },
];

/** Who may use a transition: the groups of the Roles' holders, or the product's group. */
type Guard = "holders" | "product";

type TransitionSpec = {
  key: TransitionKey;
  id: string;
  name: string;
  type: "DIRECTED" | "GLOBAL";
  to: StatusKey;
  from: readonly StatusKey[];
  guard: Guard;
  /** Request changes: the transition screen and the validator that requires a comment. */
  comment: boolean;
};

export const TRANSITIONS: readonly TransitionSpec[] = [
  { key: "approve", id: "11", name: "Approve", type: "DIRECTED", to: "approved", from: ["waiting_for_review"], guard: "holders", comment: false },
  { key: "request_changes", id: "21", name: "Request changes", type: "DIRECTED", to: "changes_requested", from: ["waiting_for_review"], guard: "holders", comment: true },
  { key: "back_to_review", id: "31", name: "Back to review", type: "DIRECTED", to: "waiting_for_review", from: ["approved", "changes_requested"], guard: "product", comment: false },
  { key: "merge", id: "41", name: "Merge", type: "GLOBAL", to: "merged", from: [], guard: "product", comment: false },
  { key: "close", id: "51", name: "Close", type: "GLOBAL", to: "closed", from: [], guard: "product", comment: false },
];
const CREATE = { id: "1", name: "Create", type: "INITIAL", to: "waiting_for_review" } as const;

/** What the environment file asks for. */
export type SiteInputs = {
  projectKey: string;
  /** `jira.issue_types.review`: null until the type exists. */
  reviewIssueTypeId: string | null;
  /** Every group, the holders' groups first, `product` last. */
  groups: Array<{ key: string; name: string; members: string[]; guard: Guard }>;
};

export type Group = { id: string; name: string; members: string[] };
export type Status = { id: string; name: string; category: Category };

export type SiteSnapshot = {
  project: {
    id: string;
    issueTypeSchemeId: string;
    issueTypeIds: string[];
    workflowSchemeId: string;
    /** Issue type id to workflow name, as the project's workflow scheme maps it. */
    workflowMappings: Record<string, string>;
    /** The statuses an issue of the Review type can have in the project now. */
    reviewStatuses: Status[];
  };
  issueTypes: Array<{ id: string; name: string }>;
  /** The groups named in the environment file that exist. */
  groups: Group[];
  screens: Array<{ id: string; name: string }>;
  /** Every status of the site, with the ones the workflow uses. */
  statuses: Status[];
  /** The workflow named REVIEW_WORKFLOW, as the bulk get of workflows returns it; null when absent. */
  workflow: RawWorkflow | null;
};

export type RawWorkflow = {
  id: string;
  version: { id: string; versionNumber: number };
  statuses: Array<{ statusReference: string }>;
  transitions: unknown[];
};

export type Step =
  | { kind: "create-group"; name: string }
  | { kind: "add-member"; groupId: string; groupName: string; accountId: string }
  | { kind: "create-screen"; name: string }
  | { kind: "create-issue-type"; name: string; description: string }
  | { kind: "add-issue-type-to-project"; issueTypeSchemeId: string; issueTypeId: string }
  | { kind: "create-workflow"; body: unknown }
  | { kind: "update-workflow"; body: unknown; changes: string[] }
  | {
      kind: "map-workflow";
      workflowSchemeId: string;
      issueTypeId: string;
      workflow: string;
      statusMappings: Array<{ issueTypeId: string; statusId: string; newStatusId: string }>;
    };

export type Round = {
  steps: Step[];
  /** More steps follow once these exist, because they need ids these create. */
  more: boolean;
  /** Found on the site and left alone. */
  notes: string[];
};

export type RecordedIds = {
  reviewIssueTypeId: string;
  groupIds: Record<string, string>;
  screen: string;
  statuses: Record<StatusKey, string>;
  transitions: Record<TransitionKey, string>;
};

type RoleHolders = { jira_account_ids: string[] | null };
type JiraEnvironment = {
  roles: Record<string, RoleHolders>;
  jira: {
    project_key: string | null;
    issue_types: { review: string | null };
    product_account_id: string | null;
    groups: Record<string, { name: string | null; id: string | null }>;
  };
};

/** Reads what the site must hold from a validated environment file, or every reason it cannot. */
export function siteInputs(environment: unknown): SiteInputs | { refusals: string[] } {
  const env = environment as JiraEnvironment;
  const refusals: string[] = [];
  const { jira } = env;
  if (!jira.project_key) refusals.push("jira.project_key has no value");
  if (!jira.product_account_id) refusals.push("jira.product_account_id has no value");
  const groups: SiteInputs["groups"] = [];
  for (const [role, holders] of Object.entries(env.roles)) {
    const members = holders.jira_account_ids ?? [];
    if (members.length === 0) continue;
    const name = jira.groups[role]?.name;
    if (!name) refusals.push(`roles.${role} has holders in Jira, but jira.groups.${role}.name has no value`);
    else groups.push({ key: role, name, members: [...members], guard: "holders" });
  }
  if (groups.length === 0 && refusals.length === 0) refusals.push("no Role has holders in Jira, so no Review issue is ever decided there");
  for (const key of Object.keys(jira.groups)) {
    if (key !== PRODUCT_GROUP && !(key in env.roles)) refusals.push(`jira.groups.${key} names no Role`);
  }
  const product = jira.groups[PRODUCT_GROUP]?.name;
  if (!product) refusals.push(`jira.groups.${PRODUCT_GROUP}.name has no value`);
  else if (jira.product_account_id) groups.push({ key: PRODUCT_GROUP, name: product, members: [jira.product_account_id], guard: "product" });
  const names = groups.map((group) => group.name);
  for (const name of new Set(names)) {
    if (names.filter((n) => n === name).length > 1) refusals.push(`the group ${name} is named twice in jira.groups`);
  }
  if (refusals.length > 0) return { refusals };
  return { projectKey: jira.project_key!, reviewIssueTypeId: jira.issue_types.review, groups };
}

/** Maps a status category as `/rest/api/3/status` gives it (`new`, `indeterminate`, `done`). */
export function categoryOfKey(key: string): Category {
  if (key === "new") return "TODO";
  if (key === "done") return "DONE";
  return "IN_PROGRESS";
}

/** The steps of one round: those missing on the site whose ids are known. */
export function planRound(inputs: SiteInputs, snapshot: SiteSnapshot): Round | { refusals: string[] } {
  const steps: Step[] = [];
  const notes: string[] = [];
  let more = false;

  // Groups and their members.
  const groupIds = new Map<string, string>();
  for (const wanted of inputs.groups) {
    const group = snapshot.groups.find((g) => g.name === wanted.name);
    if (!group) {
      steps.push({ kind: "create-group", name: wanted.name });
      more = true;
      continue;
    }
    groupIds.set(wanted.key, group.id);
    for (const accountId of wanted.members) {
      if (!group.members.includes(accountId)) steps.push({ kind: "add-member", groupId: group.id, groupName: group.name, accountId });
    }
    for (const accountId of group.members) {
      if (!wanted.members.includes(accountId)) notes.push(`${group.name} also holds ${accountId}, which the environment file does not list: left alone`);
    }
  }

  // The transition screen.
  const screen = snapshot.screens.find((s) => s.name === REQUEST_CHANGES_SCREEN);
  if (!screen) {
    steps.push({ kind: "create-screen", name: REQUEST_CHANGES_SCREEN });
    more = true;
  }

  // The issue type, in the project.
  const type = reviewIssueType(inputs, snapshot);
  if ("refusal" in type) return { refusals: [type.refusal] };
  if (type.id === null) {
    steps.push({ kind: "create-issue-type", ...REVIEW_ISSUE_TYPE });
    more = true;
  } else if (!snapshot.project.issueTypeIds.includes(type.id)) {
    steps.push({ kind: "add-issue-type-to-project", issueTypeSchemeId: snapshot.project.issueTypeSchemeId, issueTypeId: type.id });
  }

  // The workflow needs every group id and the screen id.
  if (!screen || groupIds.size < inputs.groups.length) return { steps, more: true, notes };
  const desired = desiredWorkflow(inputs, groupIds, screen.id, snapshot.statuses);
  if (snapshot.workflow === null) {
    steps.push({ kind: "create-workflow", body: createBody(desired) });
    return { steps, more: true, notes };
  }
  const changes = workflowChanges(desired, snapshot.workflow, snapshot.statuses);
  if (changes.length > 0) {
    steps.push({ kind: "update-workflow", body: updateBody(desired, snapshot.workflow), changes });
    more = true;
  }

  // The mapping needs the type and the workflow as they should be.
  if (type.id === null || changes.length > 0) return { steps, more: true, notes };
  if (snapshot.project.workflowMappings[type.id] !== REVIEW_WORKFLOW) {
    const workflowStatusIds = new Set(snapshot.workflow.statuses.map((s) => s.statusReference));
    const target = (category: Category): string => {
      const key: StatusKey = category === "TODO" ? "waiting_for_review" : category === "DONE" ? "closed" : "changes_requested";
      return statusId(snapshot.statuses, key)!;
    };
    steps.push({
      kind: "map-workflow",
      workflowSchemeId: snapshot.project.workflowSchemeId,
      issueTypeId: type.id,
      workflow: REVIEW_WORKFLOW,
      statusMappings: snapshot.project.reviewStatuses
        .filter((s) => !workflowStatusIds.has(s.id))
        .map((s) => ({ issueTypeId: type.id!, statusId: s.id, newStatusId: target(s.category) })),
    });
  }
  return { steps, more: more || steps.length > 0, notes };
}

/** A step in words, as `plan` prints it. */
export function describeStep(step: Step): string {
  switch (step.kind) {
    case "create-group":
      return `create the group ${step.name}`;
    case "add-member":
      return `add ${step.accountId} to ${step.groupName}`;
    case "create-screen":
      return `create the screen "${step.name}"`;
    case "create-issue-type":
      return `create the issue type ${step.name}`;
    case "add-issue-type-to-project":
      return `add the issue type ${step.issueTypeId} to the project's issue type scheme ${step.issueTypeSchemeId}`;
    case "create-workflow":
      return `create the workflow "${REVIEW_WORKFLOW}"`;
    case "update-workflow":
      return `update the workflow "${REVIEW_WORKFLOW}":\n${step.changes.map((c) => `    - ${c}`).join("\n")}`;
    case "map-workflow":
      return `map the issue type ${step.issueTypeId} to "${step.workflow}" in the workflow scheme ${step.workflowSchemeId}`;
  }
}

/** The ids to write back into the environment file, once a round has no step. */
export function recordedIds(inputs: SiteInputs, snapshot: SiteSnapshot): RecordedIds {
  const type = reviewIssueType(inputs, snapshot);
  const screen = snapshot.screens.find((s) => s.name === REQUEST_CHANGES_SCREEN);
  if ("refusal" in type || type.id === null || !screen || !snapshot.workflow) throw new Error("the site is not configured yet");
  const groupIds: Record<string, string> = {};
  for (const wanted of inputs.groups) groupIds[wanted.key] = snapshot.groups.find((g) => g.name === wanted.name)!.id;
  const statuses = Object.fromEntries(STATUSES.map((s) => [s.key, statusId(snapshot.statuses, s.key)!])) as Record<StatusKey, string>;
  const transitions = Object.fromEntries(
    TRANSITIONS.map((t) => {
      const found = snapshot.workflow!.transitions.map(normalTransition).find((n) => n.name === t.name);
      return [t.key, found?.id ?? t.id];
    }),
  ) as Record<TransitionKey, string>;
  return { reviewIssueTypeId: type.id, groupIds, screen: screen.id, statuses, transitions };
}

function reviewIssueType(inputs: SiteInputs, snapshot: SiteSnapshot): { id: string | null } | { refusal: string } {
  if (inputs.reviewIssueTypeId !== null) {
    const type = snapshot.issueTypes.find((t) => t.id === inputs.reviewIssueTypeId);
    if (!type) return { refusal: `jira.issue_types.review is ${inputs.reviewIssueTypeId}, which the site does not have` };
    if (type.name !== REVIEW_ISSUE_TYPE.name) return { refusal: `jira.issue_types.review is ${type.id}, which is the issue type "${type.name}", not "${REVIEW_ISSUE_TYPE.name}"` };
    return { id: type.id };
  }
  const found = snapshot.issueTypes.filter((t) => t.name === REVIEW_ISSUE_TYPE.name);
  if (found.length > 1) return { refusal: `the site has ${found.length} issue types named "${REVIEW_ISSUE_TYPE.name}": set jira.issue_types.review to the one to use` };
  return { id: found[0]?.id ?? null };
}

function statusId(statuses: readonly Status[], key: StatusKey): string | null {
  const spec = STATUSES.find((s) => s.key === key)!;
  return statuses.find((s) => s.name === spec.name && s.category === spec.category)?.id ?? null;
}

// ---- The workflow, as it should be and as it is ------------------------------------------

/** A transition reduced to what this file decides, by status name and group id. */
type NormalTransition = {
  id: string;
  name: string;
  type: string;
  to: string;
  from: string[];
  groupIds: string[];
  screenId: string | null;
  commentRequired: string | null;
};

type DesiredWorkflow = {
  /** Per status: the existing status id, or null when the workflow creates it. */
  statuses: Array<{ key: StatusKey; name: string; category: Category; id: string | null; reference: string }>;
  transitions: NormalTransition[];
  groupIdsOf: Record<Guard, string[]>;
  screenId: string;
};

// A status the request creates needs a UUID as its reference; an existing one is referred to by its
// id, as Jira itself does. These are fixed so that the core stays pure.
const REFERENCES: Record<StatusKey, string> = {
  waiting_for_review: "0a1d1c00-0000-4000-8000-000000000001",
  approved: "0a1d1c00-0000-4000-8000-000000000002",
  changes_requested: "0a1d1c00-0000-4000-8000-000000000003",
  merged: "0a1d1c00-0000-4000-8000-000000000004",
  closed: "0a1d1c00-0000-4000-8000-000000000005",
};

function desiredWorkflow(inputs: SiteInputs, groupIds: Map<string, string>, screenId: string, existing: readonly Status[]): DesiredWorkflow {
  const statuses = STATUSES.map((s) => {
    const id = statusId(existing, s.key);
    return { ...s, id, reference: id ?? REFERENCES[s.key] };
  });
  const groupIdsOf: Record<Guard, string[]> = { holders: [], product: [] };
  for (const group of inputs.groups) groupIdsOf[group.guard].push(groupIds.get(group.key)!);
  const nameOf = (key: StatusKey): string => STATUSES.find((s) => s.key === key)!.name;
  const transitions: NormalTransition[] = [
    { ...CREATE, to: nameOf(CREATE.to), from: [], groupIds: [], screenId: null, commentRequired: null },
    ...TRANSITIONS.map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      to: nameOf(t.to),
      from: t.from.map(nameOf).sort(),
      groupIds: [...groupIdsOf[t.guard]].sort(),
      screenId: t.comment ? screenId : null,
      commentRequired: t.comment ? COMMENT_REQUIRED : null,
    })),
  ];
  return { statuses, transitions, groupIdsOf, screenId };
}

function transitionBody(t: NormalTransition, desired: DesiredWorkflow): Record<string, unknown> {
  const reference = (name: string): string => desired.statuses.find((s) => s.name === name)!.reference;
  return {
    id: t.id,
    name: t.name,
    type: t.type,
    toStatusReference: reference(t.to),
    links: t.from.map((name) => ({ fromStatusReference: reference(name) })),
    ...(t.groupIds.length > 0
      ? { conditions: { operation: "ALL", conditions: [{ ruleKey: "system:restrict-issue-transition", parameters: { groupIds: t.groupIds.join(",") } }] } }
      : {}),
    ...(t.screenId ? { transitionScreen: { ruleKey: "system:transition-screen", parameters: { screenId: t.screenId } } } : {}),
    ...(t.commentRequired
      ? {
          validators: [
            {
              ruleKey: "system:validate-field-value",
              parameters: { ruleType: "fieldRequired", fieldsRequired: "comment", ignoreContext: "true", errorMessage: t.commentRequired },
            },
          ],
        }
      : {}),
  };
}

function statusesBody(desired: DesiredWorkflow): unknown[] {
  return desired.statuses.map((s) => ({
    ...(s.id ? { id: s.id } : {}),
    name: s.name,
    statusCategory: s.category,
    statusReference: s.reference,
  }));
}

function createBody(desired: DesiredWorkflow): unknown {
  return {
    scope: { type: "GLOBAL" },
    statuses: statusesBody(desired),
    workflows: [
      {
        name: REVIEW_WORKFLOW,
        statuses: desired.statuses.map((s) => ({ statusReference: s.reference, properties: {} })),
        transitions: desired.transitions.map((t) => transitionBody(t, desired)),
      },
    ],
  };
}

function updateBody(desired: DesiredWorkflow, existing: RawWorkflow): unknown {
  return {
    statuses: statusesBody(desired),
    workflows: [
      {
        id: existing.id,
        version: existing.version,
        statuses: desired.statuses.map((s) => ({ statusReference: s.reference, properties: {} })),
        transitions: desired.transitions.map((t) => transitionBody(t, desired)),
      },
    ],
  };
}

/** Reads a transition of the bulk get of workflows. */
export function normalTransition(raw: unknown): NormalTransition {
  const t = raw as {
    id: string;
    name: string;
    type: string;
    toStatusReference: string;
    links?: Array<{ fromStatusReference: string }>;
    conditions?: { conditions?: Array<{ ruleKey: string; parameters?: Record<string, string> }> } | null;
    transitionScreen?: { parameters?: Record<string, string> } | null;
    validators?: Array<{ ruleKey: string; parameters?: Record<string, string> }>;
  };
  const restriction = (t.conditions?.conditions ?? []).find((c) => c.ruleKey === "system:restrict-issue-transition");
  const required = (t.validators ?? []).find(
    (v) => v.ruleKey === "system:validate-field-value" && v.parameters?.["ruleType"] === "fieldRequired" && v.parameters["fieldsRequired"] === "comment",
  );
  return {
    id: t.id,
    name: t.name,
    type: t.type,
    to: t.toStatusReference,
    from: (t.links ?? []).map((l) => l.fromStatusReference),
    groupIds: (restriction?.parameters?.["groupIds"] ?? "").split(",").filter((id) => id !== "").sort(),
    screenId: t.transitionScreen?.parameters?.["screenId"] ?? null,
    commentRequired: required?.parameters?.["errorMessage"] ?? null,
  };
}

/** What differs between the workflow on the site and the one this file describes. */
function workflowChanges(desired: DesiredWorkflow, existing: RawWorkflow, statuses: readonly Status[]): string[] {
  const nameOf = (id: string): string => statuses.find((s) => s.id === id)?.name ?? `status ${id}`;
  const changes: string[] = [];
  const have = existing.statuses.map((s) => nameOf(s.statusReference)).sort();
  const want = desired.statuses.map((s) => s.name).sort();
  if (have.join("|") !== want.join("|")) changes.push(`statuses: ${have.join(", ")} instead of ${want.join(", ")}`);
  for (const s of desired.statuses) {
    if (s.id === null) changes.push(`status ${s.name} is missing`);
  }
  const found = existing.transitions.map(normalTransition).map((t) => ({ ...t, to: nameOf(t.to), from: t.from.map(nameOf).sort() }));
  for (const want of desired.transitions) {
    const have = found.find((t) => t.name === want.name);
    if (!have) {
      changes.push(`transition ${want.name} is missing`);
      continue;
    }
    for (const field of ["type", "to", "from", "groupIds", "screenId", "commentRequired"] as const) {
      if (JSON.stringify(have[field]) !== JSON.stringify(want[field])) {
        changes.push(`transition ${want.name}: ${field} is ${JSON.stringify(have[field])} instead of ${JSON.stringify(want[field])}`);
      }
    }
  }
  for (const have of found) {
    if (!desired.transitions.some((t) => t.name === have.name)) changes.push(`transition ${have.name} is not part of the workflow`);
  }
  return changes;
}
