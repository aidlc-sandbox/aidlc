# Sandbox Jira checklist

The Jira side of the Gate on the sandbox site (ADR-0014, ADR-0015). The issue type `Review`, its
workflow, the groups and the transition screen are made by a script; the Automation rule and its
token are made by hand, so that the token goes from the Proxy reviewer's session straight into
the rule's hidden header. The values the
script reads and records are in `sandbox.yaml`, next to this file. The whole list was done on
2026-12-09.

## 1. The script

1. **An administrator's token.** A Jira administrator creates a scoped API token at
   id.atlassian.com, Security, API tokens, "Create API token with scopes", for the app Jira,
   with the scopes `manage:jira-configuration`, `manage:jira-project`, `read:jira-user` and
   `read:jira-work`. The scripts' own token lacks `manage:jira-configuration`, and no workflow
   ever holds this one. In the sandbox it is the developer's, named `aidlc-jira-site-admin`,
   kept in the home repository's `.env` (ignored by git) as `JIRA_ADMIN_API_TOKEN`, next to
   the scripts' token `JIRA_API_TOKEN` and `JIRA_EMAIL`. Load only those lines:
   `set -a; . <(grep '^JIRA_' .env); set +a`.
2. **Run it.** From the root of the home repository, with `AIDLC_ENVIRONMENT=sandbox`,
   `JIRA_EMAIL` and `JIRA_API_TOKEN` set to the administrator's email and token:
   `node product/scripts/jira-site.ts plan` prints what it would change;
   `node product/scripts/jira-site.ts apply` changes it and records the ids in `sandbox.yaml`.
   Commit the file. Check: preflight `jira.site`, by hand where the scripts' token cannot read
   the site's configuration, as in the sandbox: `plan` again prints "Nothing to change." And
   preflight `jira.project`: the scripts' token reads the project, its issue types and the
   Review statuses.
3. **A holder in Jira** is added in two gestures: the account id in
   `roles.<role>.jira_account_ids`, then `apply`, which adds it to the Role's group. The script
   never removes a member; it reports one the file does not list.

## 2. The Proxy reviewer's token for Jira

4. **Write on the home repository.** `aidlc-proxy-reviewer` has the role `write` on
   `aidlc-sandbox/aidlc`, because a workflow dispatch needs it. Check: preflight
   `home.proxy-reviewer-write`.
5. **The token.** Signed in as `aidlc-proxy-reviewer`: Settings, Developer settings,
   Fine-grained tokens, "Generate new token". Name `aidlc-jira-dispatch`, resource owner
   `aidlc-sandbox`, only the repository `aidlc`, the permission Actions read and write and
   nothing else, the longest expiry offered. It is kept in `.env` as
   `PROXY_REVIEWER_DISPATCH_TOKEN` and in the rule's hidden header, nowhere else. It is not the
   Proxy reviewer's token of the `gate` environment (line 6), which can review and cannot
   dispatch.
   The organization approves fine-grained tokens: an owner of `aidlc-sandbox` approves the
   request at Organization settings, Personal access tokens, Pending requests; until then
   every call answers 403. The Preflight cannot read this token, which only Jira holds. Check
   by hand, with the token: `GET /repos/aidlc-sandbox/aidlc/actions/workflows` answers 200, and
   a dispatch to a workflow the repository does not have answers 404, not 403.

6. **The token that reviews.** Signed in as `aidlc-proxy-reviewer`: a second fine-grained
   token, resource owner `aidlc-sandbox`, all repositories, the permission Pull requests read
   and write and nothing else (Metadata read comes with it), the longest expiry offered. It is
   kept in `.env` as `PROXY_REVIEWER_GITHUB_TOKEN` and in the `gate` environment of the home
   repository as `PROXY_REVIEWER_TOKEN`, nowhere else. In the sandbox it expires on
   2027-12-07. Check: preflight `gate.proxy-reviewer-token`, with the workflow: its owner, and
   a `fail` 30 days before its expiry. Its permissions, by hand, with the token: a review on a
   pull request number that does not exist,
   `POST /repos/aidlc-sandbox/<repository>/pulls/99999/reviews`, answers 404, not 403, in every
   Run repository; a blob, `POST /repos/aidlc-sandbox/aidlc/git/blobs`, and a dispatch,
   `POST /repos/aidlc-sandbox/aidlc/actions/workflows/none.yml/dispatches`, answer 403.

## 3. The Automation rule

7. **Create it** in the project `AIDLC`: Project settings, Automation, Create rule.
   - Trigger "Work item transitioned", to the statuses Approved and Changes requested.
   - Condition "Work item fields condition": Work item type equals `Review`.
   - Action "Send web request":
     - URL `https://api.github.com/repos/aidlc-sandbox/aidlc/actions/workflows/review.yml/dispatches`;
     - method POST, body "Custom data":
       `{"ref": "main", "inputs": {"issue": "{{issue.key}}"}}`;
     - headers `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, and
       `Authorization: Bearer <the token of line 5>` with "Hidden" ticked;
     - "Delay execution of subsequent rule actions until we've received a response" ticked, so
       that a refusal is an error of the rule.
   - Rule details: name `AIDLC Review decision to GitHub`, owner the operator (the developer),
     actor "Automation for Jira", "Notify on error" set to email the owner every time the rule
     fails. Turn it on. Check: preflight `jira.automation-rule`, by hand: there is no API the
     Product reads.
8. **Cost.** A decision runs the rule once: the trigger and the web request, two of the
   site's monthly Automation steps.

## 4. Live test of the error email

9. **Make it fail and read the email.** On a Review issue made for the test, the Functional
   Expert (sandbox) moves it with Request changes and a comment. The rule calls a workflow the
   home repository does not have, or with a token that no longer works, and GitHub refuses.
   Check: the rule's audit log shows the call with "Some errors" and GitHub's answer, and the
   operator receives Jira's email "Automation flow AIDLC Review decision to GitHub failed",
   naming the same audit log id. Then the test issue is closed with Close. Repeat after any
   change to the rule or its token, with the workflow `review` missing or the header changed
   on purpose.

## Portability

In the company's Jira someone with Administer Jira runs the script against `corporate.yaml`,
with the company's project key, groups and the product's service account, once those values
are known. The groups should be the company's groups for each Role, synchronised from its
identity provider, rather than groups the script creates. The rule is made by hand there too;
its token is the Role's Proxy reviewer's, with Actions write on the home repository only, and
the owner is whoever operates the Product. On Standard or Premium the step and email limits
of Free do not apply.
