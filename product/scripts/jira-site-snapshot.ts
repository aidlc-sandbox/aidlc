// Executor helper: reads the Jira site's configuration into the snapshot that core/jira-site.ts
// plans over, for `jira-site.ts` and for the Preflight. Several reads need a token with
// manage:jira-configuration; a refusal throws, and the error carries Jira's status.

import { categoryOfKey, REQUEST_CHANGES_SCREEN, REVIEW_WORKFLOW, type RawWorkflow, type SiteInputs, type SiteSnapshot, type Status } from "./core/jira-site.ts";
import type { Jira } from "./jira.ts";

type Values<T> = { values: T[] };
type RawStatus = { id: string; name: string; statusCategory: { key: string } };

/** What the site holds of what `inputs` asks for, read as `plan` and the Preflight read it. */
export async function siteSnapshot(jira: Jira, inputs: SiteInputs): Promise<SiteSnapshot> {
  const project = (await jira.call("GET", `/project/${inputs.projectKey}`)) as { id: string };
  const issueTypes = ((await jira.call("GET", "/issuetype")) as Array<{ id: string; name: string }>).map(({ id, name }) => ({ id, name }));
  const typeScheme = (await jira.call("GET", `/issuetypescheme/project?projectId=${project.id}`)) as Values<{ issueTypeScheme: { id: string } }>;
  const issueTypeSchemeId = typeScheme.values[0]!.issueTypeScheme.id;
  const typeMapping = (await jira.call("GET", `/issuetypescheme/mapping?issueTypeSchemeId=${issueTypeSchemeId}&maxResults=200`)) as Values<{ issueTypeId: string }>;
  const workflowScheme = (await jira.call("GET", `/workflowscheme/project?projectId=${project.id}`)) as Values<{
    workflowScheme: { id: number | string; issueTypeMappings?: Record<string, string> };
  }>;
  const scheme = workflowScheme.values[0]!.workflowScheme;
  const status = (s: RawStatus): Status => ({ id: s.id, name: s.name, category: categoryOfKey(s.statusCategory.key) });
  const projectStatuses = (await jira.call("GET", `/project/${inputs.projectKey}/statuses`)) as Array<{ id: string; statuses: RawStatus[] }>;
  const reviewTypeId = inputs.reviewIssueTypeId ?? issueTypes.find((t) => t.name === "Review")?.id;
  const reviewStatuses = (projectStatuses.find((t) => t.id === reviewTypeId)?.statuses ?? []).map(status);

  const groups = [];
  const query = inputs.groups.map((g) => `groupName=${encodeURIComponent(g.name)}`).join("&");
  const found = (await jira.call("GET", `/group/bulk?${query}&maxResults=50`)) as Values<{ groupId: string; name: string }>;
  for (const group of found.values) {
    const members = (await jira.call("GET", `/group/member?groupId=${group.groupId}&includeInactiveUsers=true&maxResults=50`)) as Values<{ accountId: string }>;
    groups.push({ id: group.groupId, name: group.name, members: members.values.map((m) => m.accountId) });
  }
  const screens = (await jira.call("GET", `/screens?queryString=${encodeURIComponent(REQUEST_CHANGES_SCREEN)}&maxResults=100`)) as Values<{ id: number | string; name: string }>;
  const statuses = ((await jira.call("GET", "/status")) as RawStatus[]).map(status);
  const workflows = (await jira.call("POST", "/workflows", { workflowNames: [REVIEW_WORKFLOW] })) as { workflows: RawWorkflow[] };

  return {
    project: {
      id: project.id,
      issueTypeSchemeId,
      issueTypeIds: typeMapping.values.map((m) => m.issueTypeId),
      workflowSchemeId: String(scheme.id),
      workflowMappings: scheme.issueTypeMappings ?? {},
      reviewStatuses,
    },
    issueTypes,
    groups,
    screens: screens.values.map((s) => ({ id: String(s.id), name: s.name })),
    statuses,
    workflow: workflows.workflows[0] ?? null,
  };
}
