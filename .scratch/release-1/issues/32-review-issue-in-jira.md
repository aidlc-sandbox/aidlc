# Review issue in Jira

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved
Blocked by: 27, 29, 30

## Question

What does a reviewer with no GitHub account see in Jira when a Work item waits for them, and
what do they do to approve or reject it?

Build one real example on the sandbox site, from an Artifact of the kind that "Gate with Jira
approvals" gives to a Jira reviewer, and look at it signed in as the second account of "Add a
reviewer without a GitHub account to the Jira site". React to it and decide:

- **Which issue stands for the open pull request.** A new issue per Work item, and of which
  type, or the Epic and Story issues of the Jira mirror, which today exist only after
  approval. How it relates to the mirrored issues once the pull request is merged.
- **What it holds, so that the reviewer needs nothing on GitHub.**
  - The Artifact's text. "Jira mirror" cut copying the body, because it needs a Markdown to
    ADF conversion; an attachment is the other form.
  - The Agent's summary and its "Open questions".
  - Rendered images, if a design proposal is reviewed this way.
  - Links. Sandbox repositories are public and readable without an account; corporate ones
    are private, so there a link shows the reviewer nothing.
- **The gesture.** The statuses and transitions (waiting for review, approved, changes
  requested), whether the comment is required on a rejection, who the assignee is, and how
  the reviewer learns that a review waits, using only what Jira sends by itself.
- **A Revision.** What the issue shows when the Agent has revised: back to waiting, what
  changed since the rejection, the Agent's reply.
- **The end.** What it shows after the merge, and when the pull request is closed without a
  merge or its Work item stops.
- **Which GitHub events write to Jira.** A pull request opened, made ready, revised and
  merged. The Jira mirror runs only after merges today, which kept it to approved work.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

How a transition travels back and what is verified is for "Jira approval path and trust".

## Comments

**2026-12-05, from the scope redraw.**

- The Jira mirror writes only the summary, a one-line description, `parent`, its labels, the
  required field's default and the move to Done, and it never touches sprints, assignees or
  comments ("Jira mirror"). The label `aidlc-<id>` is its lookup key.
- A Planning pull request carries the Plan and all the epics together, and an Architecture
  one the decisions and contracts together ("Workflow stages and artifact flow"). Neither has
  a single issue in the mirror.
- For UI/UX, "Design proposal form" renders every state of a screen to PNG, inline in
  `design.md`.
- This is the Jira half of the map's "Reviewer experience" patch; the GitHub half stays in
  the fog.
- Free gives 2 GB of file storage and 100 emails a day for the whole site
  (`docs/research/2026-11-29-sandbox-jira-free.md`).

**2026-12-05, from "When an agent cannot converge".**

- A Work item is stopped when its last job failed or its pull request reached the revision
  limit (five). Waiting for a Role is not stopped.
- On GitHub a stopped Work item with a pull request carries a "Work item stopped" comment of
  the App, with the cause and the ways on; the limit reads as the App's revision replies equal
  to `revision_limit`. A failed proposal is a claimed branch with no pull request.
- Every way on is a GitHub gesture, so a Jira reviewer only needs to see that the Work item
  stopped and why, not to act on it.

**2026-12-05, from "Gate with Jira approvals".**

- The reviewer is the Role **Functional Expert**, who owns the epics together with the Product
  Manager. The example is a **Planning** pull request: the Plan and every epic of the bounded
  context in one Work item. The Functional Expert approves the epics; the Plan is context.
- **The issue must be self-contained.** It carries the Artifact's content itself, as
  attachments or in the issue, and never depends on a link to a repository. The developer set
  this as a requirement, so the "Links" bullet above is not an option for content, in the
  sandbox either.
- The issue shows which head commit it describes: a decision counts only for that commit, and
  after a Revision the issue goes back to waiting because the approval lapsed on GitHub.
- A rejection needs a comment; without one nothing is recorded and the issue goes back to
  waiting with the reason. Jira gives one text for the whole Work item, with no line comments,
  so the form has to let the reviewer say which epic a remark is about.
- The other owner works on GitHub. Decide what the issue shows of the Product Manager's
  review, and that a Revision asked by the Product Manager asks the Functional Expert again.
- Only this Role and this Gate get a review issue in release 1.

## Answer

A reviewer with no GitHub account gets a **Review issue**: one Jira issue of a new type
`Review` per pull request. It says what they decide and for which commit, gives a one-line
index of the epics, and carries each Artifact as a PDF attachment. They answer with
**Approve**, or with **Request changes** and a comment that Jira requires. Built and walked
through on the sandbox site on 2026-12-05. The developer played the Functional Expert on
[AIDLC-11](https://aidlc-sandbox.atlassian.net/browse/AIDLC-11) through one request for
changes, one Revision, an approval and the merge, and chose the form. The glossary gains
**Review issue**. No ADR: ADR-0014 already binds the issue to be self-contained, and the
choices below are cheap to change.

The prototype is on the branch `prototype/review-issue-in-jira`, commit `b8f43a0`, never merged. It holds a
sample Planning pull request, the script that builds the issue and plays the GitHub events,
and the Jira configuration as it was run (`setup-review-workflow.js`).

**Three forms were tried**

- **A, everything in the description:** the epics in collapsible sections. It was rejected
  because it needs a Markdown to ADF converter and hits the description's length limit
  (about 32,000 characters, not checked here) on a Plan with many epics.
- **B, PDF attachments:** one PDF per Artifact, rendered from the Markdown by headless Chrome.
  **Chosen**, with a one-line index added in the description.
- **C, one sub-task per epic:** remarks per epic. It was rejected because a rejection would
  then be spread over several issues, and the sub-tasks would duplicate the mirror's Epic
  issues.

**Which issue**

- A new issue of type `Review` (hierarchy level 0, id `10005` in the sandbox) for each pull
  request whose Gate has a holder in Jira. It is not an issue of the Jira mirror, which holds
  only approved work, and it is never linked to the mirror's Epic issues (cut).
- Lookup key: the label `aidlc-pr-<repository>-<number>`, plus `aidlc-run-<run>`.
- Assignee: the holder of the Role in Jira. The reporter is the product's Jira account. The
  required field Delivery Team gets its configured default, as in the mirror.
- Summary: `Review: <run> <Stage>, <what it carries>`, for example "Review: DEP Planning, the
  Plan and its epics".

**What it holds.** It never depends on a link (ADR-0014).

- An info panel saying:
  - what the holder decides and as which Role, and that the other owner reviews on GitHub;
  - the head commit, with "your decision counts only for this version";
  - how to answer.
- **What is proposed:** a table with one row per Artifact (identifier and title, the goal in
  one line, the PDF's file name).
- **What the agent says:** the summary of the pull request body.
- **Open questions from the agent**, with a line asking the holder to answer them in the
  comment.
- One PDF per Artifact, named `<id>_<commit>.pdf`, with a footer giving the path and commit.
  The product renders them with a real Markdown to HTML library and the headless Chrome the
  adapter already uses for design proposals ("Design proposal form"). A design proposal
  reviewed this way would carry its PNGs inside the PDF.
- No Agent record: it stays on GitHub.

**The gesture**

A workflow `AIDLC Review workflow` for the type `Review` only. Epic, Story and Sub-task keep
the project's simplified workflow.

| Status | Category | Meaning |
| --- | --- | --- |
| Waiting for review | To Do | Waits for the holder, at opening and after every Revision |
| Approved | In Progress | Approved for the commit shown; waits for the merge |
| Changes requested | In Progress | The agent is revising |
| Merged | Done | The pull request was merged |
| Closed | Done | The pull request was closed without a merge |

| Transition | From | Who may use it |
| --- | --- | --- |
| Approve | Waiting for review | group `aidlc-functional-expert` |
| Request changes (screen with the comment box; comment required) | Waiting for review | group `aidlc-functional-expert` |
| Back to review | Approved, Changes requested | group `aidlc-product` |
| Merge, Close | any status | group `aidlc-product` |

- **Verified:** the condition "Restrict who can move a work item"
  (`system:restrict-issue-transition`, by group) works on Free. The developer, a project admin
  outside `aidlc-functional-expert`, is offered only Merge and Close. "Add a reviewer without
  a GitHub account to the Jira site" found that the permission scheme cannot restrict a
  transition; a workflow condition can, and groups are still editable on Free.
- **Verified:** the validator "Validate a field" with `fieldRequired` on `comment` refuses
  Request changes without a comment and shows our message. "Carrying a Jira transition to
  GitHub" found none documented. ADR-0014's rule (no comment, nothing recorded, back to
  waiting) stays as a check behind it.
- **Verified:** the comment and the changelog entry of its transition have the same author
  and were created 28 ms apart, so the workflow can pair them by author and time.
- **How the holder learns:** only Jira's own emails, under the default notification scheme,
  which tells the assignee, the reporter and the watchers. The holder got one email when the
  issue was opened and assigned, and two for a Revision (the comment and the transition). Free
  sends 100 emails a day for the whole site.

**A Revision.** On the push of a Revision the product:

- deletes the old PDFs and attaches the new ones, named with the new commit;
- rewrites the description, with the new commit, index, summary and Open questions;
- posts the Agent's reply as a comment, saying who asked for what, what changed, what did not
  change, and that the earlier decision no longer counts;
- moves the issue Back to review.

The issue's History keeps the previous description, so the earlier index and commit can still
be read there; the earlier PDFs are gone. A Revision asked by the Product Manager on GitHub
does the same, so it asks the Functional Expert again. An approval that lapses when a commit is
pushed also goes back to review.

**The end**

- **Merged:** a comment saying the Artifacts are approved and where the epics now appear,
  then Merge.
- **Closed without a merge:** a comment, then Close.
- **A stopped Work item:** only a comment with the cause, saying that nothing is needed from
  the holder. The status does not change, since every way on is a GitHub gesture ("When an
  agent cannot converge").

**What the other owner's review shows.** Each review the Product Manager submits on GitHub
becomes a comment: "approved on GitHub at commit …", or "asked for changes on GitHub" with
the review's body, so that the issue stays self-contained.

**Which GitHub events write to Jira**

| GitHub event | Write to Jira |
| --- | --- |
| Pull request opened (or marked ready), when its Gate has a holder in Jira | create the Review issue |
| Push of a Revision (`synchronize`) | new PDFs, description, the Agent's reply, Back to review |
| A review submitted by a holder on GitHub | a comment |
| The App's "Work item stopped" comment | a comment |
| Pull request closed | a comment, then Merge or Close |

Which dispatches start these writes, and in which environment, is for "Jira approval path and
trust".

**Configuring Jira.** Two groups, a transition screen, the issue type, four new statuses, the
workflow, and its mapping in the project's workflow scheme. All were made over REST in one
sitting from an administrator's browser session; `setup-review-workflow.js` is the record.

- It needs Administer Jira. The scripts' scoped token lacks `manage:jira-configuration`.
- The project's workflow scheme is the simplified one that Jira manages. The type was mapped
  through a draft and a publish, and publishing asked for status mappings even with no issue
  of the type.
- Whether a new environment gets this by hand from a checklist or from a file is for "Jira
  approval path and trust".
- Seen and not tried: the workflow post function `system:trigger-webhook` is offered on Free.

**Cut for speed** (in the [register of cuts](../cuts.md))

- No comparison between versions: the Agent's reply says what changed, and the earlier PDFs
  are deleted.
- No remarks per epic: one comment per decision names the epic.
- No change of mind after Approve: there is no transition from Approved back to Changes
  requested.
- A stopped Work item is a comment, not a status.
- No link from the mirror's Epic issues to the Review issue.

**Portability:** the company's Jira has its own issue types, statuses, schemes and
languages, so the type, statuses, transitions and groups are configuration, mapped by ID as
the mirror's are. Someone with Administer Jira, not the developer, installs them. The group
behind each transition should be the company's group for the Role, synchronised from the
identity provider; in the sandbox it is a hand-made group. Corporate repositories are private,
which the self-contained PDFs already allow for. The company's notification scheme and email
policy decide how the holder learns. The 100-email daily cap is a Free limit only.
