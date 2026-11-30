# Provision the Jira Cloud Free site

Map: [Release 1 map](../map.md)
Type: task
Status: resolved

## Question

Create the Jira site that stands in for the company's Jira Cloud. Human-in-the-loop: the
developer signs up, guided by a checklist. See `docs/research/2026-11-29-sandbox-jira-free.md`.

1. Create a Jira Cloud Free site. The site URL cannot be changed later.
2. Create a company-managed project from the Scrum template, and add one required custom field
   to imitate enterprise rules. If Free does not allow company-managed projects, record that
   and create a team-managed one.
3. Create an API token and note where it is stored.
4. Check whether a plain script can find an issue by an entity property through JQL, without a
   Forge or Connect app.

The answer records the site URL, cloud ID, project key, issue type IDs, custom field IDs, and
the outcome of the two checks.

## Answer

The Jira site is provisioned on the Free plan and both checks are answered. The developer
signed up with a throwaway wizard; Claude created the project, made the field required and ran
the checks over REST, driving the browser where the developer's session was needed.

**Site.** Atlassian's sign-up no longer asks for a site name: it named the site after the
developer's Atlassian account and started a 30-day **Standard trial**, not Free. The developer
chose to keep the site and keep its URL **out of the repository**: scripts reach it only through
the gateway, `https://api.atlassian.com/ex/jira/{cloudId}`, so the repository records the cloud
ID alone. The subscription was then downgraded to **Jira Free** in the billing console. The
billing account has no payment method, so nothing can be charged. The other apps the sign-up
attached to the site (Insights, Assets, Goals, Projects) are free and cannot be removed.
Onboarding also created two throwaway team-managed projects, `KAN` and `SAM1`; ignore them.

- Cloud ID: `07caaa20-b5a1-48fb-a924-f1422c9c8cd9`.
- Names depend on language. The site was created in Italian and later switched to English:
  issue type names follow the account's language (the subtask type read `Sottotask`, now
  `Sub-task`), while the statuses created by the template stay Italian. Map issue types by ID
  or hierarchy level and statuses by category, never by name.

**Project.** `AIDLC`, "Northwind AI-SDLC Pilot", ID `10002`, **company-managed** (REST
`style: classic`), Scrum template. **Check 1 passed: Free allows company-managed projects.**

| Issue type | ID | Hierarchy level |
| --- | --- | --- |
| Epic | `10000` | 1 |
| Story | `10005` | 0 |
| Task | `10012` | 0 |
| Bug | `10011` | 0 |
| Sub-task | `10010` | -1, requires `parent` |

**Fields.**

| Field | ID | Note |
| --- | --- | --- |
| Delivery Team | `customfield_10044` | Single select, options Asset Accounting, Lending Core, Platform (`10022`); **required on every issue type** |
| Parent | `parent` | The hierarchy field for epics and subtasks |
| Epic Link | `customfield_10014` | Deprecated, still listed |
| Sprint | `customfield_10020` | |
| Story point estimate | `customfield_10016` | |
| Story Points | `customfield_10036` | |
| Team | `customfield_10001` | Atlassian Teams, not used |

The old admin pages for field configurations are gone. A field is now made required in
**Settings → Work items → Field schemes → Default Field Scheme**, by adding the field to the
scheme and choosing "Required in: all work types" from the field's actions menu.

**Credential.** A scoped API token, classic scopes `read:jira-work` and `write:jira-work`,
named `aidlc-sandbox-scripts`, expiring **2027-11-30**. It is stored with the account email,
site and cloud ID in `~/.config/aidlc-sandbox/jira.env` (mode 600) on the developer's machine,
outside the repository. No GitHub secret is set yet: where the mirror runs, and so where the
secret lives, is for "Jira mirror". The token cannot read configuration (field contexts,
screens), which needs `manage:jira-configuration`; the mirror should not need it.

**Check 2: finding an issue by entity property.** Test issue `AIDLC-1` was created with the
property `aidlc = {"externalId": "CHECK-001"}` and the label `aidlc-CHECK-001`.

- The property is set at create and reads back through REST.
- JQL `issue.property[aidlc].externalId = "CHECK-001"` returns **nothing**, still empty after
  more than 20 seconds. **A plain script cannot find an issue by entity property**: indexing
  needs a Forge or Connect app, as the research inferred.
- JQL `labels = "aidlc-CHECK-001"` finds `AIDLC-1` straight away. The label works as the
  lookup key; the repository can still be the index.

`AIDLC-1` could not be deleted (see below). Its label was removed and it was moved to Done.

**Facts for "Jira mirror"**

- The required field is enforced over REST: a create without it fails with HTTP 400 and
  `customfield_10044: Delivery Team is required`. Yet `createmeta` and `editmeta` do **not
  list** the field at all, so runtime discovery misses a required field that a field scheme
  adds. The mirror needs configured defaults for required fields, or must read the 400
  response and report which field is missing.
- A select value can be set by name (`{"value": "Platform"}`) as well as by option ID.
- **Issues cannot be deleted in `AIDLC`**, through REST or in the browser. The project was
  created during the Standard trial, and after a downgrade to Free the permission scheme stays
  locked with Standard's defaults. "Delete issues" and "Administer projects" need the project
  Administrators role, and Free cannot add people to project roles. The developer is a site
  admin, yet has no `DELETE_ISSUES` permission on `AIDLC`. The mirror must never rely on
  deleting: it closes or relabels instead.
- Status names stayed Italian after the switch to English (`Da fare`, `In corso`, `Fatto`;
  transitions `11`, `21`, `31`). Map statuses by status category (`new`, `indeterminate`,
  `done`), not by name.

**Portability:** the company's Jira has real permissions and a different schema: different
issue type IDs, field IDs, required fields and probably other localized names. It also may
block personal API tokens. In the corporate environment the mirror uses a service account's
scoped token or OAuth client credentials through the same gateway URL, and the project key,
type mapping, field mapping, status mapping and required-field defaults are configuration,
not code. This site already shows one permission limit the company will also have: no delete
permission. The finding that entity properties
are not searchable without an app holds on every plan unless the company installs an app that
indexes them.
