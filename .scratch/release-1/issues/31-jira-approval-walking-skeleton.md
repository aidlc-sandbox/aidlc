# Jira approval walking skeleton

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved
Blocked by: 29, 30, 34

## Question

Does the smallest approval from Jira work end to end in the sandbox, and do the unverified
mechanics on both sides hold?

Build a throwaway loop around one dummy pull request in a scratch repository of
`aidlc-sandbox`:

- its merge is blocked by whatever "Gate with Jira approvals" chose to stand for the approval;
- one Jira issue in `AIDLC` stands for it, with an approve and a reject transition;
- the transport of "Carrying a Jira transition to GitHub" sends each transition to GitHub;
- a workflow reads the issue again from Jira and records the result on the pull request.

The second account of "Add a reviewer without a GitHub account to the Jira site" makes the
transitions. Use the loop to answer:

- whether an approval makes the pull request mergeable, and whether the merge then starts the
  next work, as a merge after a code-owner review does;
- whether a rejection with a comment starts a Revision that receives the comment;
- what the issue's changelog says about who made the transition and when, and whether the
  workflow can tell the second account from the developer;
- what happens to a recorded approval when a commit is pushed after it;
- how many Automation steps one transition consumes and what remains of the month's
  allowance on Free;
- the time from the transition to the result on the pull request;
- what happens when the web request fails, and what the reviewer sees in Jira then;
- where the GitHub credential sits in Jira and who on the site can read it.

Check that no setting touched along the way started a paid trial. The loop is thrown away
when the ticket closes: the answer keeps the findings and a pointer to an archived branch.

## Answer

Yes. An approval and a rejection given in Jira by a person with no GitHub account reached the
pull request as ordinary reviews of the Proxy reviewer, with native gestures only, about 16 to
20 seconds after the transition. ADR-0014 holds as written; nothing in it changes.

The loop ran on 2026-12-06 in the throwaway public repository `aidlc-sandbox/proto-j-delivery`,
on pull request #1 and [AIDLC-12](https://aidlc-sandbox.atlassian.net/browse/AIDLC-12) (left in
Merged). It is archived, never merged, on the branch `prototype/jira-approval-walking-skeleton`:

    git show prototype/jira-approval-walking-skeleton:prototype/jira-approval-walking-skeleton/repo/.github/workflows/proto-j.yml
    git show prototype/jira-approval-walking-skeleton:prototype/jira-approval-walking-skeleton/repo/proto-j/jira.mjs
    git show prototype/jira-approval-walking-skeleton:prototype/jira-approval-walking-skeleton/setup.sh

**What the loop looked like**

- The scratch repository had one epic under `docs/epics/` with two owners. CODEOWNERS named
  `product-manager` and `functional-expert`, and the `main` ruleset required code owners, one
  `required_reviewers` entry per team on `docs/epics/**`, and dismissal of stale approvals.
  Both teams got write on the repository.
- One workflow `proto-j.yml` had three jobs:
  - a guard that admitted only the developer, `aidlc-proxy-reviewer` and the agent App;
  - an `app` job in an `agent` environment, where the App opened the pull request, pushed a
    scripted Revision and logged the next work after the merge. No Claude agent ran.
  - a `jira` job in a `jira` environment, admitting `main` and `refs/pull/*/merge`, holding
    the Jira token, the Proxy reviewer's token and the variable `FE_ACCOUNT_ID`. It created
    and updated the Review issue and received the decision.
- One Jira Automation rule "PROTOTYPE proto-j decision to GitHub": trigger "Work item
  transitioned" to Approved or Changes requested, then "Send web request" POST to
  `workflow_dispatch` of `proto-j.yml` with `{"ref":"main","inputs":{"mode":"decision","issue":"{{issue.key}}"}}`,
  and three headers: `Accept`, `X-GitHub-Api-Version`, and `Authorization: Bearer` with a
  fine-grained token of the developer (only this repository, Actions write, 7 days), marked
  Hidden.
- The decision job trusted nothing it was sent. It read the issue and its changelog again and
  checked, in order:
  1. that the last move into Approved or Changes requested was made by the account mapped to
     Functional Expert;
  2. that the issue was still in that status;
  3. that its label named an open pull request;
  4. that the commit shown to the reviewer was the head. The shown commit is the one in force
     when they moved the issue, read from the changelog's history of the description.
  5. that no review already carried this changelog entry's id;
  6. for a rejection, that a comment by the same author existed within a minute of the
     transition.

  Only then did it submit the review with the Proxy reviewer's token, with `commit_id` set to
  the shown commit. When a check failed it commented the reason on the issue and moved it Back
  to review.

**Answers**

- **An approval makes the pull request mergeable, and the merge starts the next work.**
  - The developer's approval as Product Manager alone left the pull request `BLOCKED`.
  - With the Proxy reviewer's approval added it was `CLEAN` / `MERGEABLE`, `reviewDecision`
    `APPROVED`.
  - The merge's `pull_request: closed` ran both jobs:
    - the `agent` environment admitted the merge ref and logged the next work;
    - the `jira` job commented and moved the issue to Merged.
  - With only the ruleset's `required_reviewers` unmet, `reviewDecision` is `null`, not
    `REVIEW_REQUIRED`. Read `mergeStateStatus`.
- **A rejection with a comment starts a Revision that receives the comment.**
  - The Proxy reviewer's "Request changes" review carried the Jira comment in its body.
  - It triggered `pull_request_review` with actor and triggering actor `aidlc-proxy-reviewer`:
    a token of a machine account starts workflows, unlike `GITHUB_TOKEN`.
  - The scripted Revision pushed as the App, then:
    - `synchronize` (actor `aidlc-sandbox-agent[bot]`) rewrote the issue with the new commit;
    - Jira posted the reply and moved the issue Back to review;
    - the developer's earlier approval was dismissed.
  - A rejection without a comment could not be tried: Jira's validator refuses it ("Review
    issue in Jira"). The check stays behind it.
- **Who and when.**
  - The changelog entry gives the author's `accountId`, display name, `accountType`
    `atlassian` and the time with milliseconds. The workflow told "Functional Expert
    (sandbox)" from the developer by `accountId`.
  - The run started by the rule has the developer as actor (`triggering_actor` `fabio-vitali`),
    so only the changelog says who decided.
  - The comment of a Request changes was created 20 ms **before** its changelog entry: pair
    them in both directions.
  - The scoped Jira token cannot read group membership: `GET /group/member` answers `401
    scope does not match`. The Role mapping came from the environment variable.
- **A commit pushed after an approval.**
  - The baseline's stale-review dismissal dismissed the Proxy reviewer's approval exactly as
    it dismissed the developer's. GitHub keeps its earlier "Request changes" on record under
    the dismissed approval, and the next approval replaces it.
  - A decision made on an issue that still showed the previous commit recorded nothing: the
    job commented "it was for commit 3dd0188, but the pull request is now at 3d59102" and
    moved the issue Back to review. To get there the App pushed a commit that Jira was not
    told about; the product tells Jira on every push.
- **Automation steps.**
  - Every run of the rule cost **2 steps**, the trigger and the web request, the failed one
    included; saving the rule cost none.
  - The usage page showed 8 of 150 after five runs, so its meter lags.
  - The allowance resets on the 30th of the month (2026-12-30 here). At 2 steps a decision,
    Free gives about 75 decisions a month, as "Carrying a Jira transition to GitHub" estimated.
  - Usage was attributed to "All other activity", not to the space.
- **Time from transition to result:**
  - 13.6 to 17.6 seconds from the transition to the start of the job;
  - 15.6 to 19.8 seconds to the submitted review;
  - about 1 more minute for the scripted Revision and the Jira update.
- **A failed web request.**
  - With the workflow disabled, GitHub answered `422 Cannot trigger a 'workflow_dispatch' on
    a disabled workflow`.
  - The audit log of the rule shows "Some errors" with the status and body. The rule does not
    retry.
  - The reviewer sees nothing: the issue stays in Approved with no comment, so it looks
    decided.
  - A manual `gh workflow run proto-j.yml -f mode=decision -f issue=AIDLC-12` 80 seconds
    later recorded the approval, and a second identical dispatch recorded nothing ("already
    recorded for entry 10043").
- **Where the GitHub credential sits.**
  - It is a Hidden header of the rule: it is never shown again.
  - The Functional Expert account cannot open the project's settings at all ("Non è possibile
    modificare la configurazione di questo progetto"), so it can neither see nor edit the
    rule.
  - The developer, as project admin, can edit the rule and so change where the token is sent.
  - The rule's owner and actor are the developer. Rules had to be made in the browser: the
    scoped token cannot.
- **No paid trial.** Atlassian Administration lists every product of the `aidlc-sandbox`
  organization as Free or "Included Usage", and the GitHub organization is still on `free`.
  Rovo credits show "Limit reached" at 0 of 0, which pauses only Rovo steps.

**Settings changed for the test, and undone**

- The repository `proto-j-delivery` with its environments, secrets (the Jira token, the
  Proxy reviewer's token, the agent App's key) and team access: deleted.
- The Automation rule: deleted. The developer's fine-grained token for it: deleted.
- [AIDLC-12](https://aidlc-sandbox.atlassian.net/browse/AIDLC-12) stays, in Merged, as an
  example next to AIDLC-11.

**Portability:**

- The rule's token belongs to a person in the sandbox. In the company it should belong to a
  service account, and the run's actor follows it.
- The company's Jira plan sets the step allowance and whether "Send web request" may call
  GitHub at all.
- Reading group membership needs a token scope the sandbox token lacks. The company may
  rather map Roles from groups synchronised from the identity provider.
- Corporate repositories are private, so the Proxy reviewer's seat and the code-owner write
  access follow the same rules.

## Comments

**2026-12-05, from the scope redraw.**

- This follows "Gate loop walking skeleton", "gh-aw spike" and "Cross-repository gate loop":
  a rough loop that runs for real before the design is settled.
- The Jira token lives only in the home repository's `jira` environment, which admits only
  `main` ("Jira mirror"). A scratch repository needs its own arrangement for the test; say
  what was done and undo it afterwards.
- The scoped token cannot read or change configuration, which needs
  `manage:jira-configuration` ("Provision the Jira Cloud Free site"). Workflow statuses and
  the Automation rule are set up in the browser.

**2026-12-05, from "Gate with Jira approvals".**

- What stands for the approval is an ordinary review by the Proxy reviewer, a machine account
  that is the only member of the team `functional-expert` (ADR-0014). "Create the Proxy
  reviewer account" makes it; no gate App and no required check are involved.
- Give the dummy pull request two owners, as the Planning pull request will have: a path that
  needs both `product-manager`, approved by the developer on GitHub, and `functional-expert`,
  approved from Jira.
- Verify on GitHub: that the Proxy reviewer's approval satisfies the `functional-expert` rule
  and the developer's approval alone does not; that its "Request changes" review starts a
  Revision once the actor guard admits its login; that its approval lapses when a commit is
  pushed; that a decision made on a commit that is no longer the head records nothing.
- A rejection without a comment records nothing and sends the issue back to waiting. The
  developer merges by hand; the Proxy reviewer never merges.

**2026-12-05, from "Review issue in Jira".**

- The sandbox already has the issue type `Review` and its workflow, with Approve and Request
  changes for the group `aidlc-functional-expert`, which holds the second account. Use them
  for the loop's issue instead of making approve and reject transitions.
- [AIDLC-11](https://aidlc-sandbox.atlassian.net/browse/AIDLC-11) is the example issue, left
  in Merged. The script on the branch `prototype/review-issue-in-jira` creates a fresh one
  and plays the product's writes (Revision, comment, merge, close).

**2026-12-05, from "Create the Proxy reviewer account".**

- The Proxy reviewer is `aidlc-proxy-reviewer`, the only member of `functional-expert`. The
  team has access to no repository: grant it write on the scratch repository, since code
  owners need explicit write access.
- Its fine-grained token (all repositories of `aidlc-sandbox`, Pull requests read and write,
  expires 2027-06-29) is in the developer's password manager. Put it where the test needs it,
  say where, and remove it afterwards.
- The actor guard has to admit the login `aidlc-proxy-reviewer` for its "Request changes" to
  start a Revision.
