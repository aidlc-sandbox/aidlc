# Jira

The Jira side of the Product: the project and its types for the
[Jira mirror](../../GLOSSARY.md#workflow), the issue type `Review` with its workflow and groups
for the holders who decide from Jira, the configuration script that makes them, and the
Automation rule made by hand. What each part does is on the Product documentation's
[Jira](../how-it-works/jira.md) page; the sandbox's own list is the
[Jira checklist](../../product/config/environments/jira-checklist.md), which these steps follow
with the corporate values.

Do [Prerequisites](prerequisites.md) first. The marks are explained in the
[guide's README](README.md#the-three-marks).

## Procedure

### 1. The project and its types

Choose the Jira project of Northwind AI-SDLC, or create one. The mirror writes Epic, Story and
Sub-task issues there; the configuration script adds the type `Review` to the same project.
Write into the corporate environment file the site, its cloud id, the project key, the
authentication (basic for an account's token, bearer for a service account), the ids of the
Epic, Story and Sub-task types, and a default for every field those types require.

- **Done when:** the environment file has a value for each `jira.*` key above, and creating an
  Epic with only a summary and those defaults succeeds in the project.
- **Verified** ([slice][slice]): the Jira mirror kept the slice's epics, stories and Tasks in the
  sandbox's project through the whole Run (its last run, after the last code merge:
  [48662294010](https://github.com/aidlc-sandbox/aidlc/actions/runs/48662294010)).

### 2. The groups of the holders

For each Role whose holders decide from Jira, use the company's group for that Role,
synchronised from its identity provider, and one group for the product's Jira account. Write
their names into `jira.groups`, and each holder's Jira account id into
`roles.<role>.jira_account_ids`. A holder counts only when listed in the environment file:
editing a group in Jira grants nothing on GitHub
([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)).

- **Done when:** each group exists and holds exactly the account ids the environment file lists
  for its Role, and the product's group holds the product's account.
- **Unverified.** In the sandbox the script created the groups itself; a synchronised group of
  the company has never been used. The script's `plan` (step 3) shows whether it would change
  one.

### 3. The configuration script

Someone with Administer Jira runs the script from the root of the home repository, with the
administrator's token of [Tokens](prerequisites.md#tokens) and the corporate environment:

```sh
AIDLC_ENVIRONMENT=corporate JIRA_EMAIL=<administrator's email> JIRA_API_TOKEN=<administrator's token> \
  node product/scripts/jira-site.ts plan
AIDLC_ENVIRONMENT=corporate JIRA_EMAIL=<administrator's email> JIRA_API_TOKEN=<administrator's token> \
  node product/scripts/jira-site.ts apply
```

`plan` prints what would change and changes nothing; `apply` makes the type `Review`, its
workflow, its screen and the group memberships, matches what exists by name, and writes the ids
it found into `corporate.yaml`. Commit that file through a pull request. The script never
deletes, and leaves the project's other types and workflows alone
([How it gets there](../how-it-works/jira.md#how-it-gets-there)).

- **Done when:** `plan` run again prints "Nothing to change.", and `npm run generate` shows the
  recorded ids on the reference page.
- **Verified** ([slice][slice]): the type, workflow and screen the script made carried the
  Planning Gate's Review issue AIDLC-46 from Waiting for review to Approved, by the holder's
  transition alone.

### 4. The Proxy reviewer's two tokens

For each Proxy reviewer, signed in as that account, create the two fine-grained tokens of
[Tokens](prerequisites.md#tokens), and have an organization owner approve both requests:

- the **dispatch token**: the home repository only, Actions read and write. It goes into the
  Automation rule's hidden header (step 5), and nowhere else;
- the **review token**: all repositories, Pull requests read and write. It goes into the home
  repository's `gate` environment as `PROXY_REVIEWER_TOKEN`, and nowhere else.

- **Done when:** with the dispatch token, a dispatch of a workflow the home repository does not
  have answers 404, not 403; with the review token, a review on a pull request number that does
  not exist answers 404 in a Run repository, and a blob or a dispatch in the home repository
  answers 403.
- **Verified** ([slice][slice]): the Functional Expert's approval in Jira reached the home
  repository with the dispatch token and was recorded as the Proxy reviewer's approval with the
  review token. Release 1 reads one review token: a company with holders in Jira for several
  Roles needs one per Proxy reviewer, and `record` must pick it by Role, a change to the
  Product ([Jira](../how-it-works/jira.md#portability)) that goes with other Roles deciding from
  Jira ([Roadmap, Wave 2](../roadmap.md#wave-2-wider-reach)).

### 5. The Automation rule

First ask Security who, besides the Product's operators, can edit this rule in the company's Jira:
[Early check 12](early-checks.md#12-who-can-edit-the-automation-rule). If others can, the Relay
repository that check names is built before the rule is made.

Make the rule by hand, as step 7 of the [Jira checklist](../../product/config/environments/jira-checklist.md)
describes: trigger "Work item transitioned" to Approved and Changes requested; condition: type
equals `Review`; action "Send web request" to the home repository's `review.yml` dispatches,
with the issue key as its only input, the dispatch token in a hidden `Authorization` header, and
"Delay execution of subsequent rule actions until we've received a response" ticked. Its owner
is the operator, with "Notify on error" set to email the owner every time the rule fails.

- **Done when:** a holder's Approve on a test Review issue starts a `review` run in the home
  repository, and the issue gets its confirmation comment.
- **Verified** ([slice][slice]): the rule's dispatch started `review` run
  [48524655801](https://github.com/aidlc-sandbox/aidlc/actions/runs/48524655801), which recorded
  the Functional Expert's approval of the Plan and epics.

### 6. A live test of the rule's error email

On a Review issue made for the test, make the rule fail on purpose (a workflow the home
repository does not have, or a token that no longer works) and move the issue with Request
changes and a comment. Then close the test issue.

- **Done when:** the rule's audit log shows the call with GitHub's refusal, and the operator
  receives Jira's "Automation flow … failed" email naming the same audit log id. Repeat after any
  change to the rule or its token.
- **Unverified.** It was done on the sandbox's site before the slice (the Jira checklist's step
  9), not by any of the three runs this guide counts as proof.

### 7. The Automation quota

Each Jira decision runs the rule once: the trigger and the web request, two steps of the plan's
monthly quota. Size the quota from the number of pull requests a Run asks holders in Jira to
decide, and the Revisions after each.

- **Done when:** the Jira administrator has checked the plan's monthly quota against that
  estimate.
- **Corporate only.** [Early check 6](early-checks.md#6-jiras-call-to-github-and-its-quota).

### 8. Done in the company's workflow

The mirror moves an issue to Done by status category, never back. A company workflow is kept,
but a Done transition whose screen requires a field the mirror does not write, such as a
resolution, makes the mirror's run fail: give that field a default there
([Jira](../how-it-works/jira.md#portability)).

- **Done when:** a Sub-task of the project moves to Done with no field filled by hand.
- **Unverified.** The sandbox's project had Jira's default workflow.

## Portability

This page is about the corporate environment only: the sandbox's own Jira setup is the
[Jira checklist](../../product/config/environments/jira-checklist.md). On Standard or Premium the
step and email limits of Jira Free do not apply.

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
