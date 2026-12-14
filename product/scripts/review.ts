// Executor of the `review` workflow (core: core/review-issue.ts, core/artifact-pdf.ts): one
// reconciliation of a pull request with its Review issue in Jira. Run from the root of a
// checkout of the home repository, one subcommand per job:
//
//   node product/scripts/review.ts guard
//     No secret. Reads the event, names the logins admitted and what the wake names: an issue
//     key, or a repository and a pull request number.
//   node product/scripts/review.ts resolve
//     `jira`. Pairs an issue key with its pull request by the issue's label.
//   node product/scripts/review.ts read <out>
//     `agent`, with the agent App's read-only token (GH_TOKEN, APP_SLUG). Reads the pull request,
//     ends when no owning Role has holders in Jira, and writes the snapshot, the Artifacts at the
//     head commit and the images they show under <out>.
//   node product/scripts/review.ts record <snapshot>
//     `gate`, with the Proxy reviewer's token (PROXY_REVIEWER_TOKEN) and the Jira token. Reads the
//     Review issue and the pull request again and runs the eight checks: records a standing Jira
//     decision as the Proxy reviewer's review and confirms it on the issue, or comments why not
//     and moves the issue Back to review. An approval GitHub refuses because the head moved is
//     superseded: nothing is written in Jira. With DRY_RUN=true it prints what it would do.
//   node product/scripts/review.ts render <snapshot> <out>
//     No environment. Prints one PDF per Artifact with headless Chrome (CHROME, or found).
//   node product/scripts/review.ts issue <snapshot> <pdfs>
//     `jira`. Reads the Review issue and applies the writes the core computes; with
//     DRY_RUN=true it prints them and writes nothing.
//
// Every subcommand reads AIDLC_ENVIRONMENT. The Jira jobs read JIRA_API_TOKEN and, for basic
// authentication, JIRA_EMAIL. Nothing is kept between runs but what Jira and GitHub hold.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { readEnvironment, readProduct } from "./configuration.ts";
import { artifactHtml, imagePaths, imageType, pdfName } from "./core/artifact-pdf.ts";
import { decisionPlan, refusedApproval, reviewAnswer, type ChangelogEntry, type DecisionIssue, type DecisionPullRequest, type JiraComment } from "./core/jira-decision.ts";
import type { AdfDocument } from "./core/adf.ts";
import { codeOf, isCode, stageOf } from "./core/agent-work.ts";
import { ownersOfPaths, type Ownership } from "./core/ownership.ts";
import { workItemOfBranch } from "./core/revision.ts";
import {
  artifactOf,
  describeWrite,
  jiraHolders,
  lastWriters,
  orderArtifacts,
  PROPERTY_KEY,
  pullRequestLabel,
  pullRequestOfLabels,
  reviewActors,
  reviewIssueWrites,
  wakeOf,
  type Artifact,
  type IssueSnapshot,
  type PullRequestSnapshot,
  type ReviewIssueContext,
  type ReviewProperty,
  type ReviewState,
} from "./core/review-issue.ts";
import { call, github, paged, summary, unexpectedStatus } from "./github.ts";
import { jiraClient, type Jira } from "./jira.ts";
import { output, required } from "./repository.ts";

type Environment = {
  github: { organization: string; operator: string; agent_app: string };
  roles: Record<string, { team: string; jira_account_ids: string[]; proxy_reviewer: string | null }>;
  jira: {
    site: string;
    cloud_id: string;
    project_key: string;
    authentication: "basic" | "bearer";
    issue_types: { review: string | null };
    required_field_defaults?: Record<string, unknown>;
    product_account_id: string;
    review_workflow?: {
      statuses: { waiting_for_review: string; approved: string; changes_requested: string; merged: string; closed: string };
      transitions: { approve: string; request_changes: string; back_to_review: string; merge: string; close: string };
    };
  };
};

/** What `read` hands to `render` and `issue`. */
type Snapshot = {
  pullRequest: PullRequestSnapshot;
  context: Pick<ReviewIssueContext, "code" | "stage" | "owners" | "holders" | "memberships">;
};

const SNAPSHOT = "snapshot.json";
const FILES = "files";

function environment(): Environment {
  return readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]) as Environment;
}

function proxyReviewers(env: Environment): string[] {
  return Object.values(env.roles).flatMap((r) => (r.proxy_reviewer ? [r.proxy_reviewer] : []));
}

function jira(env: Environment): Jira {
  return jiraClient(env.jira.cloud_id, env.jira.authentication, required("JIRA_API_TOKEN"), process.env["JIRA_EMAIL"]);
}

// ---------------------------------------------------------------------------------------------

async function guard(): Promise<void> {
  const env = environment();
  const name = required("GITHUB_EVENT_NAME");
  const event = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8")) as { client_payload?: Record<string, unknown>; inputs?: Record<string, string> };
  const actors = reviewActors(name, { operator: env.github.operator, agentApp: env.github.agent_app, proxyReviewers: proxyReviewers(env) });
  const wake = wakeOf({ name, payload: event.client_payload ?? {}, inputs: event.inputs ?? {} }, env.github.organization, env.jira.project_key);
  if ("problem" in wake) throw new Error(wake.problem);
  output({
    actors: JSON.stringify(actors),
    issue: wake.kind === "issue" ? wake.key : "",
    repository: wake.kind === "pull-request" ? wake.repository : "",
    number: wake.kind === "pull-request" ? String(wake.number) : "",
  });
  await summary(`### \`review\` woken by \`${name}\`\n\n${wake.kind === "issue" ? `Review issue \`${wake.key}\`.` : `Pull request \`${wake.repository}#${wake.number}\`.`} Admitted: ${actors.map((a) => `\`${a}\``).join(", ")}.\n`);
}

async function resolve(): Promise<void> {
  const env = environment();
  const key = process.env["ISSUE"] ?? "";
  if (key === "") {
    output({ repository: required("REPOSITORY"), number: required("NUMBER") });
    return;
  }
  const client = jira(env);
  const answer = await client.request("GET", `${client.base}/issue/${encodeURIComponent(key)}?fields=labels,issuetype,project`);
  if (answer.status === 404) throw new Error(`${key} does not exist, or the product's account cannot see it`);
  if (answer.status !== 200) throw new Error(`GET /issue/${key} answered ${answer.status}`);
  const fields = (answer.body as { fields: { labels: string[]; issuetype: { id: string }; project: { key: string } } }).fields;
  if (fields.project.key !== env.jira.project_key || fields.issuetype.id !== env.jira.issue_types.review) {
    throw new Error(`${key} is not a Review issue of the project ${env.jira.project_key}`);
  }
  const pull = pullRequestOfLabels(fields.labels, env.github.organization);
  if (pull === null) throw new Error(`${key} carries no single aidlc-pr-<repository>-<number> label`);
  output({ repository: pull.repository, number: String(pull.number) });
  await summary(`\`${key}\` is the Review issue of \`${pull.repository}#${pull.number}\`.\n`);
}

// ---------------------------------------------------------------------------------------------

type User = { login: string; type: string } | null;

/** A file's bytes at a commit, through the blob when the contents API leaves them out (over 1 MB). */
async function fileAt(token: string, repository: string, path: string, ref: string): Promise<Buffer | null> {
  const answer = await github(token, "GET", `/repos/${repository}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`);
  if (answer.status === 404) return null;
  if (answer.status !== 200) throw new Error(`GET ${path} at ${ref.slice(0, 7)} of ${repository} answered ${answer.status}`);
  const file = answer.body as { type: string; sha: string; content?: string; encoding?: string };
  if (file.type !== "file") return null;
  if (file.encoding === "base64" && file.content) return Buffer.from(file.content, "base64");
  const blob = (await github(token, "GET", `/repos/${repository}/git/blobs/${file.sha}`)).body as { content: string };
  return Buffer.from(blob.content, "base64");
}

async function read(out: string): Promise<void> {
  const env = environment();
  const product = readProduct(".") as { approval_matrix: Record<string, Ownership> };
  const token = required("GH_TOKEN");
  const appLogin = `${required("APP_SLUG")}[bot]`;
  const repository = required("REPOSITORY");
  const number = Number(required("NUMBER"));
  if (repository.split("/")[0] !== env.github.organization) throw new Error(`${repository} is not in the organization ${env.github.organization}`);
  const stop = async (why: string) => {
    output({ go: "false", render: "false" });
    await summary(`Nothing to do for \`${repository}#${number}\`: ${why}.\n`);
  };

  const first = await github(token, "GET", `/repos/${repository}/pulls/${number}`);
  if (first.status === 404) return stop("no such pull request");
  if (first.status !== 200) throw new Error(`GET pull request #${number} of ${repository} answered ${first.status}`);
  const pr = first.body as {
    state: "open" | "closed";
    merged: boolean;
    merged_by: { login: string } | null;
    draft?: boolean;
    title: string;
    body: string | null;
    head: { ref: string; sha: string; repo: { full_name: string } | null };
  };
  // A Work item's branch, in the repository itself: a fork can name its branch like one.
  const item = pr.head.repo?.full_name === repository ? workItemOfBranch(pr.head.ref) : null;
  if (item === null) return stop(`\`${pr.head.ref}\` is not a Work item's branch of the repository`);

  const base = `/repos/${repository}`;
  const files = await paged<{ filename: string; previous_filename?: string; status: string }>(token, `${base}/pulls/${number}/files`);
  const paths = [...new Set(files.flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename])))];
  const kind = isCode(item) ? await targetKind(token, repository) : "delivery";
  const owners = ownersOfPaths(paths, product.approval_matrix[kind]!);
  const holders = jiraHolders(owners, env.roles);
  if (holders.length === 0) return stop(`no owner of it (${owners.join(", ")}) has holders in Jira`);

  const [reviews, lineComments, comments] = await Promise.all([
    paged<{ id: number; user: User; state: string; body: string | null; commit_id: string }>(token, `${base}/pulls/${number}/reviews`),
    paged<{ id: number; pull_request_review_id: number | null; path: string; line: number | null; body: string }>(token, `${base}/pulls/${number}/comments`),
    paged<{ id: number; user: User; body: string | null }>(token, `${base}/issues/${number}/comments`),
  ]);

  // The owning Roles each reviewer acts as.
  const memberships: Record<string, string[]> = {};
  for (const login of new Set(reviews.filter((r) => r.user && r.user.type !== "Bot").map((r) => r.user!.login))) {
    memberships[login] = [];
    for (const role of owners) {
      const team = env.roles[role]?.team;
      if (!team) continue;
      const answer = await github(token, "GET", `/orgs/${env.github.organization}/teams/${team}/memberships/${encodeURIComponent(login)}`);
      if (answer.status === 200 && (answer.body as { state?: string }).state === "active") memberships[login]!.push(role);
      else if (answer.status !== 404) throw new Error(`reading the membership of ${login} in the team ${team} answered ${answer.status}`);
    }
  }

  // The Artifacts at the head commit, with the images they show.
  const artifacts: Artifact[] = [];
  const save = (path: string, bytes: Buffer) => {
    const target = join(out, FILES, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  };
  for (const file of files.filter((f) => f.status !== "removed" && f.filename.endsWith(".md"))) {
    const bytes = await fileAt(token, repository, file.filename, pr.head.sha);
    if (bytes === null) continue;
    const artifact = artifactOf(file.filename, bytes.toString("utf8"));
    if (artifact === null) continue;
    artifacts.push(artifact);
    save(file.filename, bytes);
    for (const image of imagePaths(bytes.toString("utf8"), file.filename)) {
      const picture = await fileAt(token, repository, image, pr.head.sha);
      if (picture !== null) save(image, picture);
    }
  }

  const snapshot: Snapshot = {
    pullRequest: {
      repository,
      number,
      title: pr.title,
      state: pr.state,
      merged: pr.merged,
      mergedBy: pr.merged_by?.login ?? null,
      draft: pr.draft === true,
      headRef: pr.head.ref,
      headSha: pr.head.sha,
      body: pr.body ?? "",
      reviews: reviews.map((r) => ({ id: r.id, login: r.user?.login ?? "", userType: r.user?.type ?? "", state: r.state as ReviewState, body: r.body ?? "", commitId: r.commit_id ?? "" })),
      lineComments: lineComments.map((c) => ({ id: c.id, reviewId: c.pull_request_review_id, path: c.path, line: c.line, body: c.body })),
      comments: comments.filter((c) => c.user?.login === appLogin).map((c) => ({ id: c.id, login: c.user?.login ?? "", userType: c.user?.type ?? "", body: c.body ?? "" })),
      artifacts: orderArtifacts(artifacts),
    },
    context: { code: await runCode(token, repository, item), stage: isCode(item) ? "Code" : stageOf(item, null).name, owners, holders, memberships },
  };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, SNAPSHOT), JSON.stringify(snapshot, null, 2));
  const open = pr.state === "open" && pr.draft !== true;
  output({ go: "true", render: String(open && artifacts.length > 0) });
  await summary(
    `\`${repository}#${number}\` (\`${pr.head.ref}\` at \`${pr.head.sha.slice(0, 7)}\`, ${pr.merged ? "merged" : pr.state}${pr.draft ? ", draft" : ""}): owners ${owners.join(", ")}; decided in Jira by ${holders.map((h) => h.role).join(", ")}; ${artifacts.length} Artifacts.\n`,
  );
}

/** A Target's kind, from the CI overlay that provisioning wrote and that never changes. */
async function targetKind(token: string, repository: string): Promise<"service" | "app"> {
  const text = (await fileAt(token, repository, ".github/workflows/checks.yml", "main"))?.toString("utf8") ?? "";
  const kind = text.match(/^\s*kind:\s*(service|app)\s*$/m)?.[1];
  if (kind !== "service" && kind !== "app") throw new Error(`${repository} names no kind in .github/workflows/checks.yml`);
  return kind;
}

/** The Bounded context code: from the branch, else from the specification index of the Delivery repository. */
async function runCode(token: string, repository: string, item: NonNullable<ReturnType<typeof workItemOfBranch>>): Promise<string> {
  try {
    return codeOf(item);
  } catch {
    const index = (await fileAt(token, repository, "docs/specification.index.md", "main"))?.toString("utf8") ?? "";
    const code = index.match(/^---\r?\n[\s\S]*?^code:\s*["']?([A-Z][A-Z0-9]*)["']?\s*$/m)?.[1];
    if (!code) throw new Error(`the Bounded context code of ${repository} cannot be read`);
    return code;
  }
}

// ---------------------------------------------------------------------------------------------

type RecordIssue = {
  key: string;
  fields: {
    status: { id: string };
    labels: string[];
    issuetype: { id: string };
    project: { key: string };
    created: string;
    creator: { accountId: string };
    description: AdfDocument | null;
    attachment: Array<{ id: string; filename: string; author: { accountId: string } }>;
  };
};

/** The whole changelog of an issue, with each item's field id and the ids it moved between. */
async function changelogOf(client: Jira, key: string): Promise<ChangelogEntry[]> {
  const entries: ChangelogEntry[] = [];
  for (let startAt = 0; ; ) {
    const page = (await client.call("GET", `/issue/${key}/changelog?startAt=${startAt}&maxResults=100`)) as {
      values: Array<{
        id: string;
        created: string;
        author?: { accountId: string; displayName?: string };
        items: Array<{ field: string; fieldId?: string; from: string | null; to: string | null; fromString: string | null; toString: string | null }>;
      }>;
      isLast: boolean;
    };
    for (const entry of page.values) {
      entries.push({
        id: entry.id,
        created: entry.created,
        authorAccountId: entry.author?.accountId ?? "",
        authorName: entry.author?.displayName ?? "an unknown Jira account",
        items: entry.items.map((i) => ({ field: i.fieldId ?? i.field, from: i.from, to: i.to, fromName: i.fromString, toName: i.toString })),
      });
    }
    if (page.isLast || page.values.length === 0) break;
    startAt += page.values.length;
  }
  return entries;
}

async function commentsOf(client: Jira, key: string): Promise<JiraComment[]> {
  const comments: JiraComment[] = [];
  for (let startAt = 0; ; ) {
    const page = (await client.call("GET", `/issue/${key}/comment?orderBy=created&startAt=${startAt}&maxResults=100`)) as {
      comments: Array<{ id: string; created: string; author?: { accountId: string }; updateAuthor?: { accountId: string }; body: unknown }>;
      total: number;
    };
    for (const c of page.comments) {
      comments.push({ id: c.id, created: c.created, authorAccountId: c.author?.accountId ?? "", updateAuthorAccountId: c.updateAuthor?.accountId ?? "", body: c.body });
    }
    startAt += page.comments.length;
    if (page.comments.length === 0 || startAt >= page.total) break;
  }
  return comments;
}

async function record(snapshotDir: string): Promise<void> {
  const env = environment();
  const flow = env.jira.review_workflow;
  if (!flow || env.jira.issue_types.review === null) throw new Error("the environment file records no Review workflow: run product/scripts/jira-site.ts apply");
  const snapshot = JSON.parse(readFileSync(join(snapshotDir, SNAPSHOT), "utf8")) as Snapshot;
  const { repository, number } = snapshot.pullRequest;
  const client = jira(env);
  const label = pullRequestLabel(repository, number);
  const jql = `project = "${env.jira.project_key}" AND issuetype = ${env.jira.issue_types.review} AND labels = "${label}" ORDER BY created ASC`;
  // The search only finds the key: it can lag behind a write, so the fields are read from the issue.
  const hit = ((await client.call("POST", "/search/jql", { jql, fields: ["labels"], maxResults: 1 })) as { issues: Array<{ key: string }> }).issues[0];
  const fields = ["status", "labels", "issuetype", "project", "created", "creator", "description", "attachment"];
  const found = hit ? ((await client.call("GET", `/issue/${hit.key}?fields=${fields.join(",")}`)) as RecordIssue) : undefined;
  if (!found) {
    await summary(`No Review issue carries \`${label}\`: no Jira decision to record.\n`);
    return;
  }
  const site = `https://${env.jira.site}/browse/${found.key}`;
  const statuses = flow.statuses;
  if (found.fields.status.id !== statuses.approved && found.fields.status.id !== statuses.changes_requested) {
    await summary(`[${found.key}](${site}) holds no decision: nothing to record.\n`);
    return;
  }
  const [changelog, comments] = await Promise.all([changelogOf(client, found.key), commentsOf(client, found.key)]);
  const issue: DecisionIssue = {
    key: found.key,
    projectKey: found.fields.project.key,
    issueTypeId: found.fields.issuetype.id,
    statusId: found.fields.status.id,
    created: found.fields.created,
    creatorAccountId: found.fields.creator.accountId,
    labels: found.fields.labels,
    description: found.fields.description,
    attachments: found.fields.attachment.map((a) => ({ id: a.id, filename: a.filename, authorAccountId: a.author.accountId })),
    changelog,
    comments,
  };

  // The pull request, read again just before deciding, with the token that records.
  const token = required("PROXY_REVIEWER_TOKEN");
  const pr = (await call(token, "GET", `/repos/${repository}/pulls/${number}`)) as {
    state: "open" | "closed";
    user: { login: string } | null;
    head: { ref: string; sha: string; repo: { full_name: string } | null };
  };
  const reviews = await paged<{ id: number; user: { login: string } | null; body: string | null }>(token, `/repos/${repository}/pulls/${number}/reviews`);
  const pullRequest: DecisionPullRequest = {
    repository,
    number,
    state: pr.state,
    author: pr.user?.login ?? "",
    headRef: pr.head.ref,
    headRepository: pr.head.repo?.full_name ?? null,
    headSha: pr.head.sha,
    reviews: reviews.map((r) => ({ id: r.id, login: r.user?.login ?? "", body: r.body ?? "" })),
  };
  const plan = decisionPlan(issue, pullRequest, {
    code: snapshot.context.code,
    owners: snapshot.context.owners,
    roles: env.roles,
    appLogin: `${env.github.agent_app}[bot]`,
    readHead: snapshot.pullRequest.headSha,
    jira: {
      projectKey: env.jira.project_key,
      reviewIssueTypeId: env.jira.issue_types.review,
      productAccountId: env.jira.product_account_id,
      statuses: { waitingForReview: statuses.waiting_for_review, approved: statuses.approved, changesRequested: statuses.changes_requested },
      backToReview: flow.transitions.back_to_review,
    },
  });
  const dry = process.env["DRY_RUN"] === "true";
  if (plan.kind === "none") {
    await summary(`[${found.key}](${site}): ${plan.why}. Nothing written.\n`);
    return;
  }
  if (plan.kind === "refuse") {
    // The move first: if it fails, the next wake finds the decision again and no comment is repeated.
    if (!dry) {
      await client.call("POST", `/issue/${found.key}/transitions`, { transition: { id: plan.transition } }, [204]);
      await client.call("POST", `/issue/${found.key}/comment`, { body: plan.comment }, [201]);
    }
    await summary(`${dry ? "Dry run, nothing written. " : ""}[${found.key}](${site}): check ${plan.check} failed, so the decision is not recorded. ${plan.reason} ${dry ? "It would comment that and move the issue" : "Commented that and moved the issue"} Back to review.\n`);
    return;
  }
  // The token must be the Proxy reviewer of the Role the decision is for: one approval counts
  // for every team its author is in (ADR-0014).
  const login = ((await call(token, "GET", "/user")) as { login: string }).login;
  if (login !== plan.proxyReviewer) throw new Error(`the token of the gate environment is ${login}'s, not the Proxy reviewer ${plan.proxyReviewer} of ${plan.role}`);
  // A confirmation that fails after the review is not tried again: check 7 then finds the review.
  if (!dry) {
    const path = `/repos/${repository}/pulls/${number}/reviews`;
    const sent = await github(token, "POST", path, { commit_id: plan.commitId, event: plan.event, body: plan.body });
    // A refusal is told by the head read again: the ruleset refuses an approval for a superseded commit.
    const headAgain = refusedApproval(plan, sent.status) ? ((await call(token, "GET", `/repos/${repository}/pulls/${number}`)) as { head: { sha: string } }).head.sha : null;
    const answer = reviewAnswer(plan, sent.status, headAgain);
    if (answer.kind === "failed") throw unexpectedStatus("POST", path, sent);
    if (answer.kind === "superseded") {
      // Nothing in Jira: the wake of that push refuses the decision by check 6 and comments once.
      await summary(`[${found.key}](${site}): GitHub refused the approval by \`${plan.proxyReviewer}\` on \`${repository}#${number}\`: ${answer.why}. Nothing written in Jira.\n`);
      return;
    }
    await client.call("POST", `/issue/${found.key}/comment`, { body: plan.confirmation }, [201]);
  }
  await summary(
    `${dry ? "Dry run, nothing written. " : ""}[${found.key}](${site}): the Jira decision (changelog entry ${plan.entry}) passed the eight checks. ${dry ? "It would record" : "Recorded"} ${plan.event === "APPROVE" ? "an approval" : "a Request changes"} by \`${plan.proxyReviewer}\` on \`${repository}#${number}\` at \`${plan.commitId.slice(0, 7)}\`, and the confirmation on the issue.\n\n${plan.body.replace(/^/gm, "> ")}\n`,
  );
}

// ---------------------------------------------------------------------------------------------

function chrome(): string {
  const named = process.env["CHROME"];
  if (named) return named;
  const candidates = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  for (const candidate of candidates) {
    try {
      if (candidate.startsWith("/") ? existsSync(candidate) : execFileSync("which", [candidate], { stdio: "pipe" }).length > 0) return candidate;
    } catch {
      // Not there: try the next.
    }
  }
  throw new Error("no Chrome found: set CHROME");
}

async function render(snapshotDir: string, out: string): Promise<void> {
  const snapshot = JSON.parse(readFileSync(join(snapshotDir, SNAPSHOT), "utf8")) as Snapshot;
  const pr = snapshot.pullRequest;
  mkdirSync(out, { recursive: true });
  const pages = mkdtempSync(join(tmpdir(), "review-pages-"));
  const browser = chrome();
  for (const artifact of pr.artifacts) {
    const markdown = readFileSync(join(snapshotDir, FILES, artifact.path), "utf8");
    const images: Record<string, string> = {};
    for (const image of imagePaths(markdown, artifact.path)) {
      const file = join(snapshotDir, FILES, image);
      if (existsSync(file)) images[image] = `data:${imageType(image)};base64,${readFileSync(file).toString("base64")}`;
    }
    const page = join(pages, `${artifact.id}.html`);
    writeFileSync(page, artifactHtml({ markdown, path: artifact.path, repository: pr.repository, commit: pr.headSha, images }));
    const pdf = join(out, pdfName(artifact.id, pr.headSha));
    // The page allows no script and no fetch (its Content Security Policy), and the job holds no
    // secret; the runner's user namespaces do not allow Chrome's own sandbox. A profile of its
    // own keeps a Chrome already running from taking the call.
    execFileSync(
      browser,
      ["--headless", "--disable-gpu", "--no-sandbox", `--user-data-dir=${join(pages, "profile")}`, "--no-pdf-header-footer", `--print-to-pdf=${pdf}`, `file://${page}`],
      { stdio: "pipe", timeout: 120_000 },
    );
    if (!existsSync(pdf)) throw new Error(`Chrome printed no ${pdfName(artifact.id, pr.headSha)}`);
  }
  await summary(`Rendered ${pr.artifacts.length} PDF files at \`${pr.headSha.slice(0, 7)}\`: ${pr.artifacts.map((a) => `\`${pdfName(a.id, pr.headSha)}\``).join(", ")}.\n`);
}

// ---------------------------------------------------------------------------------------------

type JiraIssue = {
  key: string;
  fields: {
    status: { id: string };
    summary: string;
    labels: string[];
    created: string;
    creator: { accountId: string };
    attachment: Array<{ id: string; filename: string; author: { accountId: string } }>;
  };
};

async function issueSnapshot(client: Jira, env: Environment, label: string): Promise<IssueSnapshot | null> {
  const jql = `project = "${env.jira.project_key}" AND issuetype = ${env.jira.issue_types.review} AND labels = "${label}" ORDER BY created ASC`;
  // The search only finds the key: it can lag behind a write (`record`'s Back to review, just
  // before), so the fields are read from the issue.
  const hit = ((await client.call("POST", "/search/jql", { jql, fields: ["labels"], maxResults: 1 })) as { issues: Array<{ key: string }> }).issues[0];
  if (!hit) return null;
  const issue = (await client.call("GET", `/issue/${hit.key}?fields=status,summary,labels,created,creator,attachment`)) as JiraIssue;
  const property = await client.request("GET", `${client.base}/issue/${issue.key}/properties/${PROPERTY_KEY}`);
  if (property.status !== 200 && property.status !== 404) throw new Error(`GET the property of ${issue.key} answered ${property.status}`);
  const changelog: Array<{ created: string; authorAccountId: string; fields: string[] }> = [];
  for (let startAt = 0; ; ) {
    const page = (await client.call("GET", `/issue/${issue.key}/changelog?startAt=${startAt}&maxResults=100`)) as {
      values: Array<{ created: string; author?: { accountId: string }; items: Array<{ field: string; fieldId?: string }> }>;
      isLast: boolean;
    };
    for (const entry of page.values) changelog.push({ created: entry.created, authorAccountId: entry.author?.accountId ?? "", fields: entry.items.map((i) => i.fieldId ?? i.field) });
    if (page.isLast || page.values.length === 0) break;
    startAt += page.values.length;
  }
  return {
    key: issue.key,
    statusId: issue.fields.status.id,
    summary: issue.fields.summary,
    labels: issue.fields.labels,
    attachments: issue.fields.attachment.map((a) => ({ id: a.id, filename: a.filename, authorAccountId: a.author.accountId })),
    property: property.status === 200 ? ((property.body as { value: ReviewProperty }).value ?? null) : null,
    lastWriters: lastWriters(issue.fields.creator.accountId, changelog),
  };
}

async function issue(snapshotDir: string, pdfDir: string): Promise<void> {
  const env = environment();
  const flow = env.jira.review_workflow;
  if (!flow || env.jira.issue_types.review === null) throw new Error("the environment file records no Review workflow: run product/scripts/jira-site.ts apply");
  const snapshot = JSON.parse(readFileSync(join(snapshotDir, SNAPSHOT), "utf8")) as Snapshot;
  const pr = snapshot.pullRequest;
  const context: ReviewIssueContext = {
    ...snapshot.context,
    appLogin: `${env.github.agent_app}[bot]`,
    operator: env.github.operator,
    proxyReviewers: proxyReviewers(env),
    jira: {
      projectKey: env.jira.project_key,
      reviewIssueTypeId: env.jira.issue_types.review,
      productAccountId: env.jira.product_account_id,
      requiredFieldDefaults: env.jira.required_field_defaults ?? {},
      statuses: {
        waitingForReview: flow.statuses.waiting_for_review,
        approved: flow.statuses.approved,
        changesRequested: flow.statuses.changes_requested,
        merged: flow.statuses.merged,
        closed: flow.statuses.closed,
      },
      transitions: { backToReview: flow.transitions.back_to_review, merge: flow.transitions.merge, close: flow.transitions.close },
    },
  };
  const client = jira(env);
  const current = await issueSnapshot(client, env, pullRequestLabel(pr.repository, pr.number));
  const writes = reviewIssueWrites(pr, current, context);
  let key = current?.key ?? "";
  if (process.env["DRY_RUN"] === "true") {
    await summary(`Dry run, nothing written. For ${key === "" ? "a new Review issue" : `\`${key}\``}:\n\n${writes.map((w) => `- ${describeWrite(w)}`).join("\n") || "- nothing"}\n`);
    return;
  }
  for (const write of writes) {
    switch (write.kind) {
      case "create":
        key = ((await client.call("POST", "/issue", { fields: write.fields }, [201])) as { key: string }).key;
        break;
      case "edit":
        await client.call("PUT", `/issue/${key}`, { fields: write.fields }, [204]);
        break;
      case "attach":
        await client.attach(
          key,
          write.files.map((name) => ({ name, bytes: readFileSync(join(pdfDir, name)), type: "application/pdf" })),
        );
        break;
      case "remove-attachment":
        await client.call("DELETE", `/attachment/${write.id}`, undefined, [204]);
        break;
      case "comment":
        await client.call("POST", `/issue/${key}/comment`, { body: write.body }, [201]);
        break;
      case "transition":
        await client.call("POST", `/issue/${key}/transitions`, { transition: { id: write.id } }, [204]);
        break;
      case "property":
        await client.call("PUT", `/issue/${key}/properties/${PROPERTY_KEY}`, write.value, [200, 201]);
        break;
    }
  }
  const site = `https://${env.jira.site}/browse/${key}`;
  await summary(
    writes.length === 0
      ? `${key === "" ? "No Review issue, and none to create" : `[${key}](${site}) is in line with the pull request`}: nothing written.\n`
      : `[${key}](${site}):\n\n${writes.map((w) => `- ${describeWrite(w)}`).join("\n")}\n`,
  );
}

// ---------------------------------------------------------------------------------------------

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "guard") await guard();
  else if (command === "resolve") await resolve();
  else if (command === "read" && args[0]) await read(args[0]);
  else if (command === "record" && args[0]) await record(args[0]);
  else if (command === "render" && args[0] && args[1]) await render(args[0], args[1]);
  else if (command === "issue" && args[0] && args[1]) await issue(args[0], args[1]);
  else throw new Error("usage: review.ts guard | resolve | read <out> | record <snapshot> | render <snapshot> <out> | issue <snapshot> <pdfs>");
} catch (error) {
  console.log(`::error title=review::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
