# Jira mirror

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 06, 09

## Question

How is approved work mirrored to Jira after merge?

The mechanism in the sandbox is the REST API called from GitHub Actions, because the Rovo MCP
server is not offered on the Free plan. Decide: which artifacts become which Jira issue types;
which merges trigger the mirror; the key that makes it an idempotent upsert; what links back
from Jira to the repository; what is kept in configuration so the same mirror can point at the
company's site; and what happens when Jira is unreachable.

## Comments

**2026-11-30, from "Agent runtime portability".**

- Jira is reached over REST by the workflow, not by an agent through MCP (ADR-0006).

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Artifacts live in the delivery repository of a run (`docs/plan.md`, `docs/epics/`,
  `docs/stories/`), code in target repositories. Identifiers (`DEP-E01`, `DEP-E01-S03`,
  `DEP-E01-S03-T2`) are stable after merge and are the upsert key. Links from Jira must be
  full URLs, as they cross repositories.

**2026-12-06, from the consistency review.**

- Superseded by [Stage orchestration](11-stage-orchestration.md): a story's code pull request
  on a target is found by its branch `aidlc/code/<story>` in that target repository, not
  `feat/DEP-E01-S03-<target>`.
- Superseded by [Review issue in Jira](32-review-issue-in-jira.md): Review issues carry
  `aidlc-run-<run>` too, and no Artifact identifier. The mirror's run query and its sweep for
  removed Artifacts cover only the issue types it maps (Epic, Story, Sub-task), so a Review
  issue never gets `aidlc-removed`.

**2026-12-06, from the consistency review, on the product's Jira account.**

- Superseded by [Jira approval path and trust](33-jira-approval-path-and-trust.md) (ADR-0015):
  the Jira token is a secret of two environments, `jira` and `gate`, not of `jira` alone.
- Superseded by [Review issue in Jira](32-review-issue-in-jira.md) and
  [Jira approval path and trust](33-jira-approval-path-and-trust.md): the account also moves
  issues, comments, attaches files and deletes its own attachments, and it is in the group
  `aidlc-product`. So it needs Browse, Create, Edit, Link, Transition issues, Add comments,
  Create attachments and Delete own attachments, and still no Delete issues.
- "Agents do not call Jira" comes from "Agent runtime portability". ADR-0006 only says that
  agents use no MCP servers.

## Answer

The Jira mirror is a full-state reconciliation run by the workflow in the home repository. It
starts only from events: a push to `main` of a delivery repository, or a merged code pull
request. It reads approved work from GitHub and upserts it into Jira by identifier. GitHub is
the only source of truth; Jira never approves anything and nothing flows back. The glossary
gains **Jira mirror**. No new ADR: ADR-0001 already makes Jira a mirror, and the choices below
are cheap to change.

The developer stated a standing rule during this session: **the product never polls**. Every
reaction starts from an event; a scheduled scan counts as polling. It is added to the map's
Notes.

**What becomes what**

| Artifact | Jira issue | Parent |
| --- | --- | --- |
| epic `DEP-E01` | Epic (level 1) | none |
| story `DEP-E01-S03` | Story (level 0) | the epic |
| task `DEP-E01-S03-T2` | Sub-task (level -1) | the story |
| Plan, architecture decision, contract, design proposal, code | no issue | links only (below) |

- Our **Task** maps to Jira's *Sub-task* type, not to Jira's *Task* type. The mapping is
  written out in configuration by issue type ID, because level 0 holds Story, Task and Bug.
- Epics are mirrored when the Planning gate merges, including those not chosen for the
  vertical slice: they stay in To Do.

**Upsert key**

- The artifact identifier, as the label `aidlc-DEP-E01-S03`, is the lookup key. Labels are
  searchable by exact match on every plan ("Provision the Jira Cloud Free site").
- A second label per run, `aidlc-run-DEP`, lets one JQL query fetch every issue of a run.
- The entity property `aidlc` holds the identifier, the delivery repository and the source
  commit SHA. It is a guard, not a key, since it cannot be searched without an app.
- The repository never stores Jira keys. Writing them back into front matter would need a
  pull request through a gate.
- Accepted risk: if someone removes the label by hand, the next reconciliation creates a
  duplicate.

**Where it runs and what starts it**

- It runs only in the home repository, in a `jira` environment that admits only `main`. The
  Jira email and token live there and nowhere else. This follows the provisioning pattern of
  ADR-0008.
- It is started by a `repository_dispatch` to the home repository, sent with the agent App's
  token:
  - by the delivery repository's stub on every push to `main`;
  - by a target repository's stub when a code pull request is merged.
- The payload is not trusted. It names only the delivery repository to reconcile. The job
  checks that it is a delivery repository of the organization, then reads everything again
  from `main` of that repository and from the target repositories its manifest lists.
- Every run reconciles the whole state of the run (all epics, stories and tasks), not a diff.
  A run has a few dozen issues, well under the rate limits (20 writes per 2 seconds per
  issue, 50 to 100 requests per second per endpoint).
- One run at a time per delivery repository (`concurrency` with `cancel-in-progress: false`).
  Searches use `reconcileIssues` so that issues created by the previous run are found.
- A `workflow_dispatch` input runs a **dry run**: it prints the calls it would make and
  writes nothing.
- No cron. Recovery after a failure is the next event, which reconciles everything, or a
  manual re-run of the failed run.

**Fields: who owns what**

- The mirror writes only:
  - the summary, `DEP-E01-S03 <title>`;
  - a minimal description: "Mirrored from <URL>. Change it by pull request.";
  - `parent`, its own labels, the required fields' defaults and the move to Done.
- It never touches sprints, assignees, story points, comments or other labels, so people can
  plan sprints in Jira.
- Edits made in Jira to the mirror's fields are overwritten at the next reconciliation.
- The artifact's body is not copied: it would need a Markdown to ADF conversion. Cut for
  speed; the link is enough.

**Links back to GitHub**

Remote links with full URLs and a stable `globalId` (`aidlc:<repo>:<id>:<kind>[:<target>]`),
which makes them a native upsert.

- Every issue links its artifact file on `main` of the delivery repository and the gate pull
  request that approved it, as evidence of the approval.
- A Story also links each of its code pull requests, one per target, marked `resolved` when
  merged, and each architecture decision named in its `decisions`.
- An Epic also links its design proposal, when there is one.
- A Sub-task has no links; its `parent` is enough.
- The Plan and contracts get no links. Cut for speed.
- Code pull requests appear in Jira only once merged, because only merges start the mirror.
  This keeps the mirror to approved work.

**Status**

- Issues are created in To Do.
- A Sub-task moves to Done when its story's code pull request on its `target` is merged. The
  pull request is found by its branch, `feat/DEP-E01-S03-<target>`.
- A Story moves to Done when all its Sub-tasks are Done; an Epic when all its stories are.
- Transitions are chosen by status category (`done`), never by name.
- The mirror only moves issues to Done and never moves them back. In Progress is left to
  people: setting it automatically would need a trigger on pull request opened. Cut for
  speed.

**Removed artifacts**

An issue labelled `aidlc-run-DEP` whose identifier no longer exists on `main` (a story removed
by a later pull request through its gate) gets the label `aidlc-removed`. Its status is not
changed and it is never deleted: the company's service account will not have Delete.

**When Jira is unreachable**

- The job retries inside the run with backoff, honouring `Retry-After` on 429, then fails.
- Nothing waits on Jira: the gate loop never depends on the mirror.
- Nobody is notified in release 1. A run started by `repository_dispatch` has the App as
  actor, so GitHub emails nobody. The failed run shows in the home repository's Actions list,
  with the reason in its job summary. In the sandbox the developer is the only operator. Cut
  for speed.

**Configuration** (ADR-0010)

- Environment files (`sandbox.yaml`, `corporate.yaml`):
  - Jira `cloudId` (already there) and project key;
  - authentication mode: personal token (basic) or service account (bearer);
  - mapping of `epic`, `story` and `task` to issue type IDs (sandbox: `10000`, `10002`,
    `10001`);
  - defaults of required fields (sandbox: `customfield_10042` = Asset Accounting).
- `product.yaml`: label prefix `aidlc-`, the `globalId` scheme and which artifact kinds are
  mirrored.
- One project and one Delivery Team per environment in release 1.

**Not used**

- **GitHub for Atlassian.** It shows branches, commits and pull requests live on an issue,
  allows JQL on development status and triggers Jira Automation on GitHub events. It links
  only when the Jira key is in the branch, commit or pull request title. Getting the key into
  code pull request titles would put a Jira token in every target repository's `agent`
  environment, or make the mirror rename pull requests. Cut for speed and to keep the Jira
  token in the home repository. Remote links cover the minimum.
- **The Rovo MCP server.** It is not offered on Free, and agents do not call Jira (ADR-0006).

**Ruled out of scope:** approvals from Jira status changes. The developer asked whether
non-technical roles could later approve or reject by moving a Jira issue. That would redraw
the Gate of ADR-0001:
- an App's review does not satisfy code owners, so a status check (for example
  `jira-approval`) would replace the code-owner review for those paths, set after checking who
  made the transition in the issue's changelog;
- the issues would have to exist while pull requests are open, so the mirror would also run
  on pull request opened;
- the transport needs no extra app and no polling: a Jira Automation rule "work item
  transitioned" with "Send web request" to GitHub's `repository_dispatch`. Free limits
  Automation runs per month; the numbers are unverified.

No app is known that turns a Jira transition into a pull request approval (unverified; it would
be a research ticket of that later effort). GitHub for Atlassian works only from GitHub to
Jira.

**Redrawn on 2026-12-05.** The developer brought approvals from Jira into release 1 after this
answer. The work starts at [Gate with Jira approvals](30-gate-with-jira-approvals.md); until
it is resolved, the rest of this answer stands.

**After the redraw, 2026-12-06.** This answer stands for the mirror. Review issues for open
pull requests are written, and Jira is read back, by a separate reconciliation per pull
request, the workflow `review` of [Jira approval path and trust](33-jira-approval-path-and-trust.md).
The mirror still writes only after merges and never reads Jira.

**Portability**

- **Credentials.** The company's Jira takes a service account's scoped token or OAuth client
  credentials through the same gateway URL. It needs Browse, Create, Edit and Link on the
  project, and no Delete.
- **Schema.** Different project key, issue type IDs, required fields and defaults, statuses
  and languages. All of them are environment configuration, and transitions go by status
  category. Run a dry run first.
- **Several teams.** A per-run project key and Delivery Team, as inputs of the start-run
  dispatch, come in when several teams use the product.
- **IP allowlist.** If the company has one (Premium or Enterprise), GitHub-hosted runners
  need a static-IP runner or a per-credential exception.
- **GitHub for Atlassian.** If it is already installed, it can be turned on by putting the
  story's Jira key in code pull request titles.
- **Notification.** In the corporate environment a failed mirror run comments on the merged
  pull request that started it, or posts to a channel.
