# What Jira's API allows

Map: [Setup assistant map](../map.md)
Type: research
Status: resolved

## Question

For every setting the Product requires of Jira Cloud, can an API apply it, with which
credential, and what is left to a person? The settings are the lines of the sandbox's
[Jira checklist](../../../product/config/environments/jira-checklist.md), the steps of the
Adoption guide's [Jira](../../../docs/adoption/jira.md) page, and the Jira checks of the
[Preflight](../../../docs/how-it-works/preflight.md)'s catalog. What
[`jira-site.ts`](../../../product/scripts/jira-site.ts) already applies (the Review issue type,
its workflow, the groups, the screen) is known: list it in one line and do not research it
again.

For each setting give: the endpoint that writes it (or "no API", with the page that says so);
the credential that may call it (a scoped API token and its scopes, a service account's token,
OAuth 2.0); whether the answer differs between Jira Free and Standard or Premium; and what a
person must still do in a browser. One table, one row per setting, each row with its source.

Cover at least:

- **The Automation rule:** whether Atlassian's Automation REST API creates, imports, reads,
  enables and updates a rule; its authentication and scopes; whether a hidden header's value
  can be written and whether it is ever returned; the rule's owner and actor; reading a rule's
  state and its audit log (the Preflight's `jira.automation-rule` is checked by hand today);
  the plans it is available on. The register of cuts has "The Automation rule imported from a
  file": say what an import from the rule's exported JSON would take.
- **Tokens:** whether any API creates a scoped API token; service accounts and their tokens
  (the organization's admin API); whether a token's expiry and scopes can be read with the
  token itself.
- **The site and the project:** creating a site; creating a company-managed project from a
  template; finding the cloud id; the issue types' ids; the required custom fields of a
  project and their allowed values (what `required_field_defaults` needs); an account id from
  an email address, and the privacy settings that hide it.
- **People:** inviting a user, adding one to a group, groups synchronised from an identity
  provider (what the script must not touch).
- **Limits:** the Free plan's Automation runs and what counts as one; rate limits that a
  script of some tens of calls could meet.
- **One sitting:** whether one credential of a Jira administrator can apply everything that
  has an API.

Do not reopen what is decided: a decision in Jira only wakes the workflow (ADR-0015), and the
Proxy reviewer records it (ADR-0014).

## Answer

A script can apply everything in Jira but the site, the tokens and the secret of the rule; the
rule itself has an API, which only an administrator's unscoped personal token may call. Read
from documentation only: no call was made to any Jira site.

Findings on the branch `research/what-jiras-api-allows`, commit `7e0aeda`, never merged:

    git show research/what-jiras-api-allows:docs/research/2026-12-15-what-jiras-api-allows.md

| What | A script can | A person must |
| --- | --- | --- |
| The site | Find the cloud id (`/_edge/tenant_info`) | Sign up for it and choose the subdomain: no API below Enterprise |
| The project | Create a company-managed project from a template, read its issue types' ids | Nothing |
| Required fields | List a project's required fields and their allowed values | Choose the default value |
| Account ids | Read the token's own, search another by email | Give their id when privacy settings hide them |
| Holders | Create a group, add a member, invite a user (an organization admin's token) | Accept the invitation; edit a synchronised group in the identity provider |
| Tokens | Nothing: no API creates one | Create every token in the browser |
| The Automation rule's structure | Create, read, update and enable it (Automation REST API, general availability 2025-08-29) | Export one hand-made rule once, to learn the "Send web request" component's shape |
| The rule's hidden header | Nothing documented | Type the dispatch token in, and again after any export, import or copy |
| The rule's audit log | Nothing: no endpoint | Read it in the project's settings |

What changes a later decision:

- **The Automation REST API refuses scoped tokens and service accounts' tokens** (AUTO-2139,
  JRACLOUD-95867, both open). The checklist's administrator token is scoped, and so are the
  tokens the workflows hold. A script that writes the rule, or a Preflight check that reads it
  instead of `check by hand`, needs an unscoped administrator's token, which no workflow may
  hold.
- **Reading the rule may return the dispatch token in clear** unless the call passes
  `redactSensitiveFields=true`.
- **One sitting** takes one unscoped personal token of someone who is both Jira administrator
  and organization admin. Service accounts and the reading of tokens' expiries take a second
  credential, an organization API key.
- **Not verified:** whether the Automation REST API answers on Jira Free, how a hidden header
  is written through it, and the account id that stands for the actor "Automation for Jira".
  A probe on the sandbox's site settles the first and the third at no cost.

Findings that are not the assistant's, for whoever takes them up:

- A decision in Jira may cost **three Automation steps, not two** (the condition counts):
  `jira-checklist.md` line 8, `docs/adoption/jira.md` step 7 and `early-checks.md` say two. On
  Free that is 50 decisions a month, not 75. To confirm on the sandbox's usage page.
- **A personal token is revoked after 90 days without a call, from 2027-03-01.** The
  administrator's token is used rarely.
- An organization admin can read a token's expiry (`GET /orgs/{orgId}/api-tokens`), so the
  Preflight's "a Jira token's expiry is not readable" holds only for the token itself.

**Portability:** the corporate site is on Standard or Premium, where the plan availability of the
Automation REST API is not documented either: a result on the Free sandbox proves nothing there.
A company whose product account is a service account cannot use it to manage the rule.
