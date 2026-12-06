# A gate result on GitHub without a reviewer account

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

What can stand on a pull request for the approval of a person who has no GitHub account, so
that the ruleset still blocks the merge until that approval is given?

Today every Gate is a code-owner review enforced by generated CODEOWNERS and rulesets
(ADR-0001, ADR-0010). "Jira mirror" noted that an App's review does not satisfy code owners,
so a status check would have to replace the code-owner review on the paths a Jira reviewer
owns. That was not checked. Find out, from primary sources, for public repositories of a free
organization and for GitHub Enterprise Cloud:

- **A review by an App.**
  - Whether an approving review submitted by a GitHub App counts toward the required number
    of approvals, toward code-owner review, and toward the `required_reviewers` rule.
  - Whether an App or a bot account can be named in CODEOWNERS or in that rule.
  - Whether a "Request changes" review submitted by an App fires `pull_request_review`,
    blocks the merge, and how it is dismissed after a revision.
- **A required status check.**
  - Whether a ruleset can bind a required check to one App, so that nothing else can report
    it.
  - Commit status against check run for this use: who may create each, and what a reader of
    the pull request sees (summary, details link).
  - That the check belongs to the head commit, so a new commit leaves the pull request
    without it.
  - Whether a required check can apply to some paths only. If not, what the usual way is to
    require it for every pull request and pass it when no path of a Jira reviewer is touched.
- **Mixed ownership.** Whether code-owner review can be required on some paths and left out
  on others in one repository, so that a path owned by a Jira reviewer is gated by the check
  while other paths keep reviews, and an Artifact owned by several Roles can need both.
- **Who merges.**
  - Whether the App can merge a pull request once the rules pass, and whether it can enable
    auto-merge.
  - The actor of the resulting `push` to `main` in each case. The actor guard skips events
    made by an App (ADR-0007, ADR-0011), so a merge by the App would start no next work.
  - How the merge's rule suite records it (`pass` or `bypass`).
- **Other mechanisms.** Whether anything else is a gate that an outside system can release
  without a GitHub user: custom deployment protection rules, environments, merge queue.
- **The record.** What stays on the pull request and in the audit log for each option, since
  ADR-0001 chose one gate so that approval, history and audit live in one place.
- **Plans.** What differs between a free organization's public repositories and GitHub
  Enterprise Cloud.

Answer with the options that work at no cost, each with what it does to CODEOWNERS and
rulesets. Mark what was read but not run as **unverified**.

## Comments

**2026-12-05, from the scope redraw.**

- The developer brought approvals from Jira into release 1 on 2026-12-05. "Gate with Jira
  approvals" waits on this ticket.
- Known from "Gate loop walking skeleton": one approval by a person is recorded on behalf of
  several code-owner teams, merges that pass the rules show `pass` in the rule suite, and
  pull requests, pushes and comments made with the App token start workflows.
- Auto-merge was cut by "Stage orchestration". Bringing it back needs a guard that accepts a
  merge made by the App and checks the approval, not the actor.

**2026-12-06, from the consistency review.** Superseded by
[Guardrails and audit](16-guardrails-and-audit.md) (ADR-0012): the Actions retention of the
sandbox is 90 days, in the baseline of every repository and in the organization, so checks are
no longer erased after 3 days.

## Answer

Two options work at no cost in public repositories of a free organization and in the same way
in GitHub Enterprise Cloud. A third works but is heavier. An approving review by an App is not
one of them: it can never satisfy code-owner review or the `required_reviewers` rule.

Full findings, a comparison table and the sources are on the branch
`research/a-gate-result-on-github-without-a-reviewer-account`, commit `31baa08`, never merged:

    git show research/a-gate-result-on-github-without-a-reviewer-account:docs/research/2026-12-05-a-gate-result-on-github-without-a-reviewer-account.md

**Options**

1. **A required check reported only by a dedicated gate App** (recommended by the research).
   - A second free App reports a check such as `aidlc/jira-gate` on the head commit:
     - in progress while the Jira reviewer has to decide;
     - `success` on approval, or when no path owned by a Jira reviewer is touched;
     - `failure` on rejection.
   - **CODEOWNERS:** paths owned by a Jira reviewer get a line with no owner.
   - **Ruleset:** `required_status_checks` with `integration_id` set to the gate App. Code-owner
     review and `required_reviewers` stay for the GitHub Roles.
   - `required_approving_review_count` must drop from 1 to 0 in every repository, or a pull
     request owned only by a Jira reviewer still needs a GitHub approval. The generator must
     then give every path an owner of one kind or the other, or that path merges unreviewed.
2. **A machine account as proxy reviewer** in the Jira Role's team. It submits ordinary
   reviews and leaves CODEOWNERS and rulesets unchanged.
   - Free in the sandbox: the Terms allow one free machine account per person.
   - In GitHub Enterprise Cloud it costs a seat.
   - The approval bears the proxy's login, not the person's.
3. **An environment with a custom deployment protection rule.** It needs the changes of
   option 1 plus a waiting job, an App webhook and a public-preview feature, and it gates a
   job, not the merge. Not recommended.

**Findings**

- **Not a Gate:** an App's approving review, environment required reviewers (GitHub users
  only), a merge queue (it only re-runs checks), or the App in the bypass list.
  `bypass_mode: exempt` leaves no bypass audit entry.
- **App reviews:**
  - Verified (run): GitHub rejects `@app[bot]` in CODEOWNERS with "Unknown owner".
  - `required_reviewers` accepts only teams, which hold only people.
  - An App's approval probably counts toward the plain approval count. Unverified for a
    custom App.
  - The agent App can never approve, since it authors the pull requests.
- **Required checks:**
  - `integration_id` binds a check to one App; a check set by anyone else does not satisfy
    the rule.
  - Only Apps create check runs. Anyone with push access can create commit statuses.
  - A check belongs to the head commit, so a Revision leaves the pull request blocked until
    the check is reported again.
  - A required check cannot apply to some paths only. It has to be reported on every pull
    request and passed when no Jira-owned path changes.
  - Provisioning may have to post a first check before the ruleset can bind it to the App.
    Unverified.
- **Mixed ownership** works in one repository. An Artifact owned by both kinds of Role needs
  both the reviews and the check. Unverified: that code-owner review is still enforced when
  the required count is 0.
- **Who merges:**
  - The App can merge through REST with Contents write. Whether it can enable auto-merge is
    unverified.
  - Either way the `push` to `main` would have the App as actor (unverified), and the actor
    guard skips it, so no next work starts. Either the workflow that handles the Jira
    transition runs "next work" itself, or the guard checks the approval, not the actor.
  - Verified (run): approved merges show `pass` in the rule suite, direct pushes `bypass`,
    and the suite does not record who approved.
- **The record:**
  - The organization audit log has no event for check runs or commit statuses. It records
    reviews and merges with their actor, for 180 days.
  - Since 2026-10-01 checks and commit statuses follow the Actions retention setting: at most
    90 days in public repositories. Verified (run): the sandbox organization is set to
    **3 days**, so even ordinary CI checks vanish from pull requests open longer than that.
  - The check is therefore the lock, not the record. The gate App should also post a comment
    naming who decided in Jira, when, and on which commit.

**Portability:** options 1 and 2 behave the same on GitHub Enterprise Cloud. Option 2 costs a
seat per machine account there. The audit log API and streaming exist only there. Retention can
reach 400 days in private repositories, so the check outlives a long Gate.
