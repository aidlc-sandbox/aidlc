# Jira

Some holders of a [Role](../../GLOSSARY.md#workflow) have no GitHub account. They decide in
Jira, on a [Review issue](../../GLOSSARY.md#workflow), and the
[Proxy reviewer](../../GLOSSARY.md#workflow) records their
[Jira decision](../../GLOSSARY.md#workflow) on the pull request as an ordinary review
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)).
Jira is a second place where a decision is given; the pull request stays the only place where a
[Gate](../../GLOSSARY.md#workflow) is recorded. Nothing that comes from Jira is believed on its
own word: a transition only wakes a workflow of the home repository, which reads Jira and
GitHub again ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)).

This page says what the Jira site holds and how it gets there, what a Review issue shows, how
the `review` workflow keeps it in line with its pull request, how it records a holder's
decision there, and how the [Jira mirror](../../GLOSSARY.md#workflow) copies the approved
epics, stories and Tasks into Jira for planning.

## What the Jira site holds

```mermaid
stateDiagram-v2
  [*] --> Waiting: Create
  Waiting --> Approved: Approve (holders' group)
  Waiting --> ChangesRequested: Request changes, comment required (holders' group)
  Approved --> Waiting: Back to review (product's group)
  ChangesRequested --> Waiting: Back to review (product's group)
  Waiting --> Merged: Merge, from any status (product's group)
  Waiting --> Closed: Close, from any status (product's group)
  Waiting: Waiting for review
  ChangesRequested: Changes requested
```

- **The issue type `Review`**, in the project the environment file names, with a workflow of
  its own. Epics, stories and Sub-tasks keep the project's workflow.
- **Five statuses.** Waiting for review is the only one in To Do: the holder is asked, at
  opening and after every Revision. Approved and Changes requested are In Progress: the holder
  has spoken and waits for the merge or the Revision. Merged and Closed are Done.
- **Two kinds of transition.** The holder's two gestures, Approve and Request changes, are
  offered only to the groups of the Roles that have holders in Jira. Request changes opens a
  screen with Jira's comment box, and a validator refuses it without a comment. The other
  three, Back to review, Merge and Close, are the product's: only the group holding the
  product's Jira account is offered them, so a holder cannot close a Review issue and the
  product cannot decide one. An administrator outside the holders' groups is not offered
  Approve either.
- **The groups.** One per Role with holders in Jira, holding the Jira account ids that
  `roles.<role>.jira_account_ids` lists, and one holding the product's account. A group is
  only the guard on the Jira side: ADR-0015 counts a decision only when its author is also
  listed in the environment file, so editing a group in Jira grants nothing on GitHub.

The names, ids and accounts are on the [reference page](reference.md#environments), under
`jira.*`.

## How it gets there

A script, `product/scripts/jira-site.ts`, makes all of the above from the environment file
that `AIDLC_ENVIRONMENT` names. Someone with Administer Jira runs it by hand: no workflow holds
a token that can change Jira's configuration.

- `plan` prints what differs between the site and the environment file and changes nothing.
- `apply` works in rounds. Each round compares a fresh snapshot of the site with what it should
  hold and applies only the missing steps whose ids are already known: the groups, the screen
  and the issue type first, then the members, the issue type scheme and the workflow, then the
  mapping of the workflow to `Review` in the project's workflow scheme. A workflow that exists
  but differs is updated in place, and the script names each difference. When a round finds
  nothing to do, it writes the ids it found into the environment file, which is committed.
- Running it again changes nothing. It never deletes: a group member that the environment file
  does not list is reported and left alone.

The core that compares the snapshot with the environment file is tested without Jira
([Testing](testing.md)).

## What is made by hand

The Automation rule that wakes the `review` workflow and its token are made by hand, from the
[Jira checklist](../../product/config/environments/jira-checklist.md) next to the environment
file:

- the rule fires when a Review issue enters Approved or Changes requested, and sends a
  `workflow_dispatch` of `review` to the home repository with the issue key and nothing else;
- its token, in a hidden header, belongs to the Proxy reviewer's machine account and can only
  run workflows of the home repository; the token that can approve lives elsewhere, alone
  (ADR-0015);
- the rule's owner is the operator, who gets Jira's email whenever the call fails. Jira never
  retries a failed call; the next event on the same pull request picks the decision up.

The checklist ends with a live test of that email.

## The Review issue

A pull request gets a Review issue when one of its owning Roles, by the
[Approval matrix](reference.md#approval-matrix), has holders in Jira
(`roles.<role>.jira_account_ids` on the [reference page](reference.md#environments)). One issue
per pull request, of the type `Review`, in the project the environment file names:

- **Labels** `aidlc-pr-<repository>-<number>`, which pairs the issue with its pull request, and
  `aidlc-run-<code>`.
- **Assignee** the first holder of the first such Role; **reporter** the product's Jira account,
  which creates it. Jira's own notification scheme emails the holder; the product sends no
  email of its own.
- **Summary** `Review: <code> <Stage>, <what it carries>`, for example
  `Review: DEP Planning, the Plan and 8 epics`.
- **Description**: an info panel that says what to decide and as which Role (with what the
  body's "What each owner checks" asks of it), who else decides on GitHub, which commit the
  issue shows and that a decision counts only for it, how to answer, and that a confirmation
  comment follows when the decision is recorded. Then a table of the Artifacts with their PDF
  files, the Agent's summary ("What is proposed" of the pull request body) and its Open
  questions.
- **Attachments**: one PDF per Artifact the pull request changes, named `<id>_<commit>.pdf`.
  An Artifact is a Markdown file whose front matter names its `id`; a design proposal's PDF
  embeds the screens it shows.

What a holder decides on never depends on a link to a repository
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)):
the description, the comments and the PDFs keep a link's text and drop its target. The issue
never links the Jira mirror's issues either.

What it shows over the life of the pull request:

| On GitHub | On the Review issue |
| --- | --- |
| opened, or marked ready for review | created, with its PDFs; a draft gets none until it is ready |
| a push | the new PDFs, then the description at the new commit; the earlier PDFs removed; an issue in Approved or Changes requested moves Back to review |
| a Revision's reply | a comment: what the Agent says it changed, without the Agent record |
| a review by another owner | a comment: who, as which Role, at which commit, the review's text and its line comments |
| the agent App's "Work item stopped" comment | a comment with the cause; the ways on are for the operator |
| merged, or closed without a merge | a comment, then Merge or Close |

Reviews by the Proxy reviewer are not told again: they are Jira decisions already. Reviews by
someone who owns no part of the pull request are left out, as a Revision leaves them out.

## The `review` workflow

`.github/workflows/review.yml`, in the home repository, runs one reconciliation of one pull
request per wake. It is woken by the stubs' repository dispatches
([Repositories](repositories.md#repository-dispatches)), by the Jira rule with the issue key
alone, and by hand with an issue key, or a repository and a pull request number. It keeps no
state ([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)):
every wake reads the pull request and the issue again and writes only what differs, so a lost
event is recovered by the next one and a second run writes nothing.

```mermaid
flowchart LR
  guard["guard<br>no secret"] --> resolve["resolve<br>jira"] --> read["read<br>agent, read-only token"] --> record["record<br>gate"] --> render["render<br>no environment"] --> issue["issue<br>jira"]
```

- **`guard`** holds no secret. It admits the agent App for a repository dispatch, and the
  Proxy reviewers (the Jira rule's token) and the operator for a workflow dispatch
  ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)), and reads what the
  wake names. No other workflow of the home repository admits a Proxy reviewer, except the
  reusable workflow `aidlc` for the review that records a decision.
- **`resolve`** (`jira`) pairs an issue key with its pull request by the issue's label, after
  checking that it is a Review issue of the project.
- **`read`** (`agent`) reads the pull request with the agent App's read-only token, because the
  `jira` environment holds no GitHub credential. It ends the run when the pull request is not a
  Work item's or no owning Role has holders in Jira. Otherwise it hands on the pull request, the
  Artifacts at the head commit and the images they show.
- **`record`** (`gate`) records a standing Jira decision on the pull request, as the next
  section says. It is the one job that holds the Proxy reviewer's token, and a check of the
  repository refuses that token, or the `gate` environment, anywhere else.
- **`render`** holds no secret and no environment. It renders each Artifact's Markdown with the
  `marked` library into one HTML page and prints it with headless Chrome. The page's Content
  Security Policy forbids scripts and every fetch, since the Markdown was written by an Agent.
- **`issue`** (`jira`) reads the Review issue (status, attachments, its entity property and its
  changelog) and applies what the core computes. With `DRY_RUN=true` it prints the writes and
  makes none.

The jobs after `resolve` share one queue per pull request, so a decision is recorded before
the issue is brought in line, and never twice. No job runs an Agent. `render` and `issue` run
whatever `record` did: the issue is kept in line even when a decision cannot be recorded.

What the issue already shows is kept on the issue, in its entity property `aidlc-review`: the
commit, a digest of the description written, and the reviews and comments already told. A
summary, description or labels last written by another account, by Jira's changelog, are
written again.

The core (`product/scripts/core/review-issue.ts`, with `adf.ts` for Jira's document format and
`artifact-pdf.ts` for the PDF pages) is tested without GitHub or Jira ([Testing](testing.md)).

## How a decision is recorded

```mermaid
sequenceDiagram
  actor Holder as Holder in Jira
  participant Jira
  participant Home as Home repository, review
  participant PR as Pull request
  participant Stub as Run repository stub
  Holder->>Jira: Approve, or Request changes with a comment
  Jira->>Home: the rule's workflow_dispatch, the issue key alone
  Home->>Home: guard: a Proxy reviewer or the operator dispatched it
  Home->>Jira: resolve: the issue's label names the pull request
  Home->>PR: read: owners, holders in Jira, Artifacts
  Note over Home: record, in the gate environment, in the queue of the pull request
  Home->>Jira: the issue, its changelog and its comments
  Home->>PR: the head, the author and the reviews
  alt check 7 or check 1 fails, or the head moved since read
    Home-->>Home: nothing
  else another check fails
    Home->>Jira: Back to review, then a comment with the reason
  else the eight checks pass
    Home->>PR: a review by the Proxy reviewer, at the commit shown
    Home->>Jira: a confirmation comment
  end
  Home->>Jira: issue: the Review issue in line
  opt Request changes was recorded
    PR->>Stub: pull_request_review by the Proxy reviewer
    Stub->>Home: aidlc: a Revision, as for any review
    Note over PR,Jira: its push and its reply wake review: new PDFs, the reply, Back to review
  end
```

A holder decides with the issue's status: Approved or Changes requested. Jira tells GitHub
nothing but the issue key; whatever woke `review`, `record` reads the decision from the issue's
changelog, the last move of its status, and records it only when the eight checks pass, in
this order:

1. the issue is of the type `Review`, in the project the environment file names;
2. its summary, description and labels were last written by the product's account, by the
   changelog, every PDF file the description names was attached by it and by nobody else, and
   since the issue last entered Waiting for review no other account changed any of them, even
   if the product wrote them again since;
3. its labels name an open pull request of the agent App, on a Work item's branch of that
   repository, of the Run its other label names;
4. the author of the last move is listed in `roles.<role>.jira_account_ids` for a Role that
   owns paths the pull request changes, and that Role has a Proxy reviewer;
5. the issue is still in the status that move put it in;
6. the commit the description shows is the head of the pull request;
7. no review by a Proxy reviewer ends with that changelog entry's id;
8. a Request changes has text.

Check 7 is read first: a decision already recorded is left alone whatever happened since, a
Revision's push or a merge, and a second wake for it writes nothing. A pull request whose head
moved since `read` is left to the wake of that push, since its owners were read at the earlier
commit. Check 1 writes nothing
either, since an issue of another type has no Back to review. When any other check fails,
`record` moves the issue Back to review, then comments the reason: the holder decides again on
what the issue now shows, and writes again what still matters, since comments travel only from
the issue's last entry into Waiting for review. A decision on a superseded commit is the common case (check 6):
the comment names the commit decided on and the new one.

The commit shown and the PDF files named are read from the description, which check 2 proves
the product wrote, never from the issue's entity property, which any Jira user can change
without a changelog entry; and only from the product's own parts of it, the "Which version."
paragraph of the info panel and the last column of the table of Artifacts, never from the
Agent's text. Every field `record` and `issue` decide on is read from the issue itself: Jira's
search can lag behind a write, so it only finds the issue's key. Who holds a Role is read from the environment file only: the token
in the `gate` environment cannot read Jira's groups, and the group is the guard Jira applies
when it offers Approve and Request changes. So a holder must be in both, and changing Jira alone
grants nothing ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)).

When the checks pass, the Proxy reviewer of the holder's Role submits an approving or a
"Request changes" review with `commit_id` set to the commit shown. Its body is the record
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)):

- a bold line: the decision, who took it by their Jira name, as which Role, on which Review
  issue, when, and for which commit;
- every comment the holder wrote on the issue since it last entered Waiting for review, as a
  quote, approvals included, so that answers to Open questions reach the Agent. A comment that
  someone else edited since is not the holder's word: it is left out and counted, and a
  Request changes left with no text is refused (check 8);
- how many pictures or files those comments show, which stay in Jira;
- the changelog entry's id, the mark check 7 reads.

It never shows an email address, and an `@` in it mentions nobody on GitHub. Then the issue gets
a confirmation comment; a holder who sees none knows the path failed, since Jira shows the issue
as decided either way. A confirmation that fails after the review is not tried again: the next
wake finds the review and writes nothing.

Between check 6 and the review a second or two pass. GitHub itself closes that window for an
approval: under the `main` ruleset's stale dismissal (see [Approvals lapse](gate.md#a-revision))
it refuses an approval whose `commit_id` is no longer the head, and one recorded anyway would
not count ([Early check 10 in the sandbox](../../.scratch/sandbox-before-production/issues/04-early-check-10-in-the-sandbox.md)).
When its approval is refused, `record` reads the pull request's head again. If the head moved,
the decision is superseded: the job summary says the proposal moved while the decision was
being recorded and that the wake of that push asks the holder again, nothing is written in
Jira, and the run ends green. That wake refuses the decision by check 6, comments and moves the
issue Back to review, so writing here would repeat the comment. If the head did not move, the
refusal is an error and the run fails. The case is told by the head read again, never by the
refusal's message, which is undocumented. The Product dismisses no review of its own.

A Request changes on a superseded commit is accepted by GitHub, since stale dismissal dismisses
approvals only. It fails closed: the merge stays blocked, the Request changes starts a Revision
like any reviewer's, and the `issue` job moves the issue Back to review because it shows a
commit that is not the head.

A recorded approval counts like anyone's: the team of a Role decided in Jira holds only its
Proxy reviewer (`roles.<role>.proxy_reviewer`, [reference](reference.md#environments)), so the
merge waits for it, and a later push dismisses it. A recorded Request changes
starts a [Revision](gate.md#a-revision) like any review, since the reusable workflow `aidlc`
admits the Proxy reviewer for a review; the Revision's push and reply then reach the issue as
the table above says.

When the path from Jira is broken, the operator joins the Role's team on GitHub and reviews
there: one approval, given either way, passes the Role's part of the Gate.

The core (`product/scripts/core/jira-decision.ts`) is tested without GitHub or Jira
([Testing](testing.md)).

## The Jira mirror

Approved epics, stories and [Tasks](../../GLOSSARY.md#workflow) are copied into the project as
Epic, Story and Sub-task issues, so that sprints can be planned in Jira. The mirror is never a
source of approval: it writes what `main` of the Run's repositories says, and reads nothing back
from Jira but what it needs to write only what differs. It keeps no state
([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)): every
run reconciles the whole Run of one Delivery repository, so a run that failed is repaired by the
next one, and a second run writes nothing.

```mermaid
flowchart LR
  stub["Run repository stub<br>jira-mirror dispatch"] --> guard["guard<br>no secret"]
  hand["the operator, by hand<br>dry run by default"] --> guard
  guard --> read["read<br>agent, read-only token"] --> mirror["mirror<br>jira"]
```

`.github/workflows/jira-mirror.yml`, in the home repository, is woken by the stubs' `jira-mirror`
dispatches ([Repositories](repositories.md#repository-dispatches)): every push to `main` of a
Delivery repository (a Plan, stories, a design proposal or an Amendment merged) and every merged
code pull request of a Target, which names its Delivery repository. The operator can run it by
hand from the Actions tab with the Delivery repository's name; "dry run" is ticked by default,
and then the run prints every write it would make and makes none.

- **`guard`** holds no secret. It admits the agent App for a dispatch and the operator by hand,
  and reads the repository the wake names. Nothing else a wake carries is used.
- **`read`** (`agent`) checks that the repository is a Delivery repository of this home
  repository (its stub calls the home repository's workflow, and names no Delivery repository of
  its own), then reads with the agent App's read-only token: `main` of it, the pull request that
  approved each epic and story, and each story's code pull requests on its Targets. It holds no
  Jira token.
- **`mirror`** (`jira`) finds the Run's issues, reads each one and applies what the core
  computes. It holds no GitHub credential.

One run at a time per Delivery repository; a newer wake replaces one still waiting, since it
reads everything again. A dry run waits in a queue of its own, so that it never replaces a run
that writes. No job runs an Agent.

### What becomes what

| On `main` of the Delivery repository | In Jira | Under | Summary |
| --- | --- | --- | --- |
| an epic, `docs/epics/` | Epic | nothing | `<id> <title>` |
| a story, `docs/stories/` | Story | its epic's Epic | `<id> <title>` |
| a Task, in its story's front matter | Sub-task | its story's Story | `<id> <title>`, the title being the Task's heading in the story |

Which kinds are mirrored is `jira_mirror.mirrored_kinds`; a Sub-task needs its Story, so Tasks are
mirrored only with stories. The issue types are `jira.issue_types.*` of the environment file
([reference page](reference.md#other-settings) and [environments](reference.md#environments)).

Each issue is found by two labels, the prefix being `jira_mirror.label_prefix`: `<prefix><id>`
names the Artifact, and `<prefix>run-<code>` the Run. Jira keys are never written back to
GitHub. The issue's entity property `aidlc` holds the identifier, the Delivery repository and
the blob SHA of the Artifact's file at the last run: it is a guard, not a key. An issue whose
label names an identifier but whose property names another identifier or Delivery repository is
left alone, and named in the run's summary: a label copied by hand, or a Run of the same code in
another Delivery repository. When two issues pass the guard for one identifier, the older is
kept in line and the other gets the label `<prefix>removed`, named in the summary, so that
nobody plans on an issue the mirror no longer keeps in line (see
[When things go wrong](#when-things-go-wrong)).

### What it writes

- **At creation**: the type, the summary, the description, the parent, its two labels, the
  property, and the defaults of the project's required fields (`jira.required_field_defaults`).
- **The description** is one sentence: "Mirrored from" the Artifact on `main`, "Change it by
  pull request." A Sub-task's Artifact is its story.
- **Afterwards**, only what differs: the summary and the description, written back when someone
  changed them in Jira; the parent of a Story moved under another issue (a Sub-task moved by
  hand is left where it is and named in the summary, since Jira moves a Sub-task only through
  its Move screen); its own labels; the property when the Artifact's file changed.
- **Never**: sprints, assignees, story points, comments, the priority, any other field, other
  labels and other links. Other labels are added and removed one by one, never replaced.

### Remote links

Every link carries a `globalId` built from `jira_mirror.global_id`, where `<repo>` is the
Delivery repository, `<id>` the issue's identifier, `<kind>` one of the kinds below, and the last
part names the Target of a code pull request or the decision linked. Jira updates a link with the
same `globalId` in place.

| Kind | On | Links |
| --- | --- | --- |
| `artifact` | every issue | the Artifact on `main` (a Sub-task's story) |
| `approval` | every issue | the pull request merged into `main` that last changed the Artifact's file, so a merged Amendment replaces the Plan's or the stories' pull request; none for a commit pushed without one |
| `code` | a Story | each Task's code pull request on its Target, from `aidlc/code/<story>` into `main`: the merged one, else the latest open one; resolved once merged |
| `decision` | a Story | each decision its front matter names, on `main` |
| `design` | an Epic | its design proposal on `main`, once approved |

Jira strikes a resolved link through, so only a merged code pull request is marked resolved. A
link whose `globalId` the mirror made for the issue, but no longer makes, is removed. Links made
by anyone else are never touched.

### Done

- A Sub-task moves to Done when its story's code pull request is merged into `main` of the
  Sub-task's Target. A pull request merged into another branch passed no Gate, and counts for
  nothing.
- A Story moves when all its Tasks' pull requests are merged, and an Epic when all its stories
  have; an epic without stories yet, or a story without Tasks, stays where it is.
- Facts come from GitHub only: an issue moved by hand in Jira changes nothing for its parent.
- The transition is the first one offered whose target status is in the category Done, so the
  project's own workflow and status names are kept. Sub-tasks move first, then Stories, then
  Epics.
- Issues never move back, and an issue already in Done is never moved: the mirror makes no
  other transition.

### When things go wrong

- **An identifier that left `main`**: its issue gets the label `<prefix>removed`, and is never
  deleted, moved or changed otherwise. If the identifier comes back, the label is removed.
- **Review issues** are left out: the run's query asks only for the three mirrored types, and the
  core skips any other. A Review issue never links the mirror's issues either.
- **Jira's search lags behind a write**, as the `review` workflow found. The query only gives
  the keys; each issue's fields, property and links are read from the issue itself, and the
  issues a run creates are known by the keys Jira answers. An issue the search still lists but
  that was deleted is skipped. A run that starts a few seconds after another created issues,
  such as a re-run of the `mirror` job alone, may not find them and create them again: the next
  run finds both, keeps the older and labels the other `<prefix>removed`.
- **Rate limits and failures on Jira's side.** A call answered 429 is tried again, and one
  answered 502, 503 or 504 when it can be repeated (a read, an edit, a removal, never a
  creation). It waits as long as `Retry-After` says, else 1, 2, 4, 8 and 16 seconds, at most six
  calls in all; a wait over five minutes is not waited for.
- **A run that fails** stops where it is: what it wrote stays, and the next event, or a run by
  hand, writes the rest. Nobody is notified: the stubs' dispatches run as the agent App, which
  gets no email. The run's summary says what it wrote, with the key of each issue it created,
  and the write it stopped at.

The core (`product/scripts/core/jira-mirror.ts`, with `retry.ts` for the waits) is tested
without GitHub or Jira ([Testing](testing.md)).

## Portability

In the company's Jira the script runs unchanged against the corporate environment file, once
its project key, groups and the product's service account are known, by someone the company
gives Administer Jira. The groups should be the company's groups for each Role, synchronised
from its identity provider. The issue type, statuses and transitions are matched by name and
recorded by id, so a site with other types and workflows of its own is left alone. The rule is
made by hand there too, owned by whoever operates the Product. The step and email limits of
Jira Free do not apply on Standard or Premium. The `review` workflow needs nothing but the
environment file and three environments: `jira` with the scripts' Jira token, `agent` with the
agent App's key that `read` uses to read the pull request, and `gate` with
the same Jira token and the Proxy reviewer's token, which can review pull requests in the
organization and do nothing else. `gate` holds one such token, and `record` refuses it when its
account is not the Proxy reviewer of the Role decided: a company with holders in Jira for
several Roles needs a token per Proxy reviewer there, and `record` must pick it by Role. The
issue type, statuses and transitions are the ids the script recorded, and the product's account
is a service account with bearer authentication if the company prefers one. Chrome must be on the runner; GitHub's hosted runners have it.
A decision recorded from Jira is safe from a moved head only where the `main` ruleset keeps
stale dismissal, which the [Preflight](preflight.md) verifies; a runtime other than GitHub's
rulesets needs its own refusal of a stale approval.

The Jira mirror needs the ids of the project's Epic, Story and Sub-task types and the defaults of
its required fields in the environment file, and the same token, whose `write:jira-work` scope
covers remote links and entity properties. Its links point at the server the workflow runs on,
so they follow the organization to GitHub Enterprise Cloud. A company workflow is kept, since
Done is reached by status category; a Done transition whose screen requires a field the mirror
does not write, such as a resolution, makes the run fail, and must be given a default there.
