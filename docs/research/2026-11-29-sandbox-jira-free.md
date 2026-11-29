# Research: a free Jira Cloud site as the sandbox for the GitHub → Jira sync (2026-11-29)

These findings were gathered by a research agent on 2026-11-29 from official Atlassian pages,
the Jira REST v3 OpenAPI spec and Atlassian repos. Claims marked **unverified** were not
confirmed against a primary source. Atlassian plans, rate limits and the Rovo MCP server change
fast, so re-check them before relying on them. No account was created.

Atlassian's UI now says "spaces" for projects and "work items" for issues. The REST API still
uses `project` and `issue`. This note uses the API terms.

## Verdict

- A Free site with a company-managed Scrum project is a faithful stand-in for the REST-API sync:
  same REST v3 API, same `parent` hierarchy, same remote-link and issue-link endpoints.
- It is not faithful for the Rovo MCP server or for enterprise security controls. The Jira
  pricing table lists the Rovo MCP Server only for Standard, Premium and Enterprise. Free also
  has no permission schemes, no issue-level security, no audit log, no IP allowlist and no
  sandbox.
- Recommendation: build and prove the REST path on Free. Treat MCP as a later spike on a paid
  trial or on the enterprise site.

## 1. Plans

Primary sources: https://www.atlassian.com/software/jira/pricing (the comparison data embedded
in the page) and https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/

### Free
- Up to 10 users and 2 GB file storage. Community support only.
- Automation: "150 automation steps per subscription per month". Standard gets 400 steps per
  user per month, Premium 750 and Enterprise 1,000.
  - The support page also shows a separate row, "Global and multi-space automation: 100
    executions per month", in its Service Management table. Whether that row applies to Jira
    Free is **unverified**.
- Email: 100 emails per day across the site, counting notifications and automation.
- Not on Free, per the pricing table: "User roles and permissions" ("In the Free plan, every
  user is a admin"), "Work item-level security", "Audit logs - site changes", "Data
  residency", "IP allowlisting", "Sandbox", "Admin insights", "Expandable Work Type Hierarchy".
  Sandbox, IP allowlisting, Admin insights and the expandable hierarchy are Premium and
  Enterprise only.
- On Free: "Custom fields", "Customizable workflows", "Apps and integrations", "Templates",
  "Backlog view", "Board view", and the "Atlassian Command-Line Interface".
- The support page's "Limitations in Free" list includes "Apps that extend Jira Cloud". This is
  a nuance next to the pricing table's "Apps and integrations"; Free does not block apps.
  https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/
- No payment details needed: "Cancel any time, no payment information required" (pricing FAQ).
- Free does not expire, but "Atlassian reserves the right to deactivate Free Jira Cloud sites
  due to inactivity". Admins get warning emails first. No day count is published.
  https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/
  - Viewing a work item, opening a dashboard or visiting admin settings counts as activity.
    Whether API calls count is **unverified**.
- A Free site's URL cannot be changed after creation, so pick the subdomain carefully (same page).
- Free does not include Rovo: "The Free plan does not include Rovo" (pricing FAQ "Who can use
  Atlassian's AI, Rovo, in Jira?").

### Standard and Premium trials
- Atlassian's sources give different trial lengths:
  - The pricing FAQ says "a 7-day free trial of our Standard or Premium plan", and that going
    over 10 users on Free triggers "a 7-day free trial of the Standard plan".
  - The offering data embedded in the same page says `trial_lengthDays` is 14 for Standard and
    30 for Premium and Enterprise.
  - Cloud licensing says "you can enable a 14-day trial at any time" for Standard. Premium is
    "30 days, plus the remainder of your next billing period".
    https://www.atlassian.com/licensing/cloud
  - Treat the exact length as **unverified**.
- After a trial: "After the 14-day trial, you'll be billed for Cloud Standard unless canceled"
  (licensing page). Whether data is kept when you drop back to Free is **unverified**.

### Choice for a months-long solo sandbox
- Use Free, because it does not expire. Keep the site active through the UI.
- Start a Standard or Premium trial only for a short, planned spike, for example MCP,
  permissions or IP-allowlist tests. Expect billing to start if you don't cancel.

## 2. Project type and hierarchy

### Company-managed vs team-managed
- Company-managed projects are "set up and maintained by Jira admins", use shared schemes, and
  are "the best choice for teams who want to work with other teams across many spaces in a
  standard way". Team-managed projects are self-contained.
  https://support.atlassian.com/jira-software-cloud/docs/what-are-team-managed-and-company-managed-projects/
- In team-managed projects, custom fields are bound to the project and "can't be shared with
  other spaces". Company-managed fields are typically shared across many projects through
  schemes.
  https://support.atlassian.com/jira-software-cloud/docs/issue-types-how-do-team-managed-and-company-managed-projects-differ/
- Creating a company-managed project needs the *Administer Jira* global permission. On Free,
  "You can't edit space permissions or roles" and work-level security can't be configured.
  Neither the pricing table nor the create-project page excludes company-managed projects on
  Free, but availability is **unverified** until a project is created.
  https://support.atlassian.com/jira-cloud-administration/docs/create-and-edit-a-project/
- That large enterprises normally run company-managed projects is inferred from the guidance
  above ("standardize configuration across multiple spaces"), not stated as a statistic.

### Hierarchy
- The default hierarchy is Epic (level 1), Story/Task (level 0) and Subtask (level -1). Levels
  above Epic need Premium or Enterprise.
  https://support.atlassian.com/jira-cloud-administration/docs/configure-the-issue-type-hierarchy/
- `parent` is the current field for both project types: "As of February 2024, Epic link
  function has been retired in favor of Parent". The `parent` JQL field "works for both
  team-managed and company-managed spaces".
  https://support.atlassian.com/jira-software-cloud/docs/jql-fields/
- The Epic Link and Parent Link custom fields are deprecated in Cloud REST APIs and webhooks.
  They still appear in `GET /rest/api/3/field`.
  https://community.developer.atlassian.com/t/deprecation-of-the-epic-link-parent-link-and-other-related-fields-in-rest-apis-and-webhooks/54048
- REST: set the parent with `fields.parent` (key or ID) on create or edit. On edit, "the parent
  may be removed by setting `update.parent.set.none`". For subtasks, `issueType` must be a
  subtask type and `parent` is required. Source: the Jira REST v3 OpenAPI spec,
  https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json (operations
  `POST /rest/api/3/issue` and `PUT /rest/api/3/issue/{issueIdOrKey}`).

### API differences the sync will hit
- Issue type IDs, custom field IDs (`customfield_NNNNN`), required fields and screens differ per
  site and per project.
- Discover them at runtime with `GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes`
  and `.../issuetypes/{issueTypeId}`. The old `GET /rest/api/3/issue/createmeta` is deprecated
  (OpenAPI spec above).
- Team-managed projects create project-scoped issue types and fields. That makes them a poorer
  stand-in for an enterprise's shared schemes (inferred from the support pages above).
- Workflows and transitions: use `GET /rest/api/3/issue/{key}/transitions`. Status names and
  IDs are site-specific. The endpoint was not re-read for this note, but its existence is
  standard API knowledge, so it is marked **unverified** here.

### Recommended setup
- One Free site, one company-managed project from the Jira "Scrum" software template.
- Keep the default Epic, Story, Task, Bug and Subtask types.
- Add one or two custom fields that the enterprise is likely to require, for example a
  required "Team" or "Component", so the sync handles required fields and `customfield_` IDs
  from day one.
- Mark a field required through the field configuration to imitate enterprise strictness.
  Whether field configurations can be edited on Free is **unverified**.

## 3. REST API from CI

### Authentication
- Basic auth: base64 of `email:api_token`. Tokens "work even if your organization has two-factor
  authentication or SAML enabled". Atlassian recommends basic auth only for scripts.
  https://developer.atlassian.com/cloud/jira/platform/basic-auth-for-rest-apis/
- Token expiry is 1 to 365 days, one year by default.
  https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/
- Scoped tokens are recommended. Their scopes can't be changed after creation.
- Scoped tokens for Jira must call `https://api.atlassian.com/ex/jira/{cloudId}/...`, not
  `your-site.atlassian.net`.
- Unscoped tokens still exist. No deprecation is stated.
- Service-account API tokens: Bearer (or basic with the service-account email), always scoped,
  1 to 365 days, through the `api.atlassian.com/ex/jira/{cloudId}` gateway.
  https://support.atlassian.com/user-management/docs/manage-api-tokens-for-service-accounts/
- Service-account OAuth 2.0 client credentials: `POST https://auth.atlassian.com/oauth/token`
  returns a token valid 60 minutes. It requires "the centralized user management experience".
  https://support.atlassian.com/user-management/docs/create-oauth-2-0-credential-for-service-accounts/

### Endpoints
All from the OpenAPI spec at https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json.

| Need | Endpoint | Notes |
| --- | --- | --- |
| Create | `POST /rest/api/3/issue` | Description and textarea fields take ADF. Issue properties can be set at create. |
| Bulk create | `POST /rest/api/3/issue/bulk` | "Creates upto 50 issues". |
| Update | `PUT /rest/api/3/issue/{issueIdOrKey}` | Transitions are ignored here. Use the transitions endpoint. |
| Issue link | `POST /rest/api/3/issueLink` | A duplicate link request still reports "created", so it is safe to repeat. |
| Remote link (PR, ADR file URL) | `POST /rest/api/3/issue/{key}/remotelink` | "If a `globalId` is provided and a remote issue link with that global ID is found it is updated", so it is a native upsert. Unset fields become null. |
| Entity property | `PUT /rest/api/3/issue/{key}/properties/{propertyKey}` | JSON value up to 32,768 characters. Bulk: `POST /rest/api/3/issue/properties/multi` (up to 100 issues, async). |
| Search | `GET`/`POST /rest/api/3/search/jql` | Eventually consistent. Use `reconcileIssues` for read-after-write. The old `/rest/api/3/search` "is currently being removed". |

- All of these accept basic auth or OAuth scope `write:jira-work` / `read:jira-work`. Granular
  scopes are listed as Beta.

### Idempotent upsert keyed on an external ID
- Issue entity property, for example `aidlc` = `{ "externalId": "EPIC-001" }`:
  - Settable through REST on any plan.
  - Searchable in JQL (`issue.property[key].path`) only when indexed by a Connect
    `jiraEntityProperties` or Forge `jira:entityProperty` module.
    https://developer.atlassian.com/cloud/jira/platform/jira-entity-properties/
  - A plain Actions script cannot index it, so a property alone can't be used to find the
    issue. That conclusion is inferred from the page, not stated, so it is **unverified**.
- Label, for example `aidlc-EPIC-001`: `labels = "x"` exact match works in JQL on every plan.
  https://support.atlassian.com/jira-software-cloud/docs/jql-fields/
  Users can see and edit it.
- Custom text field "External ID": custom fields are available on Free (pricing table).
  - On the enterprise site it needs a Jira admin to create it and add it to screens.
  - JQL text fields use `~` (fuzzy). Whether an exact-match operator exists for text custom
    fields is **unverified**.
- Repo-side mapping (a design option, not a source claim): write the Jira key back into the
  artifact's front matter through a follow-up PR. Then the repo is the index and the label or
  property is only a guard.
- Remote links are already idempotent through `globalId`.

### Rate limits
https://developer.atlassian.com/cloud/jira/platform/rate-limiting/ (page dated Nov 26, 2026)

- There are three layers: an hourly points quota, per-second burst limits, and per-issue write
  limits.
- Points quotas apply to Forge, Connect and OAuth 2.0 (3LO) apps, enforced from March 2, 2026.
  "API token-based traffic is not affected by this change"; it stays under burst limits.
  - The page does not say which bucket service-account OAuth client-credentials traffic falls
    into, so that is **unverified**.
- Burst defaults per tenant and endpoint: GET 100/s, POST 100/s, PUT 50/s, DELETE 50/s.
- Per issue: 20 writes per 2 s and 100 writes per 30 s. Batch writes to one issue (fields,
  property, remote links) with this in mind.
- Plan matters only for the Tier 2 per-tenant points pool: Free 65,000 points/hour, Standard
  100,000 + 10×users, Premium 130,000 + 20×users, Enterprise 150,000 + 30×users, capped at
  500,000. The default Tier 1 global pool is 65,000 points/hour for every plan. Free is not
  throttled differently for API-token scripts.
- On 429, honour `Retry-After`. `RateLimit-Reason` tells which limit was hit.

## 4. Atlassian Rovo MCP server

- GA, remote only: "Status: Generally Available". Endpoint `https://mcp.atlassian.com/v2/mcp`.
  Local clients go through the `mcp-remote` proxy.
  https://github.com/atlassian/atlassian-mcp-server
- Auth:
  - OAuth 2.1 is the default.
  - API token is "for headless, service-style, or non-interactive client setups". It is either a
    personal token (Basic) or a service-account API key (Bearer, scopes plus `read:me` and
    `read:account`).
  - API-token auth must be turned on by an org admin under Atlassian Administration → Rovo →
    Rovo MCP server → Authentication.
  - Tokens are not bound to a `cloudId`, so the client passes it.
  - "Some MCP tools may not be available" with API tokens.
  https://support.atlassian.com/atlassian-rovo-mcp-server/docs/configuring-authentication-via-api-token/
- Since 12 Nov 2026, service accounts can also use OAuth 2.0 client credentials (60-minute
  token) "without enabling API token authentication".
  https://developer.atlassian.com/cloud/rovo-mcp/changelog/
- Admin controls: a domain allowlist for OAuth clients and the API-token toggle. The IP allowlist
  is managed in Atlassian Administration. The external-sites policy needs Guard Standard.
  https://support.atlassian.com/security-and-access-policies/docs/control-atlassian-mcp-server-settings/
- Jira tools cover the sync:
  - `createJiraIssue`, `editJiraIssue`, `transitionJiraIssue`, `createJiraIssueLink`,
    `createJiraIssueRemoteIssueLink`, `editJiraEntityProperty`, `getJiraEntityProperty`,
    `getJiraIssueTypeMetaWithFields` and `searchJiraIssuesUsingJql`.
  - `delete_jira` and `manage_jira` are off by default.
  - No bulk-create tool is listed.
  https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/
- Cost: single-product reads and writes are free of Rovo credits. Enriched or cross-product
  tools cost 1 to 10 credits per call.
  https://support.atlassian.com/rovo/docs/rovo-usage-limits/
  No published MCP rate limit was found (**unverified**).
- Free plan:
  - The Jira pricing comparison lists "Rovo MCP Server" for Standard, Premium and Enterprise
    only, not Free.
  - Rovo itself is excluded from Free.
  - Community posts report both working and failing MCP calls on Free sites (**unverified**;
    not a primary source).
  https://www.atlassian.com/software/jira/pricing
- Service accounts:
  - "5 free" per organization. Guard Standard raises the limit to 250 and Enterprise to 1,000.
  - Service accounts don't count toward user limits and can't be provisioned from an IdP.
  - Whether a Free-only organization gets the 5 free service accounts is **unverified**.
  https://support.atlassian.com/user-management/docs/understand-service-accounts/
- Relevance: MCP adds an LLM to a deterministic job, has no bulk create and needs extra admin
  approval. For a post-merge mirror, REST is simpler. MCP is better suited to interactive agents
  that read Jira.

## 5. GitHub integration ("GitHub for Atlassian", formerly "GitHub for Jira")

- Setup: a Jira site admin installs the app and a GitHub organization owner connects the org.
  You can pick specific repositories.
  https://support.atlassian.com/jira-cloud-administration/docs/integrate-with-github/
- Linking: put the issue key in the branch name, the commit message or the PR title. Branches,
  commits, PRs, builds and deployments then show in the development panel, the board and JQL,
  and can trigger automation. The Code tab shows only PRs linked in the last 30 days. It links
  existing issues; creating issues is not described.
  https://support.atlassian.com/jira-cloud-administration/docs/use-the-github-for-jira-app/
- Smart Commits need the GitHub and Jira emails to match, with GitHub's "Keep my email addresses
  private" turned off.
  https://support.atlassian.com/jira-cloud-administration/docs/github-integration-faq/
- The old public repo `atlassian/github-for-jira` is marked DEPRECATED and moved to a private
  repo. The app is still offered and maintained by Atlassian.
  https://github.com/atlassian/github-for-jira
- Jira Free: the app is not on Atlassian's list of apps incompatible with Free.
  https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/
- Personal GitHub accounts: the docs cover organizations only. Community reports conflict
  (**unverified**). A free GitHub organization is the safe choice; that it works is inferred,
  since the docs say "any GitHub organization".
- Fit: it can replace the sync's code-to-issue links (PRs, branches, commits). It requires the
  Jira key to be in the PR title or branch after the issue exists. The custom sync still owns
  creating and updating epics, stories and tasks, plus remote links to ADR and spec files.

## 6. Portability to the enterprise site

| Area | What changes | Source |
| --- | --- | --- |
| Accounts and tokens | Admins can block members from creating or using API tokens and can force expiry (Guard Standard). Use a service account, not a personal token. Enterprise includes Guard Standard. | https://support.atlassian.com/security-and-access-policies/docs/authentication-policy-settings-for-your-organizations/ , https://support.atlassian.com/security-and-access-policies/docs/set-api-token-access/ |
| Base URL | Scoped and service-account credentials must use `https://api.atlassian.com/ex/jira/{cloudId}`. Use it on Free too. | https://support.atlassian.com/user-management/docs/manage-api-tokens-for-service-accounts/ |
| IP allowlist | Premium and Enterprise. It applies to Jira REST requests. GitHub-hosted runners have no fixed egress IP, so you may need self-hosted or static-IP runners, or a per-credential allowlist for the service account. Only Connect, Forge and OAuth 3LO apps are exempt. | https://support.atlassian.com/security-and-access-policies/docs/specify-ip-addresses-for-product-access/ , https://support.atlassian.com/atlassian-cloud/kb/what-is-the-scope-of-ip-allowlists-in-atlassian-cloud/ |
| Permissions and security | Real permission schemes and issue-level security. The service account needs Browse, Create, Edit and Link issues on the target project. Free hides these problems because everyone is admin. | https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/ , OpenAPI spec |
| Schema | Different issue type IDs, `customfield_` IDs, required fields, workflows and transition names. Possibly extra hierarchy levels above Epic or a renamed Epic level. | https://support.atlassian.com/jira-cloud-administration/docs/configure-the-issue-type-hierarchy/ |
| MCP | An admin must enable API-token or service-account auth. The domain allowlist, external-sites policy and tool groups are admin-controlled. | https://support.atlassian.com/security-and-access-policies/docs/control-atlassian-mcp-server-settings/ |
| Apps | GitHub for Atlassian needs a Jira site admin and a GitHub org owner. Enterprise app approval processes apply. | https://support.atlassian.com/jira-cloud-administration/docs/integrate-with-github/ |
| Data residency | Standard and above. Whether it changes API base URLs is **unverified** (it is not expected to). | https://www.atlassian.com/software/jira/pricing |
| Rate limits | Same burst and per-issue limits. A larger per-tenant points pool, but API-token traffic is not points-metered anyway. | https://developer.atlassian.com/cloud/jira/platform/rate-limiting/ |

### What to externalise as configuration
Not source claims; derived from the differences above.

- Site: `cloudId`, gateway base URL, and the auth mode (basic personal, service-account Bearer,
  or OAuth client credentials). Credentials come from GitHub secrets.
- Project key and an issue-type mapping (artifact kind to issue-type name, resolved to an ID at
  runtime through `createmeta`).
- Field mapping (logical name to `customfield_` ID) and defaults for required fields.
- The external-ID strategy (label prefix, property key, or custom field) and the JQL template
  used for lookup.
- Link type names (for example "Blocks", "Relates") and the remote-link `globalId` scheme.
- Transition mapping (artifact status to transition name).
- Dry-run mode, rate-limit and retry settings, and the runner choice (hosted or static IP).
