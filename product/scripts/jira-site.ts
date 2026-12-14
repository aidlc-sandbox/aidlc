// Executor of the Jira site configuration (core: core/jira-site.ts). Run by hand, from the root
// of a checkout of the home repository, by someone with Administer Jira: it is not part of any
// workflow, because no workflow holds a token that can change Jira's configuration.
//
//   node product/scripts/jira-site.ts plan
//     Prints the steps of the first round and changes nothing.
//   node product/scripts/jira-site.ts apply
//     Applies rounds until one has no step, then writes the ids into the environment file.
//
// Reads AIDLC_ENVIRONMENT (the environment file to read and record into), JIRA_API_TOKEN (a
// token of an account with Administer Jira and the scope manage:jira-configuration) and, for
// basic authentication, JIRA_EMAIL. The checklist next to the environment file says how to
// make the token.

import { readFileSync, writeFileSync } from "node:fs";
import { Scalar, parseDocument } from "yaml";
import { readEnvironment } from "./configuration.ts";
import { describeStep, planRound, recordedIds, siteInputs, type RecordedIds, type Step } from "./core/jira-site.ts";
import { jiraClient, type Jira } from "./jira.ts";
import { siteSnapshot } from "./jira-site-snapshot.ts";
import { required } from "./repository.ts";

const ROUNDS = 6;

async function apply(jira: Jira, step: Step): Promise<void> {
  switch (step.kind) {
    case "create-group":
      await jira.call("POST", "/group", { name: step.name });
      return;
    case "add-member":
      await jira.call("POST", `/group/user?groupId=${step.groupId}`, { accountId: step.accountId });
      return;
    case "create-screen":
      await jira.call("POST", "/screens", { name: step.name, description: "Request changes on a Review issue: Jira adds the comment box." });
      return;
    case "create-issue-type":
      await jira.call("POST", "/issuetype", { name: step.name, description: step.description, hierarchyLevel: 0 });
      return;
    case "add-issue-type-to-project":
      await jira.call("PUT", `/issuetypescheme/${step.issueTypeSchemeId}/issuetype`, { issueTypeIds: [step.issueTypeId] });
      return;
    case "create-workflow":
      await jira.call("POST", "/workflows/create", step.body);
      return;
    case "update-workflow":
      await jira.call("POST", "/workflows/update", step.body);
      return;
    case "map-workflow": {
      // Publishing asks for status mappings even when no issue of the type exists.
      const draft = await jira.request("GET", `${jira.base}/workflowscheme/${step.workflowSchemeId}/draft`);
      if (draft.status === 404) await jira.call("POST", `/workflowscheme/${step.workflowSchemeId}/createdraft`);
      await jira.call("PUT", `/workflowscheme/${step.workflowSchemeId}/draft/issuetype/${step.issueTypeId}`, { issueType: step.issueTypeId, workflow: step.workflow });
      const published = await jira.request("POST", `${jira.base}/workflowscheme/${step.workflowSchemeId}/draft/publish`, { statusMappings: step.statusMappings });
      if (published.status === 204) return;
      if (published.status !== 303 || !published.location) throw new Error(`publishing the workflow scheme answered ${published.status}: ${JSON.stringify(published.body)}`);
      await finished(jira, published.location);
      return;
    }
  }
}

/** Waits for Jira's own asynchronous task of a publish, at most a minute. */
async function finished(jira: Jira, location: string): Promise<void> {
  const path = location.slice(location.indexOf("/rest/api/3") + "/rest/api/3".length);
  for (let attempt = 0; attempt < 30; attempt++) {
    const task = (await jira.call("GET", path)) as { status: string; message?: string };
    if (task.status === "COMPLETE") return;
    if (["FAILED", "CANCELLED", "DEAD"].includes(task.status)) throw new Error(`publishing the workflow scheme ended ${task.status}: ${task.message ?? ""}`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`publishing the workflow scheme did not finish in a minute: see ${location}`);
}

function quoted(value: string): Scalar {
  const node = new Scalar(value);
  node.type = Scalar.QUOTE_DOUBLE;
  return node;
}

/** Writes the ids into the environment file, keeping its comments and layout. */
function record(path: string, ids: RecordedIds): void {
  const document = parseDocument(readFileSync(path, "utf8"));
  document.setIn(["jira", "issue_types", "review"], quoted(ids.reviewIssueTypeId));
  for (const [key, id] of Object.entries(ids.groupIds)) document.setIn(["jira", "groups", key, "id"], quoted(id));
  document.setIn(["jira", "review_workflow", "screen"], quoted(ids.screen));
  for (const [key, id] of Object.entries(ids.statuses)) document.setIn(["jira", "review_workflow", "statuses", key], quoted(id));
  for (const [key, id] of Object.entries(ids.transitions)) document.setIn(["jira", "review_workflow", "transitions", key], quoted(id));
  writeFileSync(path, document.toString({ lineWidth: 0, flowCollectionPadding: false }));
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command !== "plan" && command !== "apply") throw new Error("usage: node product/scripts/jira-site.ts plan|apply");
  const name = required("AIDLC_ENVIRONMENT");
  const environment = readEnvironment(".", name) as { jira: { cloud_id: string | null; authentication: "basic" | "bearer" | null } };
  const inputs = siteInputs(environment);
  if ("refusals" in inputs) {
    for (const refusal of inputs.refusals) console.error(`refused: ${refusal}`);
    process.exitCode = 1;
    return;
  }
  if (!environment.jira.cloud_id || !environment.jira.authentication) throw new Error("jira.cloud_id and jira.authentication need values");
  const jira = jiraClient(environment.jira.cloud_id, environment.jira.authentication, required("JIRA_API_TOKEN"), process.env["JIRA_EMAIL"]);

  for (let round = 1; round <= ROUNDS; round++) {
    const site = await siteSnapshot(jira, inputs);
    const planned = planRound(inputs, site);
    if ("refusals" in planned) {
      for (const refusal of planned.refusals) console.error(`refused: ${refusal}`);
      process.exitCode = 1;
      return;
    }
    for (const note of planned.notes) console.log(`note: ${note}`);
    if (planned.steps.length === 0) {
      const ids = recordedIds(inputs, site);
      if (command === "plan") {
        console.log("Nothing to change.");
        return;
      }
      const path = `product/config/environments/${name}.yaml`;
      record(path, ids);
      readEnvironment(".", name);
      console.log(`The site is configured. Ids recorded in ${path}.`);
      return;
    }
    for (const step of planned.steps) {
      console.log(`${command === "plan" ? "would" : `round ${round}:`} ${describeStep(step)}`);
      if (command === "apply") await apply(jira, step);
    }
    if (command === "plan") {
      if (planned.more) console.log("More steps follow once these exist.");
      return;
    }
  }
  throw new Error(`the site still differs after ${ROUNDS} rounds`);
}

await main();
