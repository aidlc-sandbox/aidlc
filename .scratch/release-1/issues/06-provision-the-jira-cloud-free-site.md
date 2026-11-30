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

The Jira site is **https://aidlc-sandbox.atlassian.net**, on the Free plan, and both checks
are answered. The developer ran a throwaway wizard for the first sign-up and the token; Claude
did the rest in the developer's browser session and over REST.

**How the site was made, and why it is the second one.** Every Atlassian sign-up starts a
30-day **Standard trial**, even from the Free page and with `edition=free` in the link. When a
trial site is downgraded to Free, **its permission scheme freezes as it is**. On the first site
(named after the developer's account, because that sign-up did not ask for a name) this left
the project Administrators role empty: nobody could delete issues or administer the project,
and Free cannot edit roles. That site was abandoned and its Jira subscription deactivated
(data purged after 60 days). The second site was created from the public sign-up, which asked
for the site name this time. **During its trial**, before the downgrade:

- the developer was added to the **Administrators** role of `AIDLC`, and as a **default member**
  of that role, so projects created later get it too;
- the project and the required field were set up (below).

Then it was downgraded to **Jira Free**. After the downgrade the developer still has
`DELETE_ISSUES` and `ADMINISTER_PROJECTS` on `AIDLC`. The billing account has no payment
method, so nothing can be charged. Free still freezes roles and permissions: changing them
later needs a new trial, which may not be offered again.

- Site: `https://aidlc-sandbox.atlassian.net`. Cloud ID: `9f2387f2-7465-4fb2-a00c-80c5d073bfde`.
- REST base: `https://api.atlassian.com/ex/jira/9f2387f2-7465-4fb2-a00c-80c5d073bfde/rest/api/3`.
  Scoped tokens must use this gateway, not the site URL.
- Site language is English. Names still depend on language: type names follow each account's
  language, and status names stay in the language they were created in. Map issue types by ID
  or hierarchy level and statuses by category, never by name.

**Project.** `AIDLC`, "Northwind AI-SDLC Pilot", ID `10000`, **company-managed** (REST
`style: classic`), Scrum template. **Check 1 passed: Free allows company-managed projects.**

| Issue type | ID | Hierarchy level |
| --- | --- | --- |
| Epic | `10000` | 1 |
| Story | `10002` | 0 |
| Task | `10004` | 0 |
| Bug | `10003` | 0 |
| Sub-task | `10001` | -1, requires `parent` |

Statuses: To Do `10000` (`new`), In Progress `3` (`indeterminate`), Done `10001` (`done`).

**Fields.**

| Field | ID | Note |
| --- | --- | --- |
| Delivery Team | `customfield_10042` | Single select: Asset Accounting `10020`, Lending Core `10021`, Platform `10022`; **required on every issue type** |
| Parent | `parent` | The hierarchy field for epics and subtasks |
| Epic Link | `customfield_10014` | Deprecated, still listed |
| Sprint | `customfield_10020` | |
| Story point estimate | `customfield_10016` | |
| Story Points | `customfield_10041` | |
| Team | `customfield_10001` | Atlassian Teams, not used |

A field is made required in **Settings → Work items → Field schemes → Default Field Scheme**:
add the field to the scheme, then choose "Required on all work types" from the field's actions.
The old field-configuration pages are gone. The field must **also be on the project's
screens**, through the field's "Associate to screens" page. Without that, it is enforced but
missing from `createmeta` and `editmeta`; this happened on the first site.

**Credential.** A scoped API token, classic scopes `read:jira-work` and `write:jira-work`, named
`aidlc-sandbox-scripts`, expiring **2027-11-30**. It is not bound to a site: the same token
works for any site the account can use. It is stored with the account email, site and cloud ID
in `~/.config/aidlc-sandbox/jira.env` (mode 600) on the developer's machine, outside the
repository. No GitHub secret is set yet: where the mirror runs, and so where the secret lives,
is for "Jira mirror". The token cannot read configuration (field contexts, screens), which
needs `manage:jira-configuration`; the mirror should not need it.

**Check 2: finding an issue by entity property.** A test Task was created with the property
`aidlc = {"externalId": "CHECK-001"}` and the label `aidlc-CHECK-001`, on both sites, with the
same results.

- The property is set at create and reads back through REST.
- JQL `issue.property[aidlc].externalId = "CHECK-001"` returns **nothing**, still empty after
  more than 20 seconds. **A plain script cannot find an issue by entity property**: indexing
  needs a Forge or Connect app, as the research inferred.
- JQL `labels = "aidlc-CHECK-001"` finds the issue straight away. The label works as the
  lookup key; the repository can still be the index.
- The test issue was then deleted (HTTP 204, then 404 on read).

**Facts for "Jira mirror"**

- A create without the required field fails with HTTP 400:
  `customfield_10042: Delivery Team is required`. `createmeta` lists the field as required with
  its options, so runtime discovery works, as long as the company also puts required fields on
  screens.
- `reporter` shows as required in `createmeta`, but it defaults to the token's user when left
  out.
- A select value can be set by name (`{"value": "Platform"}`) as well as by option ID.
- The developer's token can delete issues here, but the company's service account probably
  will not. The mirror should close or relabel rather than delete.

**Portability:** the company's Jira has real permissions and a different schema: different
issue type IDs, field IDs, required fields, status names and languages. It also may block
personal API tokens. In the corporate environment the mirror uses a service account's scoped
token or OAuth client credentials through the same gateway URL. The project key, type mapping,
field mapping, status mapping and required-field defaults are configuration, not code. The
service account needs Browse, Create, Edit and Link on the target project, and probably will
not get Delete. Entity properties stay unsearchable on every plan unless the company installs
an app that indexes them.
