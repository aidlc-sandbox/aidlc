# Research: a gate result on GitHub without a reviewer account (2026-12-05)

Input for the ticket "A gate result on GitHub without a reviewer account"
(`.scratch/release-1/issues/28-a-gate-result-on-github-without-a-reviewer-account.md`) and for
"Gate with Jira approvals", which waits on it. The question is what can stand on a pull request
for the approval of a person with no GitHub account, so that the ruleset still blocks the merge
until that approval is given.

Facts only, each with its source. Three levels of evidence are used:

- **verified (run)**: checked on 2026-12-05 with read-only `gh api` GET calls against public
  data or the sandbox organization. Nothing was created or changed.
- **documented**: stated by a primary source, but not run here.
- **unverified**: inferred from documentation, or documented only for a different App or case.
  It needs a test before "Gate with Jira approvals" relies on it.

## Short answer

Two options work at no cost in the sandbox. A third works but is heavier.

1. **A required check reported only by a dedicated gate App (recommended).** The gate App is a
   second free GitHub App. It reports a check run, for example `aidlc/jira-gate`, on the pull
   request's head commit: in progress while a Jira reviewer must still decide, `success` once
   they approve or when no path they own is touched, and `failure` on rejection.
   - **CODEOWNERS:** paths owned only by a Jira reviewer get a line with no owner, so that a
     catch-all owner does not apply to them. Paths owned by GitHub Roles keep their owners.
   - **Rulesets:** add a `required_status_checks` rule with `context: aidlc/jira-gate` and
     `integration_id` set to the gate App, so that a check from any other source blocks the
     merge. Lower `required_approving_review_count` from 1 to 0, otherwise a pull request
     touching only Jira-owned paths still needs one approval by a GitHub user. Keep
     `require_code_owner_review` and the `required_reviewers` rules for the GitHub Roles. The
     generator must then give every path an owner of one kind or the other. With a count of 0,
     a path with neither kind of owner merges with no approval.
2. **A machine account as proxy reviewer.** A machine account is a GitHub user driven by
   automation. It is a member of the Jira Role's team and submits an ordinary review with a
   token, on behalf of the Jira reviewer.
   - **CODEOWNERS and rulesets** keep their present shape. The Jira Role maps to a team that
     contains the machine account, so code-owner review and `required_reviewers` count its
     approval like a person's.
   - It costs nothing in the sandbox: the Terms allow one free machine account per person. In
     GitHub Enterprise Cloud it consumes a paid seat.
   - The approval on the pull request and in the audit log bears the proxy's login, not the
     person's. That weakens what ADR-0001 wanted from "one place".
3. **An environment with a custom deployment protection rule.** It needs the same CODEOWNERS
   and ruleset changes as option 1, plus a waiting workflow job and an App webhook. It is in
   public preview. Not recommended (see "Other mechanisms").

Not workable as the gate:

- **An App's approving review.** It cannot satisfy code-owner review or `required_reviewers`,
  and nothing makes the required count wait for that App in particular.
- **Environment required reviewers.** They are GitHub users or teams.
- **A merge queue.** It re-runs checks and approves nothing.
- **Putting the App in the bypass list.** That records `bypass`, not a passed gate.

Four findings change the ticket's assumptions:

- **The agent App can never approve its own pull requests**, because it is their author. Any
  App review would have to come from a second App.
- **Checks do not last.** Since 2026-10-01 check runs and commit statuses follow the Actions
  retention setting, at most 90 days in a public repository. The sandbox organization has it
  set to **3 days** (verified (run)). A check cannot be the record of an approval; a comment or
  a review on the pull request can.
- **The merge is the next problem.** With no person to click merge, the App or auto-merge
  merges. The resulting `push` is the App's, which the actor guard of ADR-0007 and ADR-0011
  skips.
- **Required-check setup needs history.** A required check bound to an App needs that App to
  have "recently submitted a check run". Provisioning a new repository may therefore have to
  post a first check before it creates the ruleset (unverified).

## 1. A review by an App

### Does an App's approving review count?

- **Toward the required number of approvals: probably yes; documented for two Apps.**
  - GitHub's changelog of 2022-01-14 says that "Allow GitHub Actions reviews to count towards
    required approval" is enabled by default. An organization owner can switch it off. That
    setting governs only `github-actions[bot]`.
  - Anthropic's documentation for its own App says "Claude's approving review can meet a GitHub
    branch rule that requires one approval". In that page's words, "GitHub can count Claude's
    approving review as one approval".
  - docs.github.com does not say this for Apps in general. It says only that approvals count
    from "people with write permissions". It also notes that GitHub Copilot's approvals appear
    with the counted ones but "do not count toward those requirements".
  - For our own App this is **unverified**.
- **Toward code-owner review: no.**
  - Code owners are "GitHub usernames or team names using the standard `@username` or
    `@org/team-name` format", with explicit write access (documented).
  - Teams hold organization members, and an App is not a member (documented).
  - **Verified (run):** GitHub's CODEOWNERS parser rejects App bot logins. The read-only
    endpoint `GET /repos/{owner}/{repo}/codeowners/errors` on two public repositories that
    name `@<app>[bot]` returns `"kind": "Unknown owner"`, with "make sure @…[bot] exists and
    has write access". A third repository that names a bot by its noreply e-mail returns
    `"Invalid owner"`.
  - Since an App can be neither an owner nor in an owning team, its approval cannot satisfy
    code-owner review (unverified as a run, but nothing in the documentation allows it).
- **Toward the `required_reviewers` rule: no.**
  - The REST schema allows only one reviewer type: `reviewer.type` "Can be one of: `Team`"
    (documented).
  - The rule counts "an approval from a team member", for a team with write permission.
  - An App is neither a team nor a team member.

### Can an App or a bot be named in CODEOWNERS or in the rule?

- In CODEOWNERS, no. See the errors above: verified (run).
- In `required_reviewers`, no: only `Team` (documented).
- An App can appear elsewhere in a ruleset:
  - as a bypass actor (`actor_type: Integration`);
  - in `dismissal_restriction.allowed_actors` (`IntegrationInstallation`);
  - as the expected source of a required status check (`integration_id`).
  
  All three are documented in the rules REST API.

### "Request changes" by an App

- **Can it be submitted?** Yes. `POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews` takes
  `event: REQUEST_CHANGES` with an installation token, under the "Pull requests" write
  permission (documented).
- **Does it fire `pull_request_review`?** Yes. The event covers every submitted review.
  Workflow runs are suppressed only for events made with `GITHUB_TOKEN`, not for App
  installation tokens (documented). "Gate loop walking skeleton" verified this for pull
  requests, pushes and comments made by the App; for reviews it is **unverified**.
  - The actor guard of ADR-0007 skips the App's own events, so such a review would not start a
    Revision unless the guard changes.
- **Does it block the merge?** **Unverified.** The documentation says a change request blocks
  "if … a collaborator with `admin`, `owner`, or `write` access to the repository submits a
  review requesting changes", until "the same collaborator" approves. Whether an App counts as
  such a collaborator is not stated.
- **How is it cleared after a Revision?**
  - "Dismiss stale pull request approvals" dismisses approvals only, not change requests
    (documented).
  - The App can submit a later `APPROVE`, or dismiss its own review with
    `PUT …/reviews/{review_id}/dismissals`.
  - On a protected branch, dismissing requires an administrator or an actor in the dismissal
    list. The ruleset's `dismissal_restriction` accepts `IntegrationInstallation` (documented).

**Consequence.** An App review can at best fill `required_approving_review_count`. Any
GitHub user with write access can fill the same count, so nothing forces the Jira reviewer's
approval. It is not a Gate on its own. Together with a required check it adds nothing that the
check does not already enforce.

## 2. A required status check

### Binding the check to one App

- A ruleset's required check can name its source. The rule takes `context` and an optional
  `integration_id`, "the optional integration ID that this status check must originate from"
  (documented).
- The documentation of the rule says:
  - "you can select an app as the expected source of status updates";
  - the App "must be installed in the repository with the `statuses:write` permission, must
    have recently submitted a check run, and must be associated with a pre-existing required
    status check in the ruleset";
  - "If the status is set by any other person or integration, merging won't be allowed."
- A mismatch shows in the merge box as "Required status check … was not set by the expected
  GitHub App" (documented).
- Without a source, "any person or integration with write permissions to a repository can set
  the state of any status check" (documented). The binding is therefore what makes the check a
  Gate.
- "If a check and a commit status have the same name, both must pass when that name is
  required" (documented). A spoofed status of the same name can therefore block a merge, but
  cannot pass one.
- **Setup risk, unverified.** "Recently submitted a check run" may mean that provisioning has
  to post a first check run as the gate App before the ruleset is created through REST. The
  troubleshooting page also says a required status check "must have completed successfully in
  the chosen repository during the past seven days".

### Commit status or check run

| | Check run | Commit status |
|---|---|---|
| Who may create it | Only GitHub Apps: "To create a check run, you must use a GitHub App. OAuth apps and authenticated users are not able to create a check suite." Repository permission "Checks" write | "Users with push access in a repository", or an App with "Commit statuses" write, or `GITHUB_TOKEN` with `statuses: write` |
| What the reader sees | Name, status and conclusion in the merge box; on the **Checks** tab a title, a Markdown summary and text (up to 65,535 characters each), images, annotations, and a `details_url` link ("Details") | State, a short `description` and a `target_url` link in the merge box. "The **Checks** tab is populated … only if you set up *checks*, not *commit statuses*" |
| States | `queued`, `in_progress`, `completed` with a conclusion. Only `success`, `skipped` and `neutral` pass | `error`, `failure`, `pending`, `success` |
| Buttons | Up to three `actions` buttons. A click sends `check_run.requested_action` to the App, but only a GitHub user can click | None |

All of the table is documented. A check run fits better: only an App can write one, and its
summary can say who must still decide, with a link to the Jira issue as `details_url`.

- **Who should report it.** The publish step of the Runtime adapter already holds the agent
  App token when it opens a pull request or pushes a Revision, and it knows the changed files.
  It can create the check run in the same step.
- **A separate gate App is safer.** Its key would live only in the environment of the workflow
  that receives the Jira transition, so the agent's App could not mark its own work approved.
  It costs nothing.
- **Do not create the check with `GITHUB_TOKEN`.** Such a check run can attach to an older
  Actions check suite and stay "Expected" (documented). Use an App token, or a dedicated job
  whose own check is required.
- **Which events are evaluated.** Checks created by workflow jobs count only for runs started
  by `push`, `pull_request`, `pull_request_review`, `pull_request_target`, `deployment` or
  `deployment_status`. "This restriction applies only to checks created by workflow jobs, not
  to checks created by an external GitHub App" (documented). A workflow started by the
  `repository_dispatch` from Jira can therefore report the result, if it does so with the gate
  App's token.

### The check belongs to the head commit

- "Required checks must pass on the latest commit SHA. Checks from earlier commits don't
  satisfy the requirement" (documented). A check run is created for one `head_sha`.
- A Revision pushes a new head commit, which has no `aidlc/jira-gate` check. The merge box then
  shows "Expected — Waiting for status to be reported" until the gate App reports again
  (documented). The safe default is therefore "blocked".
- If the test merge commit has statuses, those are what must pass (documented). The gate App
  should report on the head commit, which is what the pull request shows.
- **Strict mode.** With `strict_required_status_checks_policy: true`, every update of the
  branch from `main` makes a new head commit without the check, and the Jira reviewer would
  have to approve again. Keep it `false` for this check (unverified in effect).

### Paths

- **Can a required check apply to some paths only? No.**
  - A branch ruleset's conditions are only `ref_name` (repository conditions at organization
    level).
  - Its `required_status_checks` rule has no file patterns.
  - Only `required_reviewers` (per team) and push rulesets' "Restrict file paths" take paths.
  - All documented in the rules REST API.
- **What GitHub warns against.** A workflow skipped by path filtering leaves its required
  checks "Pending", which blocks merging; GitHub's advice is to "Avoid requiring workflows that
  can be skipped". A job skipped by a conditional instead reports "Success" (documented).
- **The usual way** is therefore to report the check on every pull request and decide inside
  it:
  - if no changed file matches a path owned by a Jira reviewer, report `success` with a summary
    such as "No Jira-owned path changed";
  - otherwise report `in_progress`, and later `success` or `failure`.
- **Which paths a Jira reviewer owns** comes from the Approval matrix in the Product
  configuration, the same source as CODEOWNERS and `required_reviewers` (ADR-0010). It would be
  a third thing derived from it.

## 3. Mixed ownership

Code-owner review can be required on some paths and absent on others in one repository.

- "require reviews from code owners" applies to "any pull request that modifies content with a
  code owner". A path with no owner needs no code-owner approval (documented).
- CODEOWNERS can leave a path ownerless after a catch-all: a pattern line with no owners means
  "Without an owner, changes to `apps/github` can be made with the approval of any user who has
  write access" (documented).
- `required_reviewers` already works per path, with `file_patterns` per team (documented).

A layout where GitHub Roles keep reviews and a Jira reviewer is gated by the check therefore
needs only:

| Path owned by | CODEOWNERS | `required_reviewers` | `aidlc/jira-gate` |
|---|---|---|---|
| GitHub Roles only | the Roles' teams | one entry per Role, as today | `success` without waiting |
| a Jira reviewer only | a line with no owner | none | waits for the Jira decision |
| both | the GitHub Roles' teams | the GitHub Roles' entries | waits for the Jira decision |

An Artifact owned by several Roles then needs both kinds of approval: the code-owner and
team approvals, and the check. A merge needs all rules to pass (documented).

**The count.**

- The sandbox's `main` ruleset currently has `required_approving_review_count: 1`,
  `require_code_owner_review: true`, `require_last_push_approval: true`,
  `dismiss_stale_reviews_on_push: true`, and a bypass only for the admin repository role
  (verified (run), `GET /repos/aidlc-sandbox/aidlc/rulesets/{id}`).
- Rulesets cannot vary the count by path. A pull request that touches only Jira-owned paths
  would therefore still need one approval from some GitHub user with write access.
- To remove that, the count must be 0, leaving code-owner review, `required_reviewers` and the
  check to do the gating.
- Two points are **unverified** and should be tested first:
  - that code-owner review is still enforced when the count is 0;
  - that `require_last_push_approval` with a count of 0 does not require an approval on a
    pull request that has no owners.

## 4. Who merges

There is no person to press merge on a Jira-only pull request.

- **The App can merge.** `PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge` (and the newer
  `…/merge-async`) needs the "Contents" write permission (documented). The agent App already
  has it. An actor not in the bypass list is held to the rules, so the merge succeeds only once
  the check and any required reviews pass. That it works for our App is **unverified**.
- **The App can enable auto-merge.**
  - The GraphQL mutation `enablePullRequestAutoMerge` exists, and "people with write
    permissions" can enable auto-merge, once the repository allows it (documented).
  - That an installation token may call it is **unverified**.
  - Auto-merge then "merges a pull request automatically after all required reviews and status
    checks pass" (documented).
  - For pull requests owned by GitHub Roles, this turns approving into merging, which changes
    today's gesture. "Stage orchestration" cut auto-merge.
- **The actor of the resulting `push` to `main`.**
  - When the App merges through REST, the actor is the App's bot login. This is
    **unverified**; it follows from ticket 08's finding that pushes made with the App token are
    attributed to the App.
  - With auto-merge, the merge is commonly attributed to whoever enabled auto-merge, which
    would again be the App. **Unverified**: not stated in the documentation.
  - In both cases the actor guard (ADR-0007, ADR-0011) skips the push, so no next work starts.
  - Two ways out, neither verified:
    - the workflow that handles the Jira transition merges and then evaluates "next work"
      itself, in the same run, which needs no second event;
    - the guard accepts a push whose merged pull request carries a passed Gate, checking the
      approval and not the actor, as the ticket's Comments suggest.
  - Who the `repository_dispatch` from Jira reports as actor depends on whose token Jira
    Automation uses (ticket 08 saw `github-actions[bot]` for a dispatch made with
    `GITHUB_TOKEN`). **Unverified** for a personal access token or an App token.
- **How the rule suite records it.**
  - The rule-suites API reports `result` and `evaluation_result` as `pass`, `fail` or
    `bypass`, with `actor_name` (documented).
  - In the sandbox, merges of approved pull requests by the developer show `pass`, and the
    developer's direct pushes show `bypass` (verified (run), `GET …/rulesets/rule-suites`).
  - A passing suite lists only rule types (`pull_request`, `deletion`, `non_fast_forward`),
    not who approved (verified (run)).
  - An App merge that satisfies the rules should show `pass` with the App as actor, since the
    App is not in the bypass list. **Unverified.**
  - An App in the bypass list with `bypass_mode: exempt` would record nothing at all:
    "rules will not be run for that actor and a bypass audit entry will not be created"
    (documented). Avoid it.

## 5. Other mechanisms

- **Environment required reviewers:** no use here. They are "a specific person or team", up to
  six, who approve the job (documented).
- **Custom deployment protection rules:** a gate that an outside system releases, but for a
  workflow job, not a merge.
  - A GitHub App with "Deployments" write is enabled on an environment.
  - A job that targets the environment waits until the App answers
    `POST /repos/{owner}/{repo}/actions/runs/{run_id}/deployment_protection_rule` with
    `approved` or `rejected`, which needs an installation token. Status reports of up to 1,024
    characters are allowed (documented).
  - GitHub sends the App a `deployment_protection_rule` webhook to "a URL you configure", and
    waits "up to 30 days for a webhook event response" (documented).
  - It reaches the merge only indirectly:
    - by making the waiting job's check a required check, but the source would then be
      GitHub Actions, shared by every workflow, which is weaker than a dedicated App;
    - or through the ruleset rule "Require deployments to succeed before merging"
      (`required_deployments`), whose interaction with pull request refs is **unverified**.
  - It adds a waiting run per head commit, a webhook endpoint, and a public-preview feature.
    It is available "only for public repositories" on Free, Pro and Team (documented).
  - Option 1 gets the same result with one check run.
- **Merge queue:** not a gate for approvals.
  - A pull request enters "once [it] has passed all required branch protection checks", and
    the queue re-runs required checks on a `merge_group` (documented).
  - A queue would also need the gate App to report on `merge_group` commits.
  - Available in public repositories of an organization, and in private ones on GitHub
    Enterprise Cloud.
- **Ruleset bypass for the App:** it lets the App merge past every rule, and records `bypass`.
  It is the opposite of a Gate.

## 6. The record

ADR-0001 chose one Gate so that approval, history and audit live in one place. What each option
leaves behind:

| Option | On the pull request | Organization audit log | How long |
|---|---|---|---|
| Required check (option 1) | The check run's title, summary and Jira link on the head commit. Nothing in the timeline unless the App also comments | Nothing for check runs or commit statuses: the documented event list has no such category. `pull_request.merge` records the merge, its actor and `actor_is_bot` | **Checks and statuses follow the Actions retention setting** since 2026-10-01: at most 90 days in public repositories, at most 400 in private ones. The sandbox organization is set to 3 days (verified (run)). The audit log keeps 180 days |
| Machine account review (option 2) | An ordinary review in the timeline, by the proxy login; the body can name the Jira reviewer and the issue | `pull_request_review.submit` (with actor, but no review state among its fields) and `pull_request.merge` | Reviews stay with the pull request; audit log 180 days |
| App review | As above, by `<app>[bot]` | `pull_request_review.submit` with `actor_is_bot` | Same |
| Deployment protection rule (option 3) | A deployment entry and the waiting job; the App's status report | `workflows.approve_workflow_job` and `workflows.reject_workflow_job` exist for jobs; whether they record App answers is **unverified** | The workflow run follows the retention setting |

So for option 1 the check is the lock, not the record. The record should be a comment the gate
App posts on the pull request when it reports, saying who decided in Jira, when, on which issue
and for which head commit. It survives the retention setting, and Jira keeps its own transition
history.

- The audit log is for organization owners. On GitHub Enterprise Cloud it can also be read
  through the API and streamed (documented).
- Retention "applies to checks data, including check suites and check runs, and to commit
  statuses, including those created by third-party integrations" (documented).
- What a required check that was deleted after approval does to a still-open pull request is
  **unverified**. Merging soon after approval avoids the question.

## 7. Plans

| Mechanism | Free organization, public repository (sandbox) | GitHub Enterprise Cloud |
|---|---|---|
| Rulesets, CODEOWNERS, required status checks with an expected App | Yes, at no cost | Yes, also in private and internal repositories |
| `required_reviewers` rule | Yes (organization teams) | Yes |
| Check runs and commit statuses | Yes | Yes |
| Retention of checks and statuses | 1 to 90 days, default 90; sandbox set to 3 | Private repositories 1 to 400 days, within organization and enterprise caps |
| Auto-merge | Yes, once allowed in the repository | Yes |
| Merge queue | Public organization repositories | Also private repositories |
| Environment required reviewers, custom deployment protection rules | Public repositories only (preview for custom rules) | Private repositories too |
| Machine account | One free machine account per person, under the Terms | A normal member: consumes a licensed seat; with Enterprise Managed Users it must come from the identity provider (**unverified** detail) |
| Audit log | Owners, web interface, 180 days | Also REST and GraphQL API, and streaming |
| A second GitHub App | Free | Free; installation subject to organization policy |

On Free and Team, environments, required reviewers and custom deployment protection rules are
limited to public repositories. The corporate environment's private repositories therefore need
GitHub Enterprise Cloud for option 3, but not for options 1 and 2.

## Comparison of the options

| | 1. Required check from a gate App | 2. Machine account review | 3. Deployment protection rule | App review alone |
|---|---|---|---|---|
| Blocks the merge until the Jira decision | Yes, if bound by `integration_id` | Yes, through code-owner review and `required_reviewers` | Yes, through a required job check or `required_deployments` (unverified) | No: any write-access approval fills the count |
| CODEOWNERS | Jira-owned paths get an ownerless line | Unchanged; the Jira Role's team holds the machine account | As option 1 | Cannot name an App |
| Rulesets | Add a required check with `integration_id`; count to 0 | Unchanged | Add a required check or `required_deployments`; count to 0 | Unchanged |
| Revision invalidates the decision | Yes: the check is per head commit | Yes, with "dismiss stale approvals" (already on) | Yes: a new run per head commit | Yes, with "dismiss stale approvals" |
| Identity in the record | Gate App, plus a comment naming the person | Proxy login, plus the review body | Gate App | `<app>[bot]` |
| Audit log | Merge only | Review and merge | Job approval events (unverified for Apps) | Review and merge |
| Lasting record | A comment by the App; the check expires | The review | Run and deployment expire | The review |
| Cost in the sandbox | 0 | 0 (the one free machine account) | 0 | 0 |
| Cost in the corporate environment | 0 | One seat per machine account | 0 | 0 |
| Moving parts | One App, one check per head commit, one comment | One account, one token, team membership | App with webhook, environment, waiting job | Second App |
| Evidence | Binding and per-commit: documented. Per-path decision: by design | Counting of user approvals: documented. Proxy legality: ToS | Public preview; merge link unverified | Counting: documented for two Apps only |

## What to test first

These are listed for "Gate with Jira approvals"; this ticket ran nothing that writes.

- A ruleset with `required_approving_review_count: 0`, `require_code_owner_review: true` and
  `require_last_push_approval: true`. A pull request on an owned path must still need its
  owner. A pull request on an ownerless path must merge with only the check.
- A required check with `integration_id` of a fresh App:
  - whether the ruleset can be created before the App has posted any check;
  - whether a check of the same name from `GITHUB_TOKEN` blocks the merge.
- An App merge through REST: the `push` actor, `merged_by`, and the rule suite's `result` and
  `actor_name`.
- Whether an App's `REQUEST_CHANGES` blocks the merge, only if an App review is still of
  interest.

## Portability

- Options 1 and 2 behave the same in GitHub Enterprise Cloud's private repositories. The
  rulesets, CODEOWNERS and check APIs are the same, and the gate App is created and installed
  again with the agent App.
- Option 2 costs a seat per machine account there. Under Enterprise Managed Users the account
  comes from the identity provider.
- Retention can rise to 400 days in private repositories, but option 1's record should still
  be the App's comment, not the check.
- `gh-aw` `safe-outputs` open pull requests and push Revisions. The gate App's check and
  comment are written by the workflow that receives the Jira transition, outside the agent, in
  both Runtimes.

## Sources

GitHub documentation (read 2026-12-05):

- About code owners:
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- Available rules for rulesets:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- About protected branches:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Status checks: https://docs.github.com/en/pull-requests/reference/status-checks
- Troubleshooting required status checks:
  https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- Troubleshooting rules:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/troubleshooting-rules
- REST, check runs: https://docs.github.com/en/rest/checks/runs
- REST, commit statuses: https://docs.github.com/en/rest/commits/statuses
- REST, rules (ruleset schema: `required_status_checks.integration_id`,
  `required_reviewers.reviewer.type`, `bypass_mode`, `dismissal_restriction`, conditions):
  https://docs.github.com/en/rest/repos/rules
- REST, rule suites: https://docs.github.com/en/rest/repos/rule-suites
- REST, pull request reviews: https://docs.github.com/en/rest/pulls/reviews
- REST, pull requests (merge, merge-async): https://docs.github.com/en/rest/pulls/pulls
- REST, list CODEOWNERS errors: https://docs.github.com/en/rest/repos/repos#list-codeowners-errors
- GraphQL, pull requests (`enablePullRequestAutoMerge`):
  https://docs.github.com/en/graphql/reference/pulls
- Pull request reviews: https://docs.github.com/en/pull-requests/reference/pull-request-reviews
- Approving a pull request with required reviews:
  https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews
- Dismissing a pull request review:
  https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/dismissing-a-pull-request-review
- Automatically merging a pull request:
  https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/automatically-merging-a-pull-request
- Managing auto-merge for pull requests in your repository:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-auto-merge-for-pull-requests-in-your-repository
- Managing rulesets for a repository (rule insights):
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository
- Deployments and environments:
  https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
- Creating custom deployment protection rules:
  https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/create-custom-protection-rules
- Configuring custom deployment protection rules:
  https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/configure-custom-protection-rules
- Managing a merge queue:
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
- Events that trigger workflows:
  https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- `GITHUB_TOKEN`: https://docs.github.com/en/actions/concepts/security/github_token
- Permissions required for GitHub Apps:
  https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps
- Adding organization members to a team:
  https://docs.github.com/en/organizations/organizing-members-into-teams/adding-organization-members-to-a-team
- Audit log events for your organization:
  https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization
- Reviewing the audit log for your organization:
  https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization
- Retention of checks, workflow runs, commit statuses, artifacts and logs:
  https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization
- GitHub's plans: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- People who consume a license (GitHub Enterprise Cloud):
  https://docs.github.com/en/enterprise-cloud@latest/billing/reference/github-license-users
- Types of GitHub accounts (machine users):
  https://docs.github.com/en/get-started/learning-about-github/types-of-github-accounts
- GitHub Terms of Service (machine accounts):
  https://docs.github.com/en/site-policy/github-terms/github-terms-of-service

GitHub changelog:

- 2022-01-14, GitHub Actions: prevent GitHub Actions from approving pull requests:
  https://github.blog/changelog/2022-01-14-github-actions-prevent-github-actions-from-approving-pull-requests/
- 2026-10-01, Actions retention now covers checks, runs, and statuses:
  https://github.blog/changelog/2026-10-01-actions-retention-now-covers-checks-runs-and-statuses/

Vendor documentation for a third-party GitHub App (evidence that an App's approval can count):

- Claude Approvals and your GitHub rules: https://code.claude.com/docs/en/approvals-github-rules
- Claude Approvals: https://code.claude.com/docs/en/approvals

Read-only API calls run on 2026-12-05 (GET only):

- `GET /repos/{owner}/{repo}/codeowners/errors` on public repositories found by code search
  for CODEOWNERS files that name `[bot]` owners.
- `GET /repos/aidlc-sandbox/aidlc/rulesets` and `GET …/rulesets/{id}`.
- `GET /repos/aidlc-sandbox/aidlc/rulesets/rule-suites` and one rule suite.
- `GET /orgs/aidlc-sandbox`, `GET /orgs/aidlc-sandbox/repos`.
- `GET /repos/aidlc-sandbox/aidlc/actions/permissions/artifact-and-log-retention` and the
  organization's equivalent.
