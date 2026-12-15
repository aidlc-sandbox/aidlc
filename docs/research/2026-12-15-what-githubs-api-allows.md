# What GitHub's API allows for the setup assistant

Researched on 2026-12-15 for the setup assistant. Question: for every setting the Product requires
of GitHub, can an API apply it, with which credential, and what is left to a person?

## Summary

1. A script holding one credential of an organization owner (a classic token with `admin:org` and
   `repo`, or the `gh auth login` OAuth token refreshed with `admin:org`) can apply, end to end,
   every organization and repository setting of the checklist: the Actions policy, the workflow
   token, fork approval, retention, the interaction limit, teams, invitations, repositories,
   variables, environments with their branch policies and secrets, rulesets, collaborators.
2. Always a browser: creating the organization (outside an enterprise), creating and
   installing-with-consent each GitHub App (the manifest flow ends in a click), generating a
   private key, accepting a new App permission, creating any fine-grained token, approving a
   pending token request with an owner's own credential, accepting an invitation as the Proxy
   reviewer unless it already holds a token, and the Claude subscription steps.
3. Nothing short of a browser session creates a fine-grained token (no endpoint exists in the REST
   description), and the approval of a token request is an endpoint that only a GitHub App may
   call (the owner's OAuth or classic token gets 404).
4. The smallest set of credentials: one owner's classic token (or `gh` OAuth token) for the API
   part, plus the browser sessions of the owner, of the Proxy reviewer account and of the
   Copilot-token account, plus `claude setup-token` run by the subscription's owner. No App is
   needed to apply the checklist; the two decided Apps are the Product's runtime credentials.
5. GitHub Free against GitHub Enterprise Cloud changes what can be set, not which API sets it:
   organization rulesets answer 403 on Free, enterprise policies can lock the organization's
   Actions and token settings, and Enterprise Managed Users move account creation to the identity
   provider.

## How to read the tables

- "Write" is the endpoint that applies the setting. "Read" endpoints are the Preflight's.
- Credential columns use GitHub's own names. Fine-grained token (FG) and GitHub App (App)
  permissions come from the data files that generate GitHub's two "permissions required" pages
  (sources S1 and S2); their names are quoted as written. Classic scopes come from the REST
  descriptions (S3). "OAuth" is the token of `gh auth login`, which asks for `repo`, `read:org`
  and `gist` (S29), and is a classic-style token: it is refused what its scopes do not cover.
- "Verified live" means a `GET` against `aidlc-sandbox` with the developer's own `gh` token. No
  call wrote anything. That token carries `admin:org, delete_repo, gist, repo, workflow`.
- "Not found" means the page or description was opened and says nothing on the point. "No API"
  means the endpoint is absent from GitHub's REST description of 2026-03-10 (S3), which is a
  weaker statement than a page saying so; the page is named when one exists.
- Plan differences: Free is GitHub Free for organizations, GHEC is GitHub Enterprise Cloud.

## Table 1. The organization

| # | Setting (repository source) | Write endpoint | Credentials that may call it | Free vs GHEC | A person must still | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1.1 | Create the organization (prerequisites step 1; checklist 1) | Free: no API (the page lists only the browser steps). GHEC: GraphQL `createEnterpriseOrganization` (input `enterpriseId`, `login`, `profileName`, `billingEmail`, `adminLogins`) | GHEC: a user token (the caller becomes owner) or an App installed on the enterprise; scope not stated in the schema text | Differs: Free has the browser only; GHEC has the mutation. The creation of an organization in an enterprise is listed as a sudo-mode action | Free: click through "New organization". GHEC: sudo mode (browser), and an enterprise owner | S25, S26, S10 |
| 1.2 | Plan (checklist 1) | PATCH `/orgs/{org}` has `billing_email` only, no plan field | n/a | Free is chosen at creation. GHEC seats and plan come from the enterprise contract | Choose or change the plan in billing settings (browser) | S3 (`PATCH /orgs/{org}`), S25 |
| 1.3 | Read the plan (Preflight `github.organization`) | Read: `GET /orgs/{org}` returns `plan.name`; verified live (`free`) | Classic/OAuth `admin:org` for full details; an App needs the "Organization plan" permission | Same | Nothing | S3, S36 |
| 1.4 | Allowed actions and patterns; full-SHA pinning (checklist 4; github.md 1) | `PUT /orgs/{org}/actions/permissions` (`enabled_repositories`, `allowed_actions`, `sha_pinning_required`) then `PUT .../permissions/selected-actions` (`github_owned_allowed`, `verified_allowed`, `patterns_allowed`) | Classic/OAuth: `admin:org`. FG: org "Administration" write. App: org "Administration" write. Both read with "Administration" read | `patterns_allowed` "only applies to public repositories" (S3). An enterprise policy can restrict to enterprise actions or require SHA pinning, and an org cannot enable what the enterprise disabled | An enterprise owner sets the enterprise policy (API exists too: `PUT /enterprises/{e}/actions/permissions`, scope `admin:enterprise`) | S1, S2, S3, S14 |
| 1.5 | Workflow token default permissions and right to approve pull requests (checklist 5; github.md 1) | `PUT /orgs/{org}/actions/permissions/workflow` (`default_workflow_permissions`, `can_approve_pull_request_reviews`) | Classic/OAuth: `admin:org`. FG and App: org "Administration" write | An enterprise policy can fix the default; the more permissive setting "cannot be chosen as the default for individual organizations" (S14) | Nothing in the organization; the enterprise owner on GHEC | S1, S2, S3, S14 |
| 1.6 | Approval of fork pull requests (checklist 6) | `PUT /orgs/{org}/actions/permissions/fork-pr-contributor-approval` (`approval_policy`: `first_time_contributors_new_to_github`, `first_time_contributors`, `all_external_contributors`) | Classic/OAuth: `admin:org`. FG and App: org "Administration" write | For private/internal repositories a second endpoint, `.../fork-pr-workflows-private-repos`, answers 403 "managed by the enterprise owner" when an enterprise sets it (S4). Verified live: policy `all_external_contributors` | Nothing | S1, S2, S3, S4, S36 |
| 1.7 | Actions retention (checklist 7; github.md 1) | `PUT /orgs/{org}/actions/permissions/artifact-and-log-retention` (`days`) | Classic/OAuth: `admin:org`, or the FG permission "Actions policies" (S3 says so) or "Administration". App: org "Administration" write | Enterprise caps: 1 to 400 days for private and internal repositories (S14). Verified live: `days: 90`, `maximum_allowed_days: 400` | Nothing | S1, S2, S3, S14, S36 |
| 1.8 | Actions actor policy (github.md 2) | `POST /orgs/{org}/actions/policies` (a ruleset-shaped policy with the rule `restrict_actions_actors`, `allowed_actors` of type `Team`, `User`, ...); `PUT`/`DELETE` by `policy_id` | FG and App: org "Administration" write (even for the `GET`s). Classic scope: not found | Verified live: `GET /orgs/aidlc-sandbox/actions/policies` answers 200 on Free. The `evaluate` enforcement is Enterprise only (S34). Preview or GA status: the pages disagree (S34 search note) | Nothing | S1, S2, S34 |
| 1.9 | Interaction limit (checklist 8) | `PUT /orgs/{org}/interaction-limits` (`limit`, `expiry`: `one_day` to `six_months`); `DELETE` to lift | Classic/OAuth: `admin:org` (the live `GET` lists `X-Accepted-OAuth-Scopes: admin:org`). FG and App: org "Administration" write. Caller must be an organization owner | Same. It applies to public repositories only, overwrites every repository-level limit (S19); the per-repository "Issues: collaborators only" has no org-level API | Renew before 2027-06-07 (a script can; no reminder exists). Verified live: `collaborators_only`, expires 2027-06-07 | S1, S2, S19, S36 |
| 1.10 | Organization secrets: none (checklist 9) | Read only: `GET /orgs/{org}/actions/secrets` (`total_count`) | Classic/OAuth: `admin:org` (+`repo` for private). FG and App: org "Secrets" read | Same | Nothing | S1, S2, S3 |
| 1.11 | Policy on fine-grained and classic tokens (prerequisites step 4) | No API found: the pages describe the settings (Restrict access; Require approval or not; maximum lifetime) in the browser | n/a | GHEC: an enterprise owner can fix each option for all organizations ("Organizations cannot override this setting"), and sets a maximum lifetime; default 366 days for fine-grained tokens, none for classic | An organization owner sets it in Settings, Personal access tokens | S7, S15 |
| 1.12 | Approval of a pending fine-grained token request (prerequisites step 4) | `POST /orgs/{org}/personal-access-token-requests/{pat_request_id}` (`action`: approve or deny; bulk `POST /orgs/{org}/personal-access-token-requests`) | "Only GitHub Apps can use this endpoint" (S9). App: org "Personal access token requests" write. FG and classic: not usable. Verified live: the owner's OAuth token gets 404 on the list | Same. Owners' own tokens need no approval under the default policy, but a machine account is a member, not an owner | An owner approves in the browser, unless a GitHub App holding that organization permission calls the endpoint (a third permission the two decided Apps do not hold) | S2, S8, S9, S36 |
| 1.13 | What an enterprise policy can override (portability of every row above) | Enterprise endpoints exist for Actions permissions, workflow token, fork approval, retention (`/enterprises/{e}/actions/permissions/...`) | Classic/OAuth: `admin:enterprise` | GHEC only: allowed actions, SHA pinning, token defaults, fork approval, retention, token policies, repository creation | The enterprise owner | S3, S14, S15 |

## Table 2. Teams, members and the Proxy reviewer account

| # | Setting | Write endpoint | Credentials that may call it | Free vs GHEC | A person must still | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 2.1 | A closed team per Role (checklist 2; github.md 3) | `POST /orgs/{org}/teams` (`name`, `privacy: closed`, `parent_team_id`); `PATCH`, `DELETE` by slug | FG and App: org "Members" write. Classic: scope not stated in the endpoint text (the sandbox's `admin:org` reads teams). The caller must be a member, and owners may limit team creation | Same on both plans. On GHEC with Enterprise Managed Users, team membership can be synchronised from the identity provider | Nothing | S1, S2, S3 |
| 2.2 | Team membership (checklist 2) | `PUT /orgs/{org}/teams/{team_slug}/memberships/{username}` (`role`) | FG and App: org "Members" write | Same. A non-member gets an invitation; sudo-mode actions include "adding members or team members directly" and changing team roles | The invitee accepts (2.3) | S1, S2, S10 |
| 2.3 | Invitation to the organization (checklist 3) | `PUT /orgs/{org}/memberships/{username}`, or `POST /orgs/{org}/invitations` (`invitee_id` or `email`, `role`, `team_ids`) | FG and App: org "Members" write. Owner only. Limits: 50 invitations a day, 500 if the organization is a month old or paid | Same. EMU: not applicable, accounts come from SCIM (2.6) | The invitee accepts: by e-mail link, or by `PATCH /user/memberships/orgs/{org}` with the invitee's own token (FG org "Members" write), which needs a token the machine account does not have yet. Sending invitations is a sudo-mode action in the browser; whether sudo mode applies to the API call is not found | S1, S3, S10, S20 |
| 2.4 | Read a member's state (Preflight `github.proxy-reviewers`) | Read: `GET /orgs/{org}/memberships/{username}` | FG and App: org "Members" read; classic `read:org` | Same | Nothing | S1, S2 |
| 2.5 | Machine accounts under GitHub's terms (prerequisites steps 4, 5; ADR-0014) | No API: an account is created in the browser | n/a | Terms B.3: "You must be a human to create an Account"; "Accounts registered by 'bots' or other automated methods are not permitted"; machine accounts are allowed when "set up by an individual human who accepts the Terms", "used exclusively for performing automated tasks", and the owner "is ultimately responsible". One free machine account besides one free personal account per person. | A human registers each machine account, in a browser, with an e-mail address and (for the token) a session | S11 |
| 2.6 | Machine accounts under Enterprise Managed Users | GHEC: SCIM `POST /scim/v2/enterprises/{enterprise}/Users` creates an external identity (the user is then provisioned by the identity provider) | The SCIM provisioning token of the enterprise's setup user (its scope is not stated on the pages read: not found) | GHEC only. Regular managed users are provisioned by SCIM from the identity provider (S13). Managed users "cannot create public content or collaborate outside your enterprise" (S12). GitHub's pages do not mention machine accounts under EMU: "not found". The IdP-side account is the person's task | Create the identity at the IdP; identity management, not GitHub | S12, S13, S15, S3 |

## Table 3. GitHub Apps

| # | Setting | Write endpoint | Credentials that may call it | Free vs GHEC | A person must still | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 3.1 | Registering an App with a manifest (prerequisites step 6; checklist 10, 11) | Step 1 (browser): `POST https://github.com/organizations/{ORG}/settings/apps/new` with the form field `manifest` (and optional `state`); personal account: `https://github.com/settings/apps/new`. Step 3 (API): `POST /app-manifests/{code}/conversions` | Step 3 needs no authentication (the code is the secret; the page is silent, the REST description lists no security scheme) and returns `id`, `pem`, `webhook_secret` (the page text lists these three). The code expires after one hour | Same on both | The owner, logged in, clicks "Create GitHub App" in the browser. The manifest presets name, URL, webhook attributes, `redirect_url`, `callback_urls`, `public`, `default_events`, `default_permissions`, `setup_url`, `request_oauth_on_install`; it does not install the App | S5, S3 |
| 3.2 | A command-line script running the flow with a local redirect | `redirect_url` is "the full URL to redirect to"; the page does not say whether `http://localhost` is accepted, nor whether a script may serve it: not found. A script can serve the form, open the browser and receive the code on a local port | n/a | n/a | The click, in the owner's browser; the script then converts the code and stores `pem` and the App id | S5 (silent on localhost) |
| 3.3 | An App owned by an organization | The URL of step 1 above, with the organization's name. Who may register it (owner, or a narrower role) is not stated on the page: not found | n/a | Same | The click | S5 |
| 3.4 | Installing an App on all repositories (checklist 10, 11) | Free and GHEC: no API for an ordinary organization installation (the installation page in the browser; `GET /orgs/{org}/installations` reads). GHEC with an enterprise-owned organization: `POST /enterprises/{enterprise}/apps/organizations/{org}/installations` (`client_id`, `repository_selection: all`) | That endpoint "can only be called by a GitHub App installed on the enterprise" with the enterprise permission "Enterprise organization installations" write; it also approves a pending installation request or update | Differs: only GHEC with an enterprise-owned organization has an API | An owner installs in the browser on Free; on GHEC the API needs an App already installed on the enterprise, itself a browser step | S2, S16, S36 |
| 3.5 | Accepting a new permission on an installation (checklist 10: sudo mode) | No API: "each account where the app is installed will need to approve the new permissions"; the page names only a webhook to learn of it. GHEC: the enterprise endpoint above says a pending update is approved by the call | See 3.4 | Same as 3.4 | An organization owner in the browser. The sudo-mode page does not name this action; the checklist's claim of sudo mode is not confirmed by GitHub's page (not found) | S17, S16, S10 |
| 3.6 | Creating a private key | No API: "Click New key" in the App's settings; up to 25 keys; a replacement is generated before the old one is deleted | n/a | Same | The App's owner, in the browser, saves the downloaded `.pem` | S18 |
| 3.7 | Reading an installation's permissions (Preflight `github.agent-app`, `provisioning-app`) | Read: `GET /orgs/{org}/installations`; verified live: both installations, `repository_selection: all`, permissions as the checklist lists | FG and App: org "Administration" read; classic `admin:org`, `read:org` or `write:org` | Same | Nothing | S1, S36 |

## Table 4. Tokens no script can mint

| # | Setting | Write endpoint | Credentials that may call it | Free vs GHEC | A person must still | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 4.1 | A fine-grained token: the Proxy reviewer's two, the Copilot token (prerequisites step 4, Tokens table) | No API: no endpoint creates, rotates or renews a personal access token in the REST description. The browser form can be prefilled by URL parameters (`expires_in` 1 to 366 or `none`, default 30 days); the page lists no other way | n/a | Same. A token that creating needs a "Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token" session. Creating a token is a sudo-mode action | The account that owns the token (Proxy reviewer, Copilot-token account), logged in, once per token and at every renewal; resource owner = the organization for the Proxy tokens, the user account for the Copilot token | S6, S10, S3 |
| 4.2 | Approval of an organization-owned token | See 1.12 | App only | Same | An owner, in the browser, or an App with the "Personal access token requests" permission | S9, S2 |
| 4.3 | Reading a token's owner and expiry (Preflight `gate.proxy-reviewer-token`) | Read: `GET /user` with that token returns the owner; the response header `GitHub-Authentication-Token-Expiration` carries the expiry. GitHub states the header in a 2021 changelog about personal access tokens in general; its presence on fine-grained tokens is not stated on docs.github.com (not found) and is what the Preflight relies on (`preflight.ts` line 28) | Any token that can call `GET /user` | Same. An organization's maximum lifetime blocks non-compliant tokens, it does not revoke them | Nothing | S35, S15 |
| 4.4 | Listing or revoking approved organization tokens | `GET`/`POST /orgs/{org}/personal-access-tokens` (revoke) | App only: org "Personal access tokens" read or write | Same | An owner can do it in the browser | S2, S9 |

## Table 5. Repositories

| # | Setting | Write endpoint | Credentials that may call it | Free vs GHEC | A person must still | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 5.1 | Create the home repository from the public one (github.md 4) | Fork: `POST /repos/{owner}/{repo}/forks` (`organization`, `name`; asynchronous). Template: `POST /repos/{template_owner}/{template_repo}/generate` (the source must have `is_template: true`). Import: `PUT /repos/{owner}/{repo}/import` is closed ("will no longer be available from April 12, 2024"). Mirror: `git push --mirror` to a repository made with `POST /orgs/{org}/repos` | Fork: FG "Administration" write, "Contents" read, "Repository creation" write; classic `public_repo` or `repo`; an App must be installed on source and destination with all repositories. Template and create: FG "Administration" write and "Repository creation" write; classic `public_repo`/`repo`; App with the same | Same. A fork keeps the link to its source, which a template copy and a mirror do not; a fork of a public repository into a private one is not stated (not found) | Nothing | S1, S2, S3 |
| 5.2 | The Reference repository and its tags (github.md 8; checklist 1) | Create as above. A tag: `POST /repos/{owner}/{repo}/git/refs` (`ref: refs/tags/...`) or `git push` | FG: "Contents" write (and "Workflows" write if the ref's commit changes a workflow file). Classic `repo`. App: "Contents" write | Same | Nothing | S1, S2 |
| 5.3 | A repository variable `AIDLC_ENVIRONMENT` (checklist 12) | `POST /repos/{owner}/{repo}/actions/variables`; `PATCH` to change | FG and App: repository "Variables" write. Classic: `repo` | Same | Nothing | S1, S2, S3 |
| 5.4 | Environments and their deployment branch policies (checklist 13) | `PUT /repos/{owner}/{repo}/environments/{name}` (`deployment_branch_policy: {protected_branches: false, custom_branch_policies: true}`), then `POST .../environments/{name}/deployment-branch-policies` (`name`, `type: branch`) | FG and App: repository "Administration" write for both. Classic: `repo`. Read: "Actions" read or "Environments" read | Free: environment secrets and required reviewers exist on public repositories only; "Deployment branches and tags" is public-only on Free (S22). GHEC: also private and internal. Verified live: the four home environments, `custom_branch_policies: true` | Nothing | S1, S2, S3, S22, S36 |
| 5.5 | Environment secrets (checklist 13; github.md 6) | `GET .../environments/{name}/secrets/public-key`, then `PUT .../environments/{name}/secrets/{secret}` with `encrypted_value` and `key_id`. The value must be encrypted with libsodium's sealed box (`crypto_box_seal`) under that key | FG and App: repository "Environments" write. Classic: `repo` | Same plan rule as 5.4 | Nothing | S1, S2, S3, S27 |
| 5.6 | What `gh secret set` does | `gh secret set NAME --env NAME2 --repo OWNER/REPO` reads the public key from `repos/{o}/{r}/environments/{env}/secrets/public-key`, seals the value with `box.SealAnonymous` (NaCl) and `PUT`s it. No libsodium install is needed in the script | The caller's `gh` token: classic `repo`; for `--org`, `admin:org` | Same | Nothing | S28, S3 |
| 5.7 | Reusable workflows reachable from other repositories (github.md 5; Preflight `home.reusable-workflows-access`) | `PUT /repos/{owner}/{repo}/actions/permissions/access` (`access_level`: `none`, `user`, `organization`; enterprise level on GHEC) | FG and App: repository "Administration" write. Classic: `repo` | The endpoint "only applies to private repositories": verified live, a public repository answers 422 "Access policy only applies to internal and private repositories" | Nothing | S1, S2, S3, S36 |
| 5.8 | Branch ruleset on `main`, with its bypass actors (github.md 4; Run baseline) | `POST /repos/{owner}/{repo}/rulesets` (`target: branch`, `rules`, `bypass_actors`: `actor_type` of `Integration`, `OrganizationAdmin`, `RepositoryRole`, `Team`, `DeployKey`, `User`; `bypass_mode`: `always`, `pull_request`, `exempt`); `PUT`, `DELETE` by id | FG and App: repository "Administration" write; reading needs "Administration" write or "Rulesets" read (an App may read with "Rulesets" read only). Classic: scope not stated | Free: repository rulesets on public repositories (the sandbox relies on it; the about-rulesets page states Team and Enterprise only, so Free private is excluded). Organization rulesets: `POST /orgs/{org}/rulesets` answers 403 "Upgrade to GitHub Team to enable this feature" on Free (verified live), and the page limits them to Enterprise | Creating and modifying rulesets is a sudo-mode action in the browser; whether the API call asks for it: not found | S1, S2, S21, S10, S36 |
| 5.9 | Tag ruleset on the Reference repository's tags | The same endpoint with `target: tag` and the rules `deletion`, `update` (a ruleset's `target` takes `branch`, `tag`, `push`, `repository`) | As 5.8 | As 5.8 | As 5.8 | S3, S21 |
| 5.10 | Collaborators (github.md 4: write for the operator and each Proxy reviewer) | `PUT /repos/{owner}/{repo}/collaborators/{username}` (`permission`) | FG and App: repository "Administration" write. Classic: `repo` | Same. The invitee must accept: for an organization member the access is granted at once (not stated; not found), an outsider receives an invitation. An enterprise or organization may forbid outside collaborators | The invitee accepts an invitation (`PATCH /user/repository_invitations/{id}`, own token) | S1, S2, S3 |
| 5.11 | Repository creation by the provisioning App (Run repositories) | `POST /orgs/{org}/repos` | FG and App: "Administration" write and "Repository creation" write | Same | Nothing | S1, S2 |

## Table 6. One sitting, personal accounts, and the model tokens

| # | Question | Answer | Source |
| --- | --- | --- | --- |
| 6.1 | Can one credential of an organization owner apply everything that has an API? | Yes for rows 1.3 to 1.10, 2.1 to 2.4, 5.1 to 5.11, with one classic token carrying `admin:org` and `repo` (add `workflow` to push workflow files; `delete_repo` is not needed). The developer's `gh` token already holds these scopes and read the sandbox's Actions policy, interaction limit, installations and environments. A fine-grained token owned by the organization could also apply them (org "Administration", "Members", "Secrets"; repository "Administration", "Environments", "Variables", "Contents", "Repository creation") but covers only the repositories selected when it was made, so it cannot reach repositories created afterwards unless it has all repositories. An organization's fine-grained policy can block the classic token (restrict access) and SAML single sign-on needs the token authorized for the organization (not read; GHEC) | S3, S1, S6, S7, S36 |
| 6.2 | Which calls need sudo mode or a second factor? | GitHub's page lists sudo-mode actions in the web interface: making personal access tokens, sending or editing invitations, adding members or team members directly, changing team roles, creating and modifying organization- and repository-level rulesets, creating organizations in an enterprise, managing webhooks, changing two-factor enforcement. The page says nothing about the API: whether a token-authenticated REST call to those endpoints asks for sudo is "not found". Accepting an App's new permission is not on the list | S10 |
| 6.3 | Without an organization (a personal account): teams | None. Team endpoints live under `/orgs/{org}/teams`; no `/user/teams` write exists. The Roles then map to collaborators, not to teams | S3 |
| 6.4 | Personal account: rulesets, required reviewers, code owners | Rulesets: the about-rulesets page names Team and Enterprise plans and organization-owned repositories; Free personal accounts: not found. Code owners must have write access; a team owner needs `@org/team`, which a personal repository cannot have (the page is silent on personal repositories). Required reviewers in environments: public repositories only on Free, Pro and Team (S22) | S21, S23, S22 |
| 6.5 | Personal account: environments | Available for public repositories on Free: environment secrets and branch policies work there; required reviewers too. Private repositories: environment secrets are not available on Free | S22 |
| 6.6 | Personal account: App installations | An App can be registered with the manifest at `github.com/settings/apps/new` (S5) and `GET /user/installations` exists (S3). The App's organization permissions (Members, for the agent App) have no organization to apply to on a personal account; which permissions a user-account installation may grant is not found | S5, S3 |
| 6.7 | Personal account: interaction limit, token policy | The user-level `PUT /user/interaction-limits` exists (FG "Interaction limits" user permission). The organization's token policy and approval do not exist | S1 |
| 6.8 | The Claude token (checklist 14; Runtime) | `claude setup-token` opens the browser authorization flow of `/login`, prints a one-year OAuth token, saves nothing; the token goes in `CLAUDE_CODE_OAUTH_TOKEN`; it "authenticates with your Claude subscription" (Pro, Max, Ultra, Team, Enterprise). It cannot establish Remote Control sessions or fetch claude.ai connectors. It is "tied to the subscription of the person who ran" the command. Expiry: the token is one year; `claude auth status --text` shows when a stored login ends | S30, S31 |
| 6.9 | Usage credits (checklist 14): read or set by an API | The Spend Limits API (`/v1/organizations/spend_limits`) sets limits per Claude Enterprise member and needs an Enterprise Admin API key with `read:spend_limits` or `write:spend_limits`; it is "not available to Claude Platform (Claude Console) organizations", and it requires usage credits to be turned on first by the primary owner in claude.ai billing settings. For a Pro, Max or Team subscription: no API found, the sandbox's own "off" switch stays a browser setting | S32 |
| 6.10 | The Copilot token | A fine-grained token with the account permission "Copilot Requests", owned by the user account ("Do not select an organization"); the permission "is only available on user-owned fine-grained personal access tokens"; classic `ghp_` tokens are unsupported; exported as `COPILOT_GITHUB_TOKEN`, then `GH_TOKEN`, then `GITHUB_TOKEN`. Creation is the browser form of 4.1. A Copilot licence on the account is required (prerequisites step 2). No API reads Copilot usage credits for this token in the sources read: not found | S33, S6 |

## Surprises and open points

1. **Token approval needs an App, not an owner.** `docs/adoption/prerequisites.md` line 70 says an
   owner "knows where pending token requests are approved", and the Tokens table (lines 170 and
   171) shows organization-owned tokens. The only endpoint that approves a request is callable by
   a GitHub App alone (S9), with the organization permission "Personal access token requests"
   that neither decided App holds. The live read of the same path answered 404 for the owner's
   OAuth token. So a setup assistant cannot approve a Proxy reviewer's token with the owner's
   credential: it is a browser step, or a third permission.
2. **`patterns_allowed` only applies to public repositories** (S3). `docs/adoption/github.md`
   lines 19 to 21 and `setup-checklist.md` item 4 (line 31) rely on patterns to allow
   `actions/create-github-app-token@*`. In a corporate organization with private repositories the
   pattern is not applied. The action belongs to the `actions` organization and is covered by
   `github_owned_allowed`, so the pattern is redundant there, but the line should not read as if
   the pattern did the work on GHEC. The checklist already says the `anthropics/claude-code-action`
   pattern "can go".
3. **Sudo mode for accepting a permission is not confirmed.** `setup-checklist.md` line 59
   ("A new permission is accepted on the organization's installation, which needs sudo
   mode") are not backed by GitHub's sudo-mode page (S10), which does not list the action. Treat
   it as a browser step, in a session the owner has just authenticated.
4. **Retention maximum.** `setup-checklist.md` line 41 calls 90 days "the maximum for public
   repositories". The live `GET .../artifact-and-log-retention` on the sandbox answers
   `maximum_allowed_days: 400` beside `days: 90`. For public repositories GitHub's page says
   nothing in S14 (it speaks of 1 to 400 days for private and internal). Not verified which limit
   a write above 90 would meet; no write was made.
5. **The interaction limit is a script-renewable setting but has no alarm.** Item 8 of the
   checklist (line 43) has the renewal command; the Preflight fails 30 days before the expiry. An
   assistant can re-apply it with `admin:org`. It covers public repositories only (S19): on the corporate
   organization (private repositories) it has no effect, which the portability section says.
6. **Registering an App is not scriptable end to end.** The manifest flow's step 2 is a click by a
   logged-in owner (S5). A CLI can serve the form, receive the redirect and convert the code
   (`POST /app-manifests/{code}/conversions`, no authentication, code valid one hour), but GitHub's
   page neither confirms nor forbids a `localhost` redirect: not found. Installing and the first
   permission acceptance are separate browser steps; only GHEC with an enterprise-owned
   organization has an installation endpoint (S16), and it needs an App installed on the enterprise
   first.
7. **`PUT /repos/.../environments/{name}` needs "Administration", not "Environments".**
   `setup-checklist.md` line 63 reads as if Environments write were enough for provisioning. It
   is for secrets (and environment variables); creating the environment and its branch policies
   needs Administration write (S1, S2). The provisioning App holds both (live read), so nothing breaks,
   but removing Administration would.
8. **A personal account lacks more than teams.** For the developer who tries the Product on a
   personal account: no teams (so no Role teams, no team review request, no `@org/team` in
   CODEOWNERS), no organization rulesets, no organization Actions policy, no organization
   secrets, no token approval policy. Branch rulesets, environments and their secrets are
   available on public repositories only (S22, S21). That is the same boundary the sandbox lives
   under on Free, with teams added.
9. **No API was found for:** creating an organization outside an enterprise; generating an App's
   private key; accepting an App's new permission on a non-enterprise organization; creating or
   renewing any personal access token; the organization's token policy; reading or setting the
   Claude subscription's usage credits. Each is a browser step.
10. **Terms of service.** A machine account is permitted (S11, section B.3) when a human registers
    it and owns the responsibility, one free machine account per person. A corporate organization
    that gives each Proxy reviewer its own account needs seats for them (prerequisites step 2),
    and, under EMU, accounts that the identity provider provisions (S13). GitHub's pages read for
    this research do not say whether an EMU enterprise may hold a machine account: not found, which
    agrees with the "Unverified" mark of `prerequisites.md` line 72.

## Sources

All opened on 2026-12-15. "S36" are `GET` calls only, against `aidlc-sandbox`.

- S1: fine-grained token permissions, generated from
  <https://github.com/github/docs/blob/main/src/github-apps/data/fpt-2026-03-10/fine-grained-pat-permissions.json>,
  rendered at
  <https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens>
- S2: GitHub App permissions, generated from
  <https://github.com/github/docs/blob/main/src/github-apps/data/fpt-2026-03-10/server-to-server-permissions.json>
  and the GHEC copy under `ghec-2026-03-10`, rendered at
  <https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps>
- S3: REST description of `api.github.com` and `ghec`, version 2026-03-10:
  <https://github.com/github/rest-api-description/tree/main/descriptions/api.github.com> and
  <https://github.com/github/rest-api-description/tree/main/descriptions/ghec>
  (operation descriptions, request schemas, the absence of paths)
- S4: <https://docs.github.com/en/rest/actions/permissions>
- S5: <https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-from-a-manifest>
- S6: <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens>
- S7: <https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization>
- S8: <https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/reviewing-and-revoking-personal-access-tokens-in-your-organization>
- S9: <https://docs.github.com/en/rest/orgs/personal-access-tokens>
- S10: <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/sudo-mode>
- S11: <https://docs.github.com/en/site-policy/github-terms/github-terms-of-service>
- S12: <https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/understanding-iam-for-enterprises/abilities-and-restrictions-of-managed-user-accounts>
  and <https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/understanding-iam-for-enterprises/about-enterprise-managed-users>
- S13: <https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/iam-configuration-reference/username-considerations-for-external-authentication>
- S14: <https://docs.github.com/en/enterprise-cloud@latest/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-github-actions-in-your-enterprise>
- S15: <https://docs.github.com/en/enterprise-cloud@latest/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-personal-access-tokens-in-your-enterprise>
- S16: <https://docs.github.com/en/enterprise-cloud@latest/rest/enterprise-admin/organization-installations>
- S17: <https://docs.github.com/en/apps/maintaining-github-apps/modifying-a-github-app-registration>
- S18: <https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps>
- S19: <https://docs.github.com/en/rest/interactions/orgs>
- S20: <https://docs.github.com/en/rest/orgs/members>
- S21: <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets>
- S22: <https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments>
- S23: <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- S24: <https://docs.github.com/en/get-started/learning-about-github/githubs-plans> (silent on most
  feature rows; not used for a claim)
- S25: <https://docs.github.com/en/organizations/collaborating-with-groups-in-organizations/creating-a-new-organization-from-scratch>
- S26: GraphQL schema of `api.github.com`, read by introspection: `Mutation.createEnterpriseOrganization`
  and `CreateEnterpriseOrganizationInput`
- S27: <https://docs.github.com/en/rest/guides/encrypting-secrets-for-the-rest-api>
- S28: <https://github.com/cli/cli/blob/trunk/pkg/cmd/secret/set/set.go> and `http.go` in the same
  folder (`box.SealAnonymous`, the environment public-key path), `gh` release v2.107.0
- S29: <https://github.com/cli/cli/blob/trunk/internal/authflow/flow.go> (minimum scopes `repo`,
  `read:org`, `gist`) and <https://cli.github.com/manual/gh_auth_login>
- S30: <https://code.claude.com/docs/en/authentication> (section "Generate a long-lived token")
- S31: <https://code.claude.com/docs/en/github-actions>
- S32: <https://platform.claude.com/docs/en/manage-claude/spend-limits-api>
- S33: <https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli>
- S34: <https://docs.github.com/en/rest/actions/policies> and
  <https://docs.github.com/en/organizations/managing-organization-settings/actions-policies/workflow-execution-protections>
- S35: <https://blog.github.com/changelog/2021-07-26-expiration-options-for-personal-access-tokens/>
- S36: live `GET` reads on `aidlc-sandbox` and its `aidlc` repository on 2026-12-15 (organization,
  Actions permissions, workflow, fork approval, retention, interaction limit, installations,
  environments, actions policies, organization rulesets, token-request paths, repository access
  policy)
