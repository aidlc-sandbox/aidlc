// Hand-written fixtures of a Jira site (ADR-0017), shared by the tests of jira-site.ts and
// preflight.ts: the site as the sandbox holds it once configured, in the shapes its reads return.

import { COMMENT_REQUIRED, REQUEST_CHANGES_SCREEN, REVIEW_WORKFLOW, type RawWorkflow, type SiteSnapshot } from "./jira-site.ts";

/** The account and group ids a configured site holds. */
export type SiteIds = { holder: string; product: string; feGroup: string; productGroup: string };
export const FIXTURE_IDS: SiteIds = { holder: "712020:holder", product: "557058:product", feGroup: "group-fe", productGroup: "group-product" };

export const STATUSES = [
  { id: "10000", name: "To Do", category: "TODO" as const },
  { id: "3", name: "In Progress", category: "IN_PROGRESS" as const },
  { id: "10001", name: "Done", category: "DONE" as const },
  { id: "6", name: "Closed", category: "DONE" as const },
];
export const REVIEW_STATUSES = [
  { id: "10002", name: "Waiting for review", category: "TODO" as const },
  { id: "10003", name: "Approved", category: "IN_PROGRESS" as const },
  { id: "10004", name: "Changes requested", category: "IN_PROGRESS" as const },
  { id: "10005", name: "Merged", category: "DONE" as const },
];

/** A transition as the bulk get of workflows returns it. */
export function transition(id: string, name: string, type: string, to: string, from: string[], groupId: string | null, extra: Record<string, unknown> = {}): unknown {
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
export function configuredWorkflow(message = COMMENT_REQUIRED, ids: SiteIds = FIXTURE_IDS): RawWorkflow {
  const { feGroup: FE_GROUP, productGroup: PRODUCT_GROUP } = ids;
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

export function configuredSite(change: (site: SiteSnapshot) => void = () => {}, ids: SiteIds = FIXTURE_IDS): SiteSnapshot {
  const { holder: HOLDER, product: PRODUCT, feGroup: FE_GROUP, productGroup: PRODUCT_GROUP } = ids;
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
    workflow: configuredWorkflow(COMMENT_REQUIRED, ids),
  };
  change(site);
  return site;
}
