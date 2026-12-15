# Research: what Jira's API allows for the setup assistant (2026-12-15)

Summary:

1. A script can apply, with one Jira administrator's API token, the project, its issue types, the
   groups and their members, the required-field defaults (read), the account ids, and the Automation
   rule's structure (create, update, enable, read), the last through the Automation REST API.
2. Always a browser (or an owner's hands): creating the Atlassian site (no public API for a Free
   site), the first service-account credential, the rule's hidden `Authorization` value (no
   documented way to write it, and it is lost on export or import), and reading the rule's audit log.
3. The Automation REST API refuses scoped API tokens (AUTO-2139) and service-account tokens
   (JRACLOUD-95867): it needs an unscoped personal token of a Jira administrator, so the scoped
   `manage:jira-configuration` token of the checklist cannot call it.
4. Smallest set: one unscoped personal API token of an administrator who is also an organization
   admin (Jira REST, Automation REST, invite through `POST /user`), plus, only for service accounts,
   organization membership reads and token expiry, one organization API key with scopes.
5. Not verified live (this ticket reads documentation, makes no call): whether the Automation REST
   API is open on Jira Free, how a hidden header is written, and what the rule's actor
   "Automation for Jira" is as an `ACCOUNT_ID`.

Method: documentation only, no call to any Jira site. The Jira REST v3 and Automation and
organization OpenAPI files were downloaded from Atlassian's own documentation hosts and read
locally; pages were fetched from developer.atlassian.com and support.atlassian.com. A source
marked "(snippet)" is a search result whose page body I could not open: treat it as a lead.
"Not found" means the primary documentation is silent. Terms follow `GLOSSARY.md`.

## Already applied by `product/scripts/jira-site.ts` (not researched again)

The issue type `Review`, its workflow and workflow scheme mapping, the groups and their members, and
the "request changes" screen (`product/scripts/jira-site.ts`, header comment).

## Table

Credentials, by the name used below:

- **Scoped token**: a personal API token created with scopes (id.atlassian.com), sent as basic
  authentication to `https://api.atlassian.com/ex/jira/{cloudId}/...` [S15].
- **Unscoped token**: a personal API token without scopes, basic authentication, either to the
  site URL or to `api.atlassian.com` [S2, S15].
- **Org key**: an organization API key, with or without scopes, as a Bearer token on
  `api.atlassian.com/admin/...`; created by an organization admin at Atlassian Administration,
  Organization settings, API keys [S19, S24].
- **SA token**: a service account's API token or OAuth 2.0 credential [S16, S17].

| # | Setting (source in the repository) | Endpoint that writes it | Credential | Free vs Standard / Premium | What a person still does in a browser |
|---|---|---|---|---|---|
| 1 | The administrator's token (checklist line 1; Adoption Jira step 3; Prerequisites "Tokens") | None: "The page doesn't say whether tokens can be created through an API" [S15]; the Organization API collection lists, reads and revokes tokens but has no create [S18] | Not applicable | Same | Creates the scoped token at id.atlassian.com; expiry 1 to 365 days, default one year; scopes cannot be changed after creation [S15, S16] |
| 2 | Reading a token's own expiry and scopes (preflight.md:115 "A Jira token's expiry is not readable") | Not with the token itself: no introspection endpoint found [S15]. An organization admin can read it: `GET /orgs/{orgId}/api-tokens` returns `expiresAt`, `lastActiveAt`, `scopes` (empty array = unscoped) [S18]; service accounts: `GET /orgs/{orgId}/service-accounts/{id}/api-tokens` [S18] | Org key with `read:tokens:admin` (user tokens) or `read:service-accounts-tokens:admin` (service accounts) [S18] | Org API keys: "All plans" [S24]; whether the token endpoints answer on Free: not found | Creates the org key; the key lasts at most a year [S24] |
| 3 | Inactivity of a personal token (not in the repository) | None | None | Same | Revocation after 90 days without a successful call, for personal tokens with or without scopes, from 1 March 2027; service-account and OAuth tokens excluded; an email 30 days before [S21, S20] |
| 4 | A Jira site (sandbox: `aidlc-sandbox.atlassian.net`; corporate: exists) | A provisioning call exists only for Enterprise: `POST https://api.atlassian.com/admin/installations/v2/orgs/{orgId}/products` with an `offeringId` from "your Enterprise Advocate" and an order within 10 minutes [S25]. No API for a Free site found | Org key (Bearer) [S25] | Free: not found. Standard / Premium: not documented there. Free sites are deactivated when inactive [S31] | Signs up for the Free site; chooses its subdomain, which cannot be changed later [S31] |
| 5 | The cloud id (`jira.cloud_id`; Adoption Jira step 1) | `GET https://{site}/_edge/tenant_info`, which the Automation base-paths page names for it [S2]. The OAuth `accessible-resources` route needs 3LO: not applicable | None needed for tenant_info [S2] (anonymous access: not stated, not found) | Same | Nothing |
| 6 | The project `AIDLC`, company-managed (`jira.project_key`; Adoption Jira step 1) | `POST /rest/api/3/project` with `projectTypeKey: "software"` and `projectTemplateKey` one of `com.pyxis.greenhopper.jira:gh-simplified-scrum-classic`, `...gh-simplified-kanban-classic`, `...gh-simplified-basic`, `...gh-simplified-agility-*` (the `-classic` ones are company-managed; the `agility` and `basic` ones: not stated in the endpoint's text) [S13] | Scoped token with `manage:jira-configuration` (the beta granular pair is `write:project:jira`, `read:project:jira`) [S13]; permission Administer Jira [S13] | Not found (the description names no plan); Jira Software must be installed on the site [S13] | Nothing, once the site exists |
| 7 | The issue types' ids (`jira.issue_types.epic/story/task`; preflight `jira.project`) | Read only: `GET /rest/api/3/issuetype/project?projectId=` [S13]; or `GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes` [S13] | Scoped token with `read:jira-work` [S13]; Browse projects or Administer Jira on the first; Create issues on the second [S13] | Same | Nothing |
| 8 | Required fields of a project and their allowed values (`jira.required_field_defaults`; `customfield_10042` in `sandbox.yaml`) | Read: `GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes/{issueTypeId}`; each field has `required`, `hasDefaultValue`, `defaultValue`, `allowedValues`, `fieldId` [S13] | Scoped token with `read:jira-work`; the caller needs Create issues in the project [S13] | Same | A person (or the company) decides which value the Product should default to; the API only lists the choices |
| 9 | The product's account id (`jira.product_account_id`; `roles.<role>.jira_account_ids`) | Read: `GET /rest/api/3/myself` for the token's own account; `GET /rest/api/3/user/search?query=<email>` for another [S13] | Scoped token with `read:jira-user`; the second needs Browse users and groups [S13] | Same | Nothing for the lookup. The search response is filtered by each user's privacy settings: a hidden email address is omitted from the returned object [S13, S23]; whether a search by that email still finds the user: not found [S23]. The account id itself "is not restricted by profile visibility settings" [S23]; a person who is not found gives their account id from their profile |
| 10 | Inviting a holder who has no Jira account yet (Adoption Jira step 2; checklist line 3) | `POST /rest/api/3/user` with `emailAddress` and `products` (empty array: no product access); "the caller has to be an organization admin" [S13]. Organization route: Invite users to an organization (v2), added 13 January 2026, with groups in the invitation; v1 stopped working after 30 June 2026 [S20] | Jira route: scoped token with `manage:jira-configuration` or unscoped token, of an organization admin [S13]. Organization route: Org key (scope names: not found) [S20] | v2 invite "is available to all customers with at least one paid subscription" [S20]: Free is not paid, so the organization route is unavailable on Free; the Jira route on Free: not found | The invited person accepts the email and sets up an account; and in the "centralized" organization experience the user must be invited to the site before joining a group [S22] |
| 11 | A group, and a member added to it (checklist line 3; Adoption Jira step 2; already applied by `jira-site.ts`) | `POST /rest/api/3/group`, `POST /rest/api/3/group/user` [S13] (known; listed for the credential) | Scoped token with `manage:jira-configuration`; site administrator [S13] | Free: the sandbox ran it. Free has no user roles and permissions ("every user is a admin") [S31] | Nothing |
| 12 | Groups synchronised from an identity provider (Adoption Jira step 2; Portability) | Membership of a SCIM-provisioned group is changed in the identity provider; the Jira call can answer "Cannot edit group memberships, as external user management is enabled" (JRACLOUD-67118, snippet) and AX-82 reports that adding an existing site user to a SCIM-synced group through the Jira REST API can still succeed (open bug, snippet) [S28]. The script must therefore only read such a group, never `POST /group/user` | Same as row 11 | Synchronisation needs Atlassian Guard (SCIM); not on Free (not found on a page; inferred from the plan tables) | The identity provider's administrator edits membership; `plan` must treat a missing member of a synchronised group as a report, not a step |
| 13 | Service account for the product's Jira account (`jira.authentication: bearer`; Prerequisites) | `POST /orgs/{orgId}/service-accounts` (`displayName` 6 to 30 characters, `permissionRules` with ARIs, `additionalGroups`); the spec marks it preview [S18] | Org key with `write:service-accounts:admin` [S18]; "Forge and OAuth2 apps cannot access" it [S18] | Five free service accounts per organization, more with Atlassian Guard [S16, S17]; not provisioned from an identity provider [S17] | Creates the first credential: no create-credential endpoint is in the API Access collection [S18]; the console is the documented route (Directory, Service accounts, Create credential) [S16]. The OpenAPI file also has no create for OAuth clients, only list, read, update, delete [S18] |
| 14 | The SA token's reach into Jira | Same endpoints as above; "Service accounts follow the same permission and scope rules as user accounts"; give it project roles and groups first; tokens "must always use the Platform API Gateway URLs" [S16] | SA token with at least one scope; scopes fixed at creation [S16] | Same as row 13 | Whether a service account may hold Administer Jira (to run `jira-site.ts`): not found. The Automation API refuses SA tokens (row 16) |
| 15 | Rule: create | `POST /rest/v1/rule` on `https://api.atlassian.com/automation/public/jira/{cloudId}/` (or `https://{site}/gateway/api/automation/public/jira/{cloudId}/`); body `rule` (same shape as the rule read back), optional `connections`; response 201 `{ruleUuid}`; a given `uuid` must be unique and v7 [S1, S2] | Unscoped personal token of a Jira administrator: "api.atlassian.com will only accept API tokens"; the page names no scope; AUTO-2139 "automation rest api end points do not work with scope-based API token", status Gathering Interest [S1, S2, S5]. Forge and OAuth 2.0 apps cannot call it [S1] | Rule Management API general availability 29 August 2025 [S4]; availability by plan: not found. Free sandbox: not verified | Nothing for the structure |
| 16 | Rule: credential of a service account | Same endpoints | SA tokens cannot: "the search for manual rule Automation API endpoint requires an API token created without any scopes. Service account API tokens, however, must have at least one scope"; "The same problem applies to ... Rule Management APIs" (JRACLOUD-95867, Gathering Interest, updated 7 December 2026) [S6] | Same | The rule is made or edited by a person's unscoped token |
| 17 | Rule: read, state, enable, update | `GET /rest/v1/rule/{ruleUuid}` (`state` ENABLED or DISABLED, `actor`, `authorAccountId`, `notifyOnError`, components); `GET` and `POST /rest/v1/rule/summary` (filter by trigger, state, scope); `PUT /rest/v1/rule/{ruleUuid}/state`; `PUT /rest/v1/rule/{ruleUuid}` (existing components need their ids); `DELETE` only for a disabled rule (3 March 2026) [S1, S4] | Same as row 15 | Same | Nothing. This is what preflight `jira.automation-rule` could read instead of "check by hand" (preflight.ts:1038-1047), but only with an unscoped administrator token, which no workflow holds (see Surprises) |
| 18 | Rule: owner and actor ("owner the operator", "actor Automation for Jira", checklist line 7) | Rule payload fields `authorAccountId` (owner), `actor` with `type` ACCOUNT_ID, EVENT_INITIATOR or SMART_VALUE, `collaborators`, `writeAccessType` OWNER_ONLY, UNRESTRICTED or SPECIFIED_USERS [S1]. Whether `authorAccountId` may differ from the caller, and which account id stands for "Automation for Jira": not found | Same as row 15 | Same | Possibly the first save in the browser, to learn the actor value: not verified |
| 19 | Rule: trigger "Work item transitioned" to Approved and Changes requested, condition, action "Send web request" (URL, method, body, headers), "Delay execution ... until we've received a response" | Components in the rule body; "To get the expected shape for a specific component, export a rule containing the component" [S1]. The shape of each component's `value` is not documented | Same as row 15 | Same | Makes the first rule by hand (or has the exported JSON), then the script writes copies |
| 20 | Rule: the hidden `Authorization` header (checklist line 7: "Hidden" ticked) | Write: not documented. The component `value` is free-form [S1]. Read: the OpenAPI text says `redactSensitiveFields` "such as the hidden header values in the send web request action ... If not set, no fields will be redacted" [S1], added 3 March 2026 [S4]; AUTO-2207 (Not a bug) and AUTO-2211 (Fixed, 22 July 2026) say the API returned such values in clear text [S7]; the support page says hidden values "can't be reversed" and "will be lost" when a flow is duplicated, exported or imported [S8]. Whether the current default hides them: not found | Same as row 15 | Same | Types the token into the rule in the browser, and again after every export, import or copy [S8]. No secret store: AUTO-1365, Under Consideration [S27] |
| 21 | Rule: "Notify on error" every time | `notifyOnError`: FIRSTERROR, EVERYERROR or NEVER [S1] | Same as row 15 | Free: email limit 100 per 24 hours, Free and trial only [S11] | The email arrives in the owner's mailbox; reading it is a person's |
| 22 | Rule: the audit log (preflight `jira.automation-rule`; checklist lines 7 and 9) | No endpoint in the Automation OpenAPI [S1]; the Data Center endpoint is not on Cloud; a community answer says there is none yet (snippet) [S29]. `GET /rest/api/3/auditing/record` is Jira's own audit log, scope `manage:jira-configuration` [S13]: whether it holds rule runs is not found | Not applicable | Jira audit logs are a Free limitation [S31] | Reads the rule's audit log in Project settings, Automation. The UI export is capped (30,000 entries) and entries are kept 90 days (snippet) [S29] |
| 23 | Rule: import from its exported JSON (`cuts.md:122`) | Create: `POST /rest/v1/rule` takes a payload "with the same structure as the get a rule by UUID response" [S1]. The community GA post (snippet) describes export by UUID then import with the UUID removed [S29]. Browser import: System, Automation flows, Import flows, global administrator, JSON of 5 MB or less, flows arrive disabled, "Import flow owners" keeps owners that exist on the site, an existing name becomes "Copy of ..." [S9] | API: row 15. Browser: global administrator [S9] | Plans: not found | Re-types the hidden header (row 20), enables the rule if imported in the browser; checks the status and issue-type references, which "often don't map" between sites [S9] |
| 24 | Rule: enabling it | `PUT /rest/v1/rule/{ruleUuid}/state` with `value` ENABLED [S1]; create-from-template takes `state` (14 July 2026) [S4]. A rule with a connection not owned by the caller is created disabled and cannot be enabled [S1] (a "Send web request" action with a header uses no connection: not stated) | Same as row 15 | Same | Nothing |
| 25 | The Automation quota (Adoption Jira step 7; checklist line 8) | Not a setting. Free: "150 per subscription" steps a month; Standard 400, Premium 750, Enterprise 1,000, per user; pooled by organization [S10]. Each trigger, condition, action, branch or loop that runs is one step [S10] | Not applicable | Free flows "stop running" at 100%; pay-as-you-go is billed at $0.50 per 1,000 steps; usage billing began 3 December 2026 [S10]. The Atlassian licensing page says 150 "per user" for Free [S30 snippet]: confirm in Atlassian Administration | Reads the usage in Atlassian Administration |
| 26 | Rate limits for a script of some tens of calls | Jira REST: API-token traffic "is not affected" by the points-based quota and "will continue to be governed by existing burst rate limits": per tenant, endpoint and method, paid GET and POST 100 requests per second, PUT and DELETE 50; Free 25 and 12; a 429 carries `Retry-After`; writes to one issue are capped at 20 per 2 seconds [S14]. Automation REST: no rate limit stated [S1, S3]. Organization API: 429 with `X-RateLimit-*` headers, numbers only for some endpoints [S19] | Not applicable | Free is 4 times lower per second than paid [S14]. Tens of calls, one after another, do not meet 12 per second | Nothing |
| 27 | Done transition whose screen requires a field (Adoption Jira step 8) | Read: `POST /rest/api/3/workflows` (bulk get) and `GET /rest/api/3/workflows/search`; write: `POST /rest/api/3/workflows/update` [S13]; the transition screen's fields: not researched further | Scoped token with `manage:jira-configuration` [S13] | Same | Decides the default of the field |
| 28 | `jira.site` check (preflight.ts:999) | The script's own `plan`; the scripts' token lacks `manage:jira-configuration`, so the check is "check by hand" [preflight.ts:1007-1010] | Scoped token with `manage:jira-configuration` | Same | The administrator runs `plan` |
| 29 | `jira.project` and `gate.jira-token` checks | `GET /project/{key}`, and the Review statuses [preflight.ts:968-996, 1031-1037] | Scoped token `read:jira-work` [S13] | Same | Nothing |
| 30 | The proxy reviewer's GitHub tokens (checklist lines 4 to 6; Adoption Jira step 4) | Out of scope: GitHub, not Jira | | | |

## One sitting

Can one credential of a Jira administrator apply everything that has an API?

- **Almost.** An unscoped personal API token of a person who is Administer Jira and organization
  admin reaches the Jira REST API (project, types, groups, `POST /user`), the Automation REST API
  (rule create, read, enable, update) and the cloud id lookup, over `api.atlassian.com`. A scoped
  token reaches every Jira REST row but not the Automation rows (S5). So the sitting needs the
  administrator's token to be unscoped, which contradicts the checklist's choice of a scoped one
  (checklist line 1).
- **Not the organization API.** Service accounts, the organization's token listing and the
  Enterprise site provisioning take an organization API key, a second credential (S18, S19, S25).
- **A person's hands remain** for: the site, a service account's first credential, the hidden header's
  value, and the reading of the audit log.

## Surprises and open points

1. **Scoped tokens cannot reach the Automation REST API** (AUTO-2139, JRACLOUD-95867), yet the
   checklist makes the administrator's token a scoped one
   (`product/config/environments/jira-checklist.md:12-17`) and the Preflight's tokens are scoped, so
   `jira.automation-rule` cannot be turned into a read (`product/scripts/core/preflight.ts:1038-1047`,
   `docs/how-it-works/preflight.md:113-115`) without a new, unscoped credential in a workflow.
   Giving a workflow an unscoped administrator's token to read the rule is against the principle that
   "no workflow ever holds" the administrator's token (checklist line 15). The decision belongs to a
   later ticket.
2. **Reading the rule may return the dispatch token in clear.** The Automation OpenAPI says no field is
   redacted unless `redactSensitiveFields=true` (S1); two bug reports say the API returned header
   values in clear (S7). Any script that reads the rule must pass that parameter. Not verified:
   whether the default has changed since the fix of July 2026.
3. **The step count is three, not two.** The usage page says a trigger and a condition that runs
   each count as one step (S10), so a decision costs trigger, condition and web request.
   `product/config/environments/jira-checklist.md:79`, `docs/adoption/jira.md:123` and
   `docs/adoption/early-checks.md:104` say two. On Free (150 steps a month) that is 50 decisions, not
   75. Not verified live: the Free sandbox's usage page.
4. **The Free allowance is "per subscription" on the support page and "per user" on the pricing page**
   (S10, S30): the pages disagree.
5. **A personal token is revoked after 90 days of inactivity, from 1 March 2027** (S20, S21). The
   administrator's token (checklist line 1) is used rarely, and "A Jira token's expiry is not readable"
   (`docs/how-it-works/preflight.md:115`) is true only of the token itself: an organization admin can
   read `expiresAt` and `lastActiveAt` with an org key (S18).
6. **The Free sandbox has no Atlassian Guard**: synchronised groups, the v2 invite API and more than
   five service accounts are not available there (S16, S20, S31). The Adoption guide's step 2 (a
   synchronised group of the company) has therefore no sandbox counterpart, as it already says
   ("Unverified", `docs/adoption/jira.md`, step 2).
7. **`docs/adoption/prerequisites.md:52` requires Standard or Premium**, while the sandbox is Free:
   the Automation REST API's plan availability is not documented, so a script written against the
   Free sandbox proves nothing about Standard, and the other way round (S1, S4).
8. **Service accounts cannot call the Automation API** (S6), so `jira.authentication: bearer` (a
   service account's token) works for the Jira REST scripts and the mirror, not for a script that
   would manage the rule (`product/config/environments/sandbox.yaml:67-68`).
9. **Not found:** the shape of a "Send web request" component's `value` (export a rule to see it), a
   documented way to write a hidden header, the rule actor's account id for "Automation for Jira", and
   whether the Automation REST API is open on Jira Free.
10. **What an import from the rule's exported JSON would take** (`.scratch/release-1/cuts.md:122`):
    keep the exported rule's JSON in the Product with the hidden header blanked; an unscoped token of
    a Jira administrator (browser import: a global administrator); `POST /rest/v1/rule` with the
    `uuid` removed or a fresh v7, then `PUT .../state` to enable; then a person types the dispatch token
    into the hidden header (it is lost on export and import, S8) and the Preflight still cannot prove it
    without a call. So an import saves the rule's structure, not the token: the register's own phrase
    "the token is still typed in by hand" holds.

## Sources

- S1 Automation REST OpenAPI: https://dac-static.atlassian.com/cloud/automation/swagger.v3.json;
  reference: https://developer.atlassian.com/cloud/automation/rest/api-group-rule-management/
- S2 https://developer.atlassian.com/cloud/automation/api/base-paths/
- S3 https://developer.atlassian.com/cloud/automation/security/authentication/ and
  https://developer.atlassian.com/cloud/automation/rest/intro/
- S4 https://developer.atlassian.com/cloud/automation/api/changelog/
- S5 https://jira.atlassian.com/browse/AUTO-2139
- S6 https://jira.atlassian.com/browse/JRACLOUD-95867
- S7 https://jira.atlassian.com/browse/AUTO-2207 and https://jira.atlassian.com/browse/AUTO-2211
- S8 https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/
- S9 https://support.atlassian.com/jira-software-cloud/docs/import-and-export-automation-rules
- S10 https://support.atlassian.com/cloud-automation/docs/how-is-my-usage-calculated/
- S11 https://support.atlassian.com/cloud-automation/docs/automation-service-limits/
- S13 Jira Cloud REST v3 OpenAPI: https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json;
  scope definitions: https://developer.atlassian.com/cloud/jira/platform/scopes-for-oauth-2-3LO-and-forge-apps/
- S14 https://developer.atlassian.com/cloud/jira/platform/rate-limiting/
- S15 https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/
- S16 https://support.atlassian.com/user-management/docs/manage-api-tokens-for-service-accounts/
- S17 https://support.atlassian.com/user-management/docs/understand-service-accounts/
- S18 API Access OpenAPI: https://developer.atlassian.com/cloud/admin/api-access/swagger.v3.json
- S19 https://developer.atlassian.com/cloud/admin/api-access/rest/intro/
- S20 https://developer.atlassian.com/cloud/admin/changelog
- S21 https://support.atlassian.com/atlassian-account/docs/what-happens-to-inactive-api-tokens/
- S22 https://support.atlassian.com/atlassian-cloud/kb/how-to-invite-users-to-a-jira-cloud-site-and-then-add-users-to-groups-via-rest-api-on-an-organization-with-the-centralized-organization-experience
- S23 https://developer.atlassian.com/cloud/jira/platform/profile-visibility/
- S24 https://support.atlassian.com/organization-administration/docs/manage-an-organization-with-the-admin-apis/
- S25 https://developer.atlassian.com/cloud/admin/cookbook-install-apps-products/
- S27 https://jira.atlassian.com/browse/AUTO-1365
- S28 (snippet) https://jira.atlassian.com/browse/AX-82 and https://jira.atlassian.com/browse/JRACLOUD-67118
- S29 (snippet) community answer on the audit log:
  https://community.atlassian.com/forums/Jira-questions/Is-It-Possible-to-Retrieve-Jira-Automation-Rule-Information-via/qaq-p/3196976;
  GA post: https://community.atlassian.com/forums/Automation-articles/Automation-Rule-Management-API-is-now-Generally-Available/ba-p/3115881
- S30 (snippet) https://www.atlassian.com/licensing/usage-based-pricing
- S31 https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/ and the
  earlier note `docs/research/2026-11-29-sandbox-jira-free.md`
