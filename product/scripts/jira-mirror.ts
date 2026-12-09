// Executor of the Jira mirror (core: core/jira-mirror.ts), called by the home repository's
// workflow `jira-mirror`. Run from the root of a checkout of the home repository, one subcommand
// per job:
//
//   node product/scripts/jira-mirror.ts guard
//     No secret. Reads the wake (GITHUB_EVENT_NAME, GITHUB_EVENT_PATH) and the environment file
//     that AIDLC_ENVIRONMENT names; prints the logins admitted (`actors`), the Delivery
//     repository it names (`delivery`) and whether the run is dry (`dry_run`).
//   node product/scripts/jira-mirror.ts read <file>
//     `agent`, with the agent App's read-only token (GH_TOKEN). Checks that DELIVERY is a
//     Delivery repository of the home repository (GITHUB_REPOSITORY), reads `main` of it, the
//     pull request that approved each epic and story, and each story's code pull requests on
//     its Targets, and writes the Run to <file>.
//   node product/scripts/jira-mirror.ts mirror <file>
//     `jira`, with the scripts' Jira token (JIRA_API_TOKEN, and JIRA_EMAIL for basic
//     authentication). Finds the Run's issues by its label, reads each by key, and applies the
//     writes the core computes; with DRY_RUN=true it prints them and writes nothing.
//
// Nothing is kept between runs but what Jira and GitHub hold. A run that fails is repaired by
// the next event or a run by hand; nobody is notified.

import { readFileSync, writeFileSync } from "node:fs";
import { readEnvironment, readProduct } from "./configuration.ts";
import { type AdfDocument } from "./core/adf.ts";
import {
  approvalOf,
  codePullRequestOf,
  describeAction,
  doneTransition,
  mirrorActors,
  mirrorPlan,
  PROPERTY_KEY,
  runOfMain,
  runQuery,
  wakeOfMirror,
  type MirrorAction,
  type MirroredRun,
  type MirrorIssue,
  type MirrorJira,
  type MirrorSettings,
  type PullRequestRef,
} from "./core/jira-mirror.ts";
import { isDeliveryStub, STUB } from "./core/provisioning.ts";
import { call, github, paged, summary } from "./github.ts";
import { jiraClient, type Jira } from "./jira.ts";
import { readMain } from "./main-files.ts";
import { output, required } from "./repository.ts";

type Environment = {
  github: { organization: string; operator: string; agent_app: string };
  jira: {
    site: string;
    cloud_id: string;
    project_key: string;
    authentication: "basic" | "bearer";
    issue_types: { epic: string | null; story: string | null; task: string | null; review: string | null };
    required_field_defaults: Record<string, unknown> | null;
  };
};

function environment(): Environment {
  return readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]) as Environment;
}

// ---------------------------------------------------------------------------------------------

async function guard(): Promise<void> {
  const env = environment();
  const name = required("GITHUB_EVENT_NAME");
  const event = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8")) as { client_payload?: Record<string, unknown>; inputs?: Record<string, string | boolean> };
  const actors = mirrorActors(name, { operator: env.github.operator, agentApp: env.github.agent_app });
  const inputs = event.inputs ?? {};
  const wake = wakeOfMirror(
    { name, payload: event.client_payload ?? {}, inputs: { repository: typeof inputs["repository"] === "string" ? inputs["repository"] : undefined, dry_run: inputs["dry_run"] } },
    env.github.organization,
  );
  if ("problem" in wake) throw new Error(wake.problem);
  output({ actors: JSON.stringify(actors), delivery: wake.delivery, dry_run: String(wake.dryRun) });
  await summary(`### Jira mirror woken by \`${name}\`\n\nThe Run of \`${wake.delivery}\`${wake.dryRun ? ", dry run" : ""}. Admitted: ${actors.map((a) => `\`${a}\``).join(", ")}.\n`);
}

// ---------------------------------------------------------------------------------------------

type Pull = {
  number: number;
  state: "open" | "closed";
  merged_at: string | null;
  html_url: string;
  title: string;
  base: { ref: string };
  head: { ref: string; repo: { full_name: string } | null };
};

function facts(p: Pull) {
  return { number: p.number, state: p.state, mergedAt: p.merged_at, baseRef: p.base.ref, headRef: p.head.ref, headRepository: p.head.repo?.full_name ?? null, url: p.html_url, title: p.title };
}

async function textAt(token: string, repository: string, path: string): Promise<string | null> {
  const answer = await github(token, "GET", `/repos/${repository}/contents/${path}?ref=main`);
  if (answer.status === 404) return null;
  if (answer.status !== 200) throw new Error(`GET ${path} on main of ${repository} answered ${answer.status}`);
  const file = answer.body as { content?: string; encoding?: string };
  return file.content ? Buffer.from(file.content, file.encoding === "base64" ? "base64" : "utf8").toString("utf8") : null;
}

/** The pull request that merged the last change of a file on `main`. */
async function approvalOfPath(token: string, repository: string, path: string): Promise<PullRequestRef | null> {
  const commits = (await call(token, "GET", `/repos/${repository}/commits?sha=main&path=${encodeURIComponent(path)}&per_page=1`)) as Array<{ sha: string }>;
  const last = commits[0];
  if (!last) return null;
  const pulls = (await call(token, "GET", `/repos/${repository}/commits/${last.sha}/pulls`)) as Pull[];
  return approvalOf(repository, pulls.map(facts));
}

async function read(file: string): Promise<void> {
  const token = required("GH_TOKEN");
  const delivery = required("DELIVERY");
  const home = required("GITHUB_REPOSITORY");

  // The dispatch only names a repository: it is mirrored only if it is a Delivery repository of this home repository.
  if (!isDeliveryStub(await textAt(token, delivery, STUB), home)) {
    throw new Error(`${delivery} is not a Delivery repository of ${home}: its ${STUB} on main does not call the home repository's workflow`);
  }
  const main = await readMain(token, delivery);
  if (!main) throw new Error(`${delivery} has no main branch`);
  const run = runOfMain(delivery, process.env["GITHUB_SERVER_URL"] ?? "https://github.com", main.files);

  const approvals: Record<string, PullRequestRef | null> = {};
  for (const path of [...run.epics.map((e) => e.path), ...run.stories.map((s) => s.path)]) approvals[path] = await approvalOfPath(token, delivery, path);

  const codePullRequests: MirroredRun["codePullRequests"] = {};
  const wantedTargets = new Set(run.stories.flatMap((s) => s.tasks.map((t) => t.target)));
  for (const target of wantedTargets) {
    const repository = run.targets[target];
    if (!repository) continue;
    const exists = await github(token, "GET", `/repos/${repository}`);
    // A Target not provisioned yet, or one the App cannot see, has no code pull request.
    if (exists.status === 404) continue;
    if (exists.status !== 200) throw new Error(`GET ${repository} answered ${exists.status}`);
    const pulls = (await paged<Pull>(token, `/repos/${repository}/pulls?state=all`)).filter((p) => p.head.ref.startsWith("aidlc/code/")).map(facts);
    for (const story of run.stories) {
      if (!story.tasks.some((t) => t.target === target)) continue;
      const pull = codePullRequestOf(repository, story.id, pulls);
      if (pull) (codePullRequests[story.id] ??= {})[target] = pull;
    }
  }

  const mirrored: MirroredRun = { ...run, approvals, codePullRequests };
  writeFileSync(file, `${JSON.stringify(mirrored, null, 2)}\n`);
  const tasks = run.stories.reduce((n, s) => n + s.tasks.length, 0);
  const merged = Object.values(codePullRequests).reduce((n, byTarget) => n + Object.values(byTarget).filter((p) => p.merged).length, 0);
  await summary(
    `\`${delivery}\` at \`${main.sha.slice(0, 7)}\`, Run \`${run.code}\`: ${run.epics.length} epics, ${run.stories.length} stories, ${tasks} Tasks; ${merged} code pull requests merged.\n`,
  );
}

// ---------------------------------------------------------------------------------------------

type JiraIssue = {
  key: string;
  fields: {
    summary: string;
    description: AdfDocument | null;
    labels: string[];
    parent?: { key: string } | null;
    status: { statusCategory: { key: string } };
    issuetype: { id: string };
    created: string;
  };
  properties?: Record<string, unknown>;
};

type JiraRemoteLink = { id: number; globalId?: string; object: { url: string; title: string; status?: { resolved?: boolean } } };

/** The keys the run's query finds: Jira's search can lag behind a write, so it gives nothing else. */
async function runKeys(client: Jira, jql: string): Promise<string[]> {
  const keys: string[] = [];
  let nextPageToken: string | undefined;
  do {
    const page = (await client.call("POST", "/search/jql", { jql, fields: ["labels"], maxResults: 100, ...(nextPageToken ? { nextPageToken } : {}) })) as {
      issues: Array<{ key: string }>;
      nextPageToken?: string;
    };
    keys.push(...page.issues.map((i) => i.key));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return keys;
}

/** An issue as it is now; null when it was deleted after the search last saw it. */
async function issueByKey(client: Jira, key: string): Promise<MirrorIssue | null> {
  const fields = ["summary", "description", "labels", "parent", "status", "issuetype", "created"];
  const answer = await client.request("GET", `${client.base}/issue/${encodeURIComponent(key)}?fields=${fields.join(",")}&properties=${PROPERTY_KEY}`);
  if (answer.status === 404) return null;
  if (answer.status !== 200) throw new Error(`GET /issue/${key} answered ${answer.status}`);
  const issue = answer.body as JiraIssue;
  const links = (await client.call("GET", `/issue/${encodeURIComponent(key)}/remotelink`)) as JiraRemoteLink[];
  return {
    key: issue.key,
    issueTypeId: issue.fields.issuetype.id,
    created: issue.fields.created,
    summary: issue.fields.summary,
    description: issue.fields.description,
    labels: issue.fields.labels,
    parentKey: issue.fields.parent?.key ?? null,
    statusCategory: issue.fields.status.statusCategory.key,
    property: issue.properties?.[PROPERTY_KEY] ?? null,
    remoteLinks: links.map((l) => ({ id: l.id, globalId: l.globalId ?? null, url: l.object.url, title: l.object.title, resolved: l.object.status?.resolved === true })),
  };
}

async function apply(client: Jira, action: MirrorAction, keys: Record<string, string>): Promise<string | null> {
  const key = (id: string): string => {
    const found = keys[id];
    if (!found) throw new Error(`no issue is known for ${id}`);
    return found;
  };
  switch (action.kind) {
    case "create": {
      const fields = { ...action.fields, ...(action.parent ? { parent: { key: key(action.parent) } } : {}) };
      const created = (await client.call("POST", "/issue", { fields, properties: [{ key: PROPERTY_KEY, value: action.property }] }, [201])) as { key: string };
      keys[action.id] = created.key;
      return null;
    }
    case "edit": {
      const fields = { ...action.fields, ...(action.parent ? { parent: { key: key(action.parent) } } : {}) };
      const labels = [...action.addLabels.map((label) => ({ add: label })), ...action.removeLabels.map((label) => ({ remove: label }))];
      await client.call("PUT", `/issue/${action.key ?? key(action.id)}`, { fields, ...(labels.length > 0 ? { update: { labels } } : {}) }, [204]);
      return null;
    }
    case "property":
      await client.call("PUT", `/issue/${key(action.id)}/properties/${PROPERTY_KEY}`, action.value, [200, 201]);
      return null;
    case "link":
      await client.call(
        "POST",
        `/issue/${key(action.id)}/remotelink`,
        {
          globalId: action.link.globalId,
          application: { type: "com.github", name: "GitHub" },
          object: { url: action.link.url, title: action.link.title, status: { resolved: action.link.resolved } },
        },
        [200, 201],
      );
      return null;
    case "unlink":
      await client.call("DELETE", `/issue/${key(action.id)}/remotelink/${action.linkId}`, undefined, [204]);
      return null;
    case "done": {
      const { transitions } = (await client.call("GET", `/issue/${key(action.id)}/transitions`)) as {
        transitions: Array<{ id: string; isAvailable?: boolean; to: { statusCategory?: { key?: string } } }>;
      };
      const transition = doneTransition(transitions);
      if (transition === null) return `${key(action.id)} (${action.id}) is offered no transition to a status of the category Done: left where it is.`;
      await client.call("POST", `/issue/${key(action.id)}/transitions`, { transition: { id: transition } }, [204]);
      return null;
    }
  }
}

async function mirror(file: string): Promise<void> {
  const env = environment();
  const settings = (readProduct(".") as { jira_mirror: MirrorSettings }).jira_mirror;
  const types = env.jira.issue_types;
  if (types.epic === null || types.story === null || types.task === null) throw new Error("the environment file names no issue types for epics, stories and Tasks yet");
  const jira: MirrorJira = {
    projectKey: env.jira.project_key,
    issueTypes: { epic: types.epic, story: types.story, task: types.task, review: types.review },
    requiredFieldDefaults: env.jira.required_field_defaults ?? {},
  };
  const run = JSON.parse(readFileSync(file, "utf8")) as MirroredRun;
  const client = jiraClient(env.jira.cloud_id, env.jira.authentication, required("JIRA_API_TOKEN"), process.env["JIRA_EMAIL"]);

  const keys = await runKeys(client, runQuery(jira, settings, run.code));
  const issues: MirrorIssue[] = [];
  for (const key of keys) {
    const issue = await issueByKey(client, key);
    if (issue) issues.push(issue);
  }
  const plan = mirrorPlan(run, issues, jira, settings);
  const dry = process.env["DRY_RUN"] === "true";
  const header = `Run \`${run.code}\` of \`${run.delivery}\`: ${issues.length} issues found in ${jira.projectKey}.`;
  const notes = plan.notes.map((n) => `- ${n}`);

  if (dry) {
    await summary(
      [`### Dry run of the Jira mirror, nothing written`, "", header, "", ...(plan.actions.length === 0 ? ["Nothing to write."] : plan.actions.map((a) => `- ${describeAction(a, plan.keys)}`)), "", ...(notes.length ? ["Notes:", "", ...notes, ""] : [])].join("\n"),
    );
    return;
  }
  const keysNow = { ...plan.keys };
  const done: string[] = [];
  let failed: string | null = null;
  try {
    for (const action of plan.actions) {
      failed = describeAction(action, keysNow);
      const note = await apply(client, action, keysNow);
      if (note) notes.push(`- ${note}`);
      else {
        // After a creation the line names the key Jira gave.
        const line = describeAction(action, keysNow);
        done.push(`- ${line}`);
        console.log(line);
      }
      failed = null;
    }
  } finally {
    // Also when a write fails, the summary says what was written before it.
    await summary(
      [
        `### Jira mirror`,
        "",
        header,
        "",
        ...(done.length === 0 && failed === null ? ["In line with main: nothing written."] : done),
        ...(failed === null ? [] : ["", `Stopped at: ${failed}. The next event, or a run by hand, writes the rest.`]),
        "",
        ...(notes.length ? ["Notes:", "", ...notes, ""] : []),
      ].join("\n"),
    );
  }
}

// ---------------------------------------------------------------------------------------------

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "guard") await guard();
  else if (command === "read" && args[0]) await read(args[0]);
  else if (command === "mirror" && args[0]) await mirror(args[0]);
  else throw new Error("usage: jira-mirror.ts guard | read <file> | mirror <file>");
} catch (error) {
  console.log(`::error title=jira mirror::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
