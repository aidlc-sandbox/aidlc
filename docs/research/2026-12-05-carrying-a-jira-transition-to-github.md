# Research: carrying a Jira transition to GitHub (2026-12-05)

Input for "Carrying a Jira transition to GitHub"
(`.scratch/release-1/issues/27-carrying-a-jira-transition-to-github.md`). It feeds "Gate with
Jira approvals" and "Jira approval path and trust". Facts only; the decisions are in those
tickets.

**How to read the marks.** Nothing was run for this note: no account, rule, token or webhook
was created, and neither the sandbox Jira site nor GitHub's write APIs were called. Every claim
below was read in a primary source and is therefore **unverified** in the ticket's sense
(read, not run). Two marks refine this:

- **inferred**: no source states it; it follows from what the sources say.
- **conflict**: two Atlassian sources say different things.

Facts about the sandbox site that were run come from "Provision the Jira Cloud Free site"
(ticket 06) and say so. Atlassian's UI now says "flows" and "steps" for automation rules and
components, "spaces" for projects and "work items" for issues; this note uses "rule" and the
API terms where the API does.

## Short answer

The cheapest transport that works at no cost, and the only one needing no app to build, is
**one project-scoped Jira Automation rule on the sandbox site**:

1. Trigger: "Work item transitioned", limited to the approve and reject statuses.
2. Action: "Send web request" to GitHub's `workflow_dispatch` endpoint for one workflow of
   the Home repository, `POST /repos/aidlc-sandbox/aidlc/actions/workflows/<file>/dispatches`.
   The `Authorization: Bearer` header is marked **Hidden** and holds a fine-grained personal
   access token limited to that one repository with **Actions: write**. `repository_dispatch`
   also works, but it needs Contents: write, which is broader.
3. The workflow does not trust the body. It reads the transition back from Jira over REST with
   the existing `read:jira-work` token: the changelog gives who made it (`accountId`), when,
   and from which status to which.

Limits on Free:

- **150 automation steps a month.** The trigger and the web request are 2 steps per
  transition, so about 75 approvals or rejections a month if nothing else on the site uses
  Automation. Atlassian's pages disagree on whether the 150 are per subscription or per user
  (see "Automation on Free").
- **At the limit, rules stop until the monthly reset.** Pay-as-you-go needs a payment method,
  and the site's billing account has none. Transitions made while rules are stopped are never
  replayed. Only organization and billing admins are told; the person who moved the issue is
  not.
- **No retry is documented for a failed web request.** Automatic retries cover only
  Atlassian's own temporary errors. A non-2xx reply from GitHub shows in the rule's audit log.
  Recovery is a new transition, or a manual dispatch on GitHub.
- **Anyone who can edit the rule can send the hidden token elsewhere.** They cannot read it,
  but they can change the URL it is sent to. On this site that means project admins of
  `AIDLC`.
- **The token is the developer's.** The started run's `github.actor` is the developer, and it
  expires within 366 days under the organization's default policy.

The sources also turned up a native Atlassian action, **GitHub Cloud "Approve pull request"**,
which approves as the GitHub user who connected Automation to GitHub. It is documented for
Jira Service Management projects only. It is not usable as the **Gate**, because every approval
would carry the developer's identity (see "Other transports").

**Portability:** the corporate Jira has 400 to 1,000 steps per user per month, pooled across
the organization. Enterprise can restrict "Send web request" to listed URLs. A personal access
token in a company Jira rule is the weak point. A GitHub App cannot be called from a rule (see
"The GitHub end of the call"), so the corporate design needs a service-account token on the
GitHub side, or a relay that can mint App tokens.

## Automation on Free

**The trigger and the action are on Free.**

- The Jira pricing table includes Automation in every plan, Free included.
  https://www.atlassian.com/software/jira/pricing
- The triggers page lists "Work item transitioned", whose related smart values are `{{issue}}`
  and `{{changelog}}`. "You can configure this trigger so it listens to the status of your
  choice, or simply any transition in your workflow."
  https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/
- The actions page lists "Send web request" with no plan restriction. It names plan
  restrictions for other actions, such as Send customized email on Free.
  https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
- Free runs at most 5 rules at once (Standard 10, Premium 20, Enterprise 30).
  https://support.atlassian.com/cloud-automation/docs/automation-service-limits/

**How the allowance is counted.**

- "Automation usage is measured in steps." Each trigger, condition, action, branch or loop is
  one step.
  https://support.atlassian.com/cloud-automation/docs/how-is-my-usage-calculated/
- Log action, Create variable and Re-fetch work item data are not counted. Neither are aborted
  or throttled runs, or Atlassian system errors (same page).
- "From November 5, 2026, no steps are charged for flow runs with the status
  `NO_ACTIONS_PERFORMED`." "A condition that evaluates to `false` counts as one step, unless
  no actions run in the flow." (same page)
- Jira Free allowance (**conflict**):
  - The pricing page and the plans page say "150 automation steps per subscription per month".
    https://www.atlassian.com/software/jira/pricing ,
    https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/
  - The usage-based pricing FAQ says "Jira Free: 150 Automation steps per user, per month".
    https://www.atlassian.com/licensing/usage-based-pricing
  - Plan on 150 for the whole site.
- The allowance is pooled at the organization level across sites and apps, and resets monthly
  without rollover. Usage-based billing "begins on Dec 3, 2026 for most meters".
  https://www.atlassian.com/licensing/usage-based-pricing
- **The "100 executions per month" row is not a Jira Free limit.** On the plans page, the
  "Global and multi-space automation: 100 executions per month" row sits in the Service
  Management table, next to "1,250 steps per subscription". The Jira table has only the
  150 steps. https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/
  This settles the question left open by `2026-11-29-sandbox-jira-free.md`.

**What one rule consumes per transition.**

- Trigger plus condition plus web request is 3 steps, by the page's own example, "Condition
  after the trigger": a trigger, a condition and an action, one step each, "Three steps".
  https://support.atlassian.com/cloud-automation/docs/how-is-my-usage-calculated/
- If the condition is false and no action runs, the run ends `NO_ACTIONS_PERFORMED` and costs
  nothing (same page).
- Putting the status filter in the trigger rather than in a condition leaves 2 steps per
  matching transition, and should cost nothing for others. That a trigger which does not
  match its status filter starts no run is **inferred**.
- At 2 steps, 150 steps are about 75 transitions a month; at 3 steps, 50.

**When the allowance is used up.**

- The usage-based pricing FAQ: "New automation steps in a flow stop. Triggering events that
  occur while flows are stopped won't automatically re-start when allowance refreshes. Manual
  execution also stops." https://www.atlassian.com/licensing/usage-based-pricing
- Pay-as-you-go is "enabled by default for most organizations", but "Payment details are
  required to enable pay as you go for the first time" and admins can enable it "when a
  payment method is available".
  https://www.atlassian.com/licensing/usage-based-pricing ,
  https://support.atlassian.com/subscriptions-and-billing/docs/usage-charges-and-billing/
- The sandbox billing account has no payment method (ticket 06). So pay-as-you-go cannot be on
  and the rule stops at the limit; nothing is charged. This is **inferred**. It can be checked
  read-only in Atlassian Administration → Billing → the Automation steps meter.
- **Who is told.** "Organization and billing admins receive proactive notifications at 80%
  and 100%", by email, by a banner in Administration and by the bell in Administration. "Your
  end users don't receive billing or allowance notifications directly."
  https://www.atlassian.com/licensing/usage-based-pricing
  - So a reviewer who moves an issue after the limit sees nothing, and no run starts on GitHub.
  - What the rule's audit log shows for a run refused at the limit is not documented.

**Permission to edit rules, and whether the site's creator has it.**

- Company-managed spaces: "Anyone with the Administer spaces and Browse spaces permissions can
  create and manage automation flows for their space." Global admins can turn this off.
  https://support.atlassian.com/cloud-automation/docs/permissions-required-for-jira-cloud-automation-rules/
- Rules for several spaces or all spaces need the Administer Jira global permission. So do
  importing and exporting rules (same page, and "Import and export" below).
- Free sites "can't assign space roles", and schemes kept from a downgrade "will be preserved
  but can't be edited".
  https://support.atlassian.com/jira-cloud-administration/docs/permissions-limitations-in-free-jira-sites/
- On the sandbox site the developer still has `ADMINISTER_PROJECTS` on `AIDLC` after the
  downgrade, which was run and checked in ticket 06. So the developer can create a
  project-scoped rule on `AIDLC`. That this needs nothing else is **inferred**.
- Whether the developer also holds Administer Jira, which global rules and import or export
  need, is not recorded in ticket 06.
- Project admins "can only choose themselves or the Automation for Jira user as the flow
  actor", and can only edit a rule whose actor is themselves or Automation for Jira.
  https://support.atlassian.com/cloud-automation/docs/run-jira-rules-as-another-user/

## What a rule can send

**Custom headers and a hidden `Authorization`.**

- "Send web request" lets a value be marked **Hidden**. "If a value is marked as hidden and
  the flow is saved, the value will be replaced by asterisks (i.e., *****). It will no longer
  be visible, and you won't be able to inspect any payload. This can't be reversed."
  https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
- "Hidden values will be lost if the entire flow is duplicated or exported/imported, or if the
  Send web request step itself is duplicated" (same page).
- The page also warns: "someone with permission to edit the flow can reconfigure the Send web
  request action to send out data that they shouldn't … ensure that only people you trust can
  edit automation flows."
  - A rule editor cannot read the token but can change the URL it is sent to. That this sends
    the hidden header to the new URL is **inferred**.
  - On this site, rule editors are the project admins of `AIDLC`. Who they are under the frozen
    scheme is for "Jira approval path and trust".
- That the action accepts arbitrary header names, such as `Authorization`, `Accept` and
  `X-GitHub-Api-Version`, is how Atlassian's community articles use it. The support page above
  documents hidden "values" but has no header table, so this is **unverified** against a
  primary source.
- Only ports 80, 443 and a short list of others are allowed. `api.github.com:443` is fine.
  https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/

**A JSON body with smart values.**

- Body formats: "Work item data (Jira format)", "Work item data (Automation format)" and
  "Custom format". Only the custom format can produce GitHub's body shape, which is
  `{"ref": …, "inputs": {…}}` or `{"event_type": …, "client_payload": {…}}`.
  https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
- Issue key and labels: `{{issue.key}}`, and `{{issue.labels.asJsonStringArray}}` for a JSON
  list of text. `asJsonString` and `jsonEncode` escape text.
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-json-functions/ ,
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-text-fields/
  - `workflow_dispatch` inputs are strings, so a list must be sent as one string.
- The status before and after:
  - `{{#changelog.status}}{{fromString}}{{/}}` gives the previous status and `{{toString}}`
    the new one.
  - `{{#changelog.status}}{{from}}{{/}}` gives the previous status ID, and `{{to}}` should
    give the new one (**inferred**; the page shows only `from`).
  - `{{issue.status.name}}` also gives the current status.
  - https://support.atlassian.com/cloud-automation/docs/jira-smart-values-issues/
- The account that made the transition: `{{initiator.accountId}}`, "The user who triggered
  the flow", plus `displayName` and `emailAddress`. `emailAddress` is empty when the user's
  profile hides it.
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-users/
- The comment entered with the transition (**conflict**):
  - The issues smart-value page says `{{comment}}` works only with the "Work item commented"
    trigger and "won't work for any other trigger, even if a comment was added as a result
    (e.g. - the Issue transitioned trigger)".
  - The same page then says `{{comment.id}}` is "Used by triggers that involve adding a
    comment, such as Issue commented, Issue transitioned, or Issue updated".
  - https://support.atlassian.com/cloud-automation/docs/jira-smart-values-issues/
  - Safe reading: the transition rule cannot rely on getting the comment.
  - A separate "Work item commented" rule with the comment type "Comment added during status
    transition" gets it, at 2 more steps.
    https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/
  - The workflow can also read the comment back over REST (see "Reading it back").
- GitHub's limits on the body:
  - `workflow_dispatch` takes at most 25 inputs.
    https://docs.github.com/en/rest/actions/workflows?apiVersion=2022-11-28#create-a-workflow-dispatch-event
  - `repository_dispatch` takes an `event_type` of at most 100 characters, and a
    `client_payload` of at most 10 top-level properties and less than 64 KB.
    https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28#create-a-repository-dispatch-event

**Retries and where a failure shows.**

- Atlassian retries automatically "for up to seven days" when a flow cannot complete "due to a
  temporary system error". The audit log shows "Queued for retry", then "Success" or
  "Failure", with the failing step marked. "You'll also receive a notification that your flow
  has failed", without saying who or how.
  https://support.atlassian.com/cloud-automation/docs/retry-failed-rules-in-atlassian-automation/
- No page says that a non-2xx reply or a timeout from the called URL is retried. Treat a failed
  call to GitHub as **not retried**.
- That the failure appears in the rule's audit log as an error on the "Send web request" step
  is **inferred** from the page above.
- Any notification email counts against Free's 100 emails a day.
  https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/
- Any Jira-side failure needs a recovery that is not polling. A re-transition, or a manual
  `workflow_dispatch`, fits the map's rule that recovery is the next event or a manual re-run.

## Comment on a transition

**Requiring input on one transition.**

- The workflow editor has four rule categories for a transition: Restrict transitions, Request
  input, Validate details and Perform action.
  https://support.atlassian.com/jira-cloud-administration/docs/edit-an-issue-workflow/
  - Request input: "you might add the Show a screen rule to ask users to select a resolution
    or add a comment when they transition a work item to Done".
  - Validate details: "Block a transition until a specific field has a value"; it "can include
    inputs gathered from a screen shown upon transition". "If the validator fails, the work
    item won't progress to the destination status."
- "Customizable workflows" are on Free (pricing table), and ticket 06 edited field schemes and
  screens on the sandbox site during its trial.
  https://www.atlassian.com/software/jira/pricing
- No page read names a validator that makes the **comment** required; the documented example
  makes a **field** required. A comment-required validator is therefore **unverified**.
- A required custom field on the transition screen does the job with documented parts. Use a
  paragraph field such as "Decision note", required by a "Validate details" rule.
  - Its value also lands in the changelog. That one transition with a screen writes the status
    change and the field change into the same changelog entry is **inferred** and should be
    checked by "Jira approval walking skeleton".
- Who may edit a company-managed workflow: the "Restrict workflows based on user groups" page
  asks for "Role: App admin" and "Permission: Administer spaces".
  https://support.atlassian.com/jira-cloud-administration/docs/restrict-workflows-based-on-user-groups/
  - Whether a project admin who is not a Jira admin can edit the shared workflow of `AIDLC` is
    **unverified**.

**How a comment made during a transition appears over REST.**

- `GET /rest/api/3/issue/{key}/comment` returns comments with `id`, `author` (`UserDetails`),
  `body` (ADF), `created`, `updated` and `visibility`. It accepts `orderBy=created`. Scope:
  `read:jira-work`.
  https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json
- Neither the comment nor the changelog entry has a field that points at the other (same
  spec).
- A comment can therefore only be matched to a transition by the same author `accountId` and
  a `created` time equal or very close to the changelog entry's `created`. This is **inferred**.
- The custom-field approach above avoids the match entirely.

## Reading it back

**What the changelog gives.**

- `GET /rest/api/3/issue/{key}?expand=changelog` returns "a list of recent updates to an
  issue, sorted by date, starting from the most recent". The spec does not say how many
  entries "recent" means. https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json
- `GET /rest/api/3/issue/{key}/changelog` is the paginated, complete list, "sorted by date,
  starting from the oldest". `POST /rest/api/3/changelog/bulkfetch` filters by field ID, for
  up to 1,000 issues and 10 fields (same spec).
- Each changelog entry (`Changelog`) has:
  - `id`;
  - `author`, a `UserDetails` with `accountId`, `accountType`, `active`, `displayName`, and
    `emailAddress` subject to privacy settings;
  - `created`, "The date on which the change took place";
  - `historyMetadata`;
  - `items`, each with `field`, `fieldId`, `fieldtype`, `from`, `fromString`, `to` and
    `toString`.
  - So a transition is the item with `field` = `status`, the status IDs in `from` and `to`,
    and their names in `fromString` and `toString` (same spec).
- The rule's body can be checked against this. The workflow trusts only what it reads back:
  - the latest status item for the issue;
  - its author's `accountId`;
  - its `created` time.

**Is the existing token enough?**

- All four reads (issue with changelog, changelog, bulk fetch, comments) list `read:jira-work`
  as the current classic scope.
  https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json
- They need the Browse projects permission on `AIDLC`.
- So the existing scoped token (`read:jira-work`, `write:jira-work`) is enough. That a scoped
  token calling through `api.atlassian.com/ex/jira/{cloudId}` behaves like the scope says is
  run in ticket 06 for issue reads.

**Is `accountId` stable, and what else identifies the person?**

- `accountId` is "the unique ID of the user, set by Jira. It is not possible to change this
  ID." https://support.atlassian.com/cloud-automation/docs/jira-smart-values-users/
- The REST spec: it "uniquely identifies the user across all Atlassian products".
  https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json
- Exceptions in the spec's `UserDetails`:
  - after a right-to-be-forgotten deletion, other fields fall back to defaults;
  - a corrupted record returns `accountId` "unknown";
  - during an outage, all fields have fallback values.
- `displayName` "may return an alternative value" and `emailAddress` "may be returned as
  null", depending on the user's privacy settings (same spec).
- So `accountId` is the only identifier to map to a **Role**. The email is not reliable. The
  `accountType` should be `atlassian`, not `app`.

## Who may make a transition

- Company-managed workflows can restrict a transition with "Restrict who can move a work item"
  → "Restrict to" → "Groups".
  https://support.atlassian.com/jira-cloud-administration/docs/restrict-workflows-based-on-user-groups/
  - This is a workflow rule, not a permission scheme, so the Free limitation on schemes does
    not name it.
  - That it works on a Free site is **unverified**.
- Groups can be created on "All plans", by organization admins or by site or user-access
  admins. https://support.atlassian.com/user-management/docs/create-groups/
- Project roles: on Free, roles cannot be assigned and frozen schemes cannot be edited.
  https://support.atlassian.com/jira-cloud-administration/docs/permissions-limitations-in-free-jira-sites/
  - A role-based restriction would therefore be stuck with the role members frozen at the
    downgrade.
  - The group page shows only the "Groups" choice. Whether "Restrict to" also offers roles was
    not checked.
- Plain Free sites: "If your site has always been on a Free plan, everyone with access to Jira
  is an admin for all Jira spaces."
  https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/
  - The sandbox site is not in that case: it was downgraded, so it keeps the trial's scheme
    (ticket 06).
- A group restriction in Jira is a convenience, not the **Gate**'s check. Anyone who can edit
  the workflow can remove it, so the GitHub workflow must still check the changelog author
  against the **Approval matrix**. This is **inferred** from the edit permissions above.

## Other transports

**Jira webhooks.**

- Admin webhooks, set in Jira Administration or by REST, post a fixed JSON payload to a URL.
  https://developer.atlassian.com/cloud/jira/platform/webhooks/
  - They can be filtered by JQL, retried "up to five times" on 408, 409, 425, 429, 5xx or a
    timeout, and signed with a secret in `X-Hub-Signature` (HMAC of the body).
  - A workflow post function can also "trigger a webhook".
- No custom header and no custom body is documented for them. The only extra header is the
  trace header for webhooks caused by a REST call (same page).
- GitHub needs `Authorization: Bearer` and its own body shape. Query-string credentials were
  sunset in 2021.
  https://github.blog/changelog/2021-08-31-sunset-notice-api-authentication-via-query-parameters/
- **So Jira webhooks cannot call GitHub's API directly.** They need a receiver in between,
  which is something to build and host. Atlassian's IP ranges must also reach it.

**A Forge app.**

- Forge apps receive `avi:jira:updated:issue` after a transition, with a `changelog`,
  `associatedStatuses` and the acting user's `atlassianId`. A comment made during a
  transition comes as `avi:jira:commented:issue`.
  https://developer.atlassian.com/platform/forge/events-reference/jira/
- Cost:
  - Forge is billed by consumption since 2026-01-01, with a free allowance per app and month,
    for example 200,000 GB-seconds of functions.
    https://developer.atlassian.com/platform/forge/forge-platform-pricing/
  - Within the allowance the cost is $0, and "To be charged for Forge usage above the free
    threshold, your billing account needs a valid payment method". Beyond it, unpaid usage
    leads to enforcement after 14 days.
    https://developer.atlassian.com/platform/forge/developer-space/billing-for-developer-spaces/
  - The pricing page also says "you'll need to provide billing details to continue using
    Forge". Whether a deploy without a payment method is refused is **unverified**.
- Forge removes the step allowance and the "anyone can redirect the token" problem.
- **But it is an app to build**, which the question excludes. How Forge stores the GitHub
  token (encrypted variables) and its egress declaration were not read.

**Marketplace apps.**

- No app was found that turns a Jira transition into a GitHub pull request approval or commit
  status as an event.
- The nearest, "MergeBetter", is the wrong way round:
  - It is a free Forge app whose GitHub Actions step asks Jira, when a pull request is opened,
    whether the linked issue matches a JQL policy.
  - It does not react to a transition, so a later approval in Jira would need a re-run, which
    is polling or a manual step.
  - It is marked "Unsupported" and has 3 installs.
  - https://marketplace.atlassian.com/apps/2452953184/merge-better
- A search of the Marketplace is not exhaustive, so "none found" stays **unverified**.

**A native Automation action: GitHub Cloud "Approve pull request".**

- Atlassian documents GitHub Cloud actions for Automation:
  - Search pull requests;
  - Get branches;
  - Get tags;
  - **Approve pull request**;
  - **Reject pull request** ("requests changes");
  - Get pull request collaborators;
  - Get repositories;
  - Add comment to pull request.
  - https://support.atlassian.com/cloud-automation/docs/use-github-cloud-actions-with-automation/
- The worked example is exactly "Issue transitioned → Done" then "Approve pull request".
- Caveats:
  - The action approves "on behalf of the connection user". The connection is an OAuth
    authorization to "Atlassian Automation", granted by a GitHub user.
    https://support.atlassian.com/cloud-automation/docs/use-atlassian-automation-with-github/
  - Every approval would carry that one user's GitHub identity, here the developer's, whoever
    moved the issue in Jira.
  - The page introduces the actions for "Jira Service Management projects". Whether they
    exist for a Jira software space on Free is **unverified**.
  - The OAuth scopes granted to "Atlassian Automation" were not read.
- A related action, "Create branch in GitHub", uses the same connection.
  - A branch created that way would fire GitHub's `create` event. That it starts workflows,
    because it is made with a user OAuth token rather than `GITHUB_TOKEN`, is **inferred**.
  - It adds branches that ADR-0011's branch-as-identity rules would have to ignore.

**GitHub for Atlassian.**

- Confirmed GitHub → Jira for what matters here. It links branches, commits, pull requests,
  builds and deployments to work items by the key in their names.
  https://support.atlassian.com/jira-cloud-administration/docs/use-the-github-for-jira-app/
- Its one Jira → GitHub gesture is a person creating a branch from a work item, subject to
  their GitHub permissions.
  https://support.atlassian.com/jira-cloud-administration/docs/create-a-branch-in-github-based-on-user-permissions/
- It does not carry a transition to GitHub.

## The GitHub end of the call

**The smallest credential.**

- Required fine-grained permissions:
  - `POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches`
    (`workflow_dispatch`) needs Repository permissions **"Actions": write**.
  - `POST /repos/{owner}/{repo}/dispatches` (`repository_dispatch`) needs **"Contents":
    write**.
  - https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens?apiVersion=2022-11-28
- Actions: write cannot push code, while Contents: write can. So `workflow_dispatch` with a
  fine-grained token on the Home repository only is the smaller credential.
- What else Actions: write allows, such as cancelling or re-running runs, is listed on the
  same page.
- Fine-grained tokens are limited to one resource owner and optionally to chosen repositories.
  https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- Shape of each call:
  - `workflow_dispatch` needs a `ref`, and returns 200 with `workflow_run_id`, `run_url` and
    `html_url`.
    https://docs.github.com/en/rest/actions/workflows?apiVersion=2022-11-28#create-a-workflow-dispatch-event
  - `repository_dispatch` returns 204 and needs the workflow on the default branch.
    https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28#create-a-repository-dispatch-event ,
    https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
  - Both events "only trigger a workflow run if the workflow file exists on the default
    branch" (same page).
  - `workflow_dispatch` then runs on the given ref. The `jira` environment admitting only
    `main` keeps the Jira token from a run on another ref. This is **inferred** from ADR-0008's
    environments.
- Longest lifetime:
  - "Infinite lifetimes are allowed but may be blocked by a maximum lifetime policy". The
    `expires_in` field takes 1 to 366 days or none.
    https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
  - "For fine-grained personal access tokens, the default maximum lifetime policy for
    organizations requires tokens to expire within 366 days."
    https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization
  - So on `aidlc-sandbox` plan on 366 days unless the policy is changed.
- Approval of such tokens:
  - Organization owners can choose "Require administrator approval", which is "the default
    value". "Fine-grained personal access tokens created by organization owners will not need
    approval." (same page)
  - The page states no plan restriction.
  - The developer owns `aidlc-sandbox`, so their token is approved automatically.

**A GitHub App from a Jira rule.**

- An installation token "will expire after 1 hour".
  https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app
- Getting one needs a JWT "signed using the `RS256` algorithm" with an `exp` "no more than 10
  minutes into the future".
  https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-json-web-token-jwt-for-a-github-app
- The smart-value function pages list text, list and JSON functions, and no signing or hashing
  function.
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-text-fields/ ,
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-json-functions/
- So a rule cannot mint a JWT. A stored installation token would die within the hour.
  **A GitHub App cannot be used from a Jira rule** without a relay that holds the key. This is
  **inferred** from the absence of such a function.

**The actor of the started run.**

- `github.actor` is "The username of the user that triggered the initial workflow run";
  `github.actor_id` is "the person or app that triggered" it.
  https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
- With a personal access token, the actor is the token's owner, the developer. That the API
  caller is the actor is **inferred** from that definition.
- This differs from the Jira mirror's dispatches, which use the agent App's token
  ("Jira mirror").
- GitHub notifies you "when any workflow runs that you've triggered have completed". So the
  developer, not an App, gets the run's emails.
  https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs
- The Jira reviewer is never the GitHub actor. Their identity reaches GitHub only through the
  changelog read back.

## Rules as configuration

- **REST API.** The Automation Rule Management API is generally available since 29 August
  2025.
  https://developer.atlassian.com/cloud/automation/api/changelog/
  - Endpoints: list or search rule summaries, create, get by UUID, update, delete a disabled
    rule, enable or disable, and update scope.
    https://developer.atlassian.com/cloud/automation/rest/api-group-rule-management/
  - Base path: `https://api.atlassian.com/automation/public/{product}/{cloudid}/rest/v1/…`.
  - Create "Accepts a rule payload, which has the same structure as the get a rule by UUID
    response". Get has `redactSensitiveFields`, added 3 March 2026.
- Authentication and authorization:
  - The API takes API tokens with basic auth, or browser session cookies.
    https://developer.atlassian.com/cloud/automation/security/authentication/
  - "Forge and OAuth2 apps cannot access this REST resource."
  - "For many APIs this will require being a site- or container-level admin."
    https://developer.atlassian.com/cloud/automation/security/authorization/
  - Whether the existing scoped token (`read:jira-work`, `write:jira-work`) is accepted is
    **unverified**. No scope is named on these pages.
- **Export and import as a file.** Rules export to and import from a JSON file of at most
  5 MB. "You must be a global administrator to import and export automation flows." Imported
  rules start disabled.
  https://support.atlassian.com/cloud-automation/docs/import-and-export-jira-automation-rules/
- **The hidden header does not travel.** Hidden values are lost on export or import and on
  duplication.
  https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
  - So a rule kept as a JSON file in the Home repository can be created by API or import, but
    the token must be typed into the UI once after each import.
  - Whether a hidden value can be set through the create or update API is **unverified**.
- The JSON should not be written into the public repository with the token in it. That
  follows from the repository being public.

## The corporate environment

- Allowance:
  - Jira Standard has 400 steps per user per month, Premium 750 and Enterprise 1,000.
    https://www.atlassian.com/software/jira/pricing ,
    https://support.atlassian.com/cloud-automation/docs/how-is-my-usage-calculated/
  - The allowance is pooled across the organization's users and apps. Pay-as-you-go above it
    costs $0.50 per 1,000 steps. Admins can cap it or turn it off per meter.
    https://www.atlassian.com/licensing/usage-based-pricing
- Restricting "Send web request":
  - "Add restrictions to automation steps" lets a Jira global admin allowlist the URLs that
    "Send web request" may call.
  - "This feature is only available on the Enterprise plan."
  - https://support.atlassian.com/cloud-automation/docs/add-restrictions-to-automation-components/
  - On Standard or Premium there is no such control. Any project admin can point a rule
    anywhere (same page and the actions page).
- The GitHub side in the corporate environment:
  - GitHub Enterprise Cloud has the same token policies.
  - Its IP allow list, if enabled, would have to admit Atlassian's egress ranges. Not read;
    **unverified**.
  - The developer's personal token would not be acceptable there.
  - A GitHub App cannot be called from the rule (above), so the choices are:
    - a fine-grained token of a dedicated account;
    - a relay, for example a Forge app;
    - Atlassian's GitHub connection, if the company's admins approve its OAuth grant.

## Sources

Atlassian:

- https://www.atlassian.com/software/jira/pricing
- https://www.atlassian.com/licensing/usage-based-pricing
- https://support.atlassian.com/cloud-automation/docs/how-is-my-usage-calculated/
- https://support.atlassian.com/subscriptions-and-billing/docs/usage-charges-and-billing/
- https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/
- https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/
- https://support.atlassian.com/jira-cloud-administration/docs/permissions-limitations-in-free-jira-sites/
- https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/
- https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
- https://support.atlassian.com/cloud-automation/docs/automation-service-limits/
- https://support.atlassian.com/cloud-automation/docs/retry-failed-rules-in-atlassian-automation/
- https://support.atlassian.com/cloud-automation/docs/permissions-required-for-jira-cloud-automation-rules/
- https://support.atlassian.com/cloud-automation/docs/run-jira-rules-as-another-user/
- https://support.atlassian.com/cloud-automation/docs/what-is-a-rule-actor/
- https://support.atlassian.com/cloud-automation/docs/jira-smart-values-issues/
- https://support.atlassian.com/cloud-automation/docs/jira-smart-values-users/
- https://support.atlassian.com/cloud-automation/docs/jira-smart-values-text-fields/
- https://support.atlassian.com/cloud-automation/docs/jira-smart-values-json-functions/
- https://support.atlassian.com/cloud-automation/docs/jira-smart-values-lists/
- https://support.atlassian.com/cloud-automation/docs/import-and-export-jira-automation-rules/
- https://support.atlassian.com/cloud-automation/docs/add-restrictions-to-automation-components/
- https://support.atlassian.com/cloud-automation/docs/use-github-cloud-actions-with-automation/
- https://support.atlassian.com/cloud-automation/docs/use-atlassian-automation-with-github/
- https://support.atlassian.com/jira-cloud-administration/docs/edit-an-issue-workflow/
- https://support.atlassian.com/jira-cloud-administration/docs/restrict-workflows-based-on-user-groups/
- https://support.atlassian.com/user-management/docs/create-groups/
- https://support.atlassian.com/jira-cloud-administration/docs/use-the-github-for-jira-app/
- https://support.atlassian.com/jira-cloud-administration/docs/create-a-branch-in-github-based-on-user-permissions/
- https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json (spec version
  `1001.0.0-SNAPSHOT-46831ff5698f6e11eac9cb4841e4f2b84df2f950`, read 2026-12-05)
- https://developer.atlassian.com/cloud/jira/platform/webhooks/
- https://developer.atlassian.com/cloud/automation/rest/api-group-rule-management/
- https://developer.atlassian.com/cloud/automation/api/changelog/
- https://developer.atlassian.com/cloud/automation/security/authentication/
- https://developer.atlassian.com/cloud/automation/security/authorization/
- https://developer.atlassian.com/platform/forge/events-reference/jira/
- https://developer.atlassian.com/platform/forge/forge-platform-pricing/
- https://developer.atlassian.com/platform/forge/developer-space/billing-for-developer-spaces/
- https://marketplace.atlassian.com/apps/2452953184/merge-better

GitHub:

- https://docs.github.com/en/rest/actions/workflows?apiVersion=2022-11-28#create-a-workflow-dispatch-event
- https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28#create-a-repository-dispatch-event
- https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens?apiVersion=2022-11-28
- https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
- https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-json-web-token-jwt-for-a-github-app
- https://github.blog/changelog/2021-08-31-sunset-notice-api-authentication-via-query-parameters/

Repository context: `.scratch/release-1/issues/06-provision-the-jira-cloud-free-site.md`,
`.scratch/release-1/issues/15-jira-mirror.md`, `docs/research/2026-11-29-sandbox-jira-free.md`.
