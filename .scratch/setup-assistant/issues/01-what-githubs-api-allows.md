# What GitHub's API allows

Map: [Setup assistant map](../map.md)
Type: research
Status: resolved

## Question

For every setting the Product requires of GitHub, can an API apply it, with which credential,
and what is left to a person? The settings are the lines of the sandbox's
[setup checklist](../../../product/config/environments/setup-checklist.md), the steps of the
Adoption guide's [Prerequisites](../../../docs/adoption/prerequisites.md) and
[GitHub](../../../docs/adoption/github.md) pages, and the GitHub checks of the
[Preflight](../../../docs/how-it-works/preflight.md)'s catalog.

For each setting give: the endpoint that writes it (or "no API", with the page that says so);
the kinds of credential that may call it (a classic token's scopes, a fine-grained token's
permissions, a GitHub App's permissions, the OAuth token of `gh auth login`); whether the
answer differs between GitHub Free and GitHub Enterprise Cloud; and what a person must still do
in a browser. One table, one row per setting, each row with its source.

Cover at least:

- **The organization:** creating one; its plan; the Actions policy (allowed actions and
  patterns, pinning to a full SHA), the workflow token's default permissions and its right to
  approve pull requests, the approval of fork pull requests, Actions retention, the interaction
  limit, organization secrets; the policy on fine-grained tokens and the approval of a pending
  token request; what an enterprise policy can override.
- **Teams and members:** teams, memberships, invitations; what GitHub's terms say of machine
  accounts, and what changes under Enterprise Managed Users.
- **GitHub Apps:** the manifest flow (what a manifest presets, the step in the browser, what
  the code exchange returns, whether a command-line script can run it with a local redirect,
  an App owned by an organization); installing an App on all repositories; accepting a new
  permission; creating a private key.
- **Tokens no script can mint:** fine-grained tokens (the Proxy reviewer's two, the Copilot
  token), and whether anything short of a browser session creates them; reading a token's
  expiry and owner.
- **Repositories:** creating the home repository from a public one (fork, template, import)
  and the Reference repository with its tags; a repository variable; environments, their
  deployment branch policies and their secrets (the encryption a script needs, and what
  `gh secret set` does); the access of reusable workflows from other repositories; rulesets,
  tag rulesets and their bypass actors; collaborators.
- **One sitting:** whether one credential of an organization owner can apply everything that
  has an API, and which calls need sudo mode or a second factor.
- **Without an organization:** which of the above a personal account lacks (teams, rulesets
  with required reviewers, code owners, environments, App installations), for a developer who
  tries the Product on their own account.
- **The model token:** how the Claude subscription's token for a workflow is created
  (`claude setup-token`) and whether usage credits can be read or set by an API; the same for
  the Copilot token.

Do not reopen what is decided: the two Apps and their permissions, the Proxy reviewer as a
machine account (ADR-0014), environment secrets only.

## Answer

One credential of an organization owner applies every organization and repository setting the
Product requires. What is left to a browser is identity and consent: the organization, the
Apps, their keys, and every token. Read from GitHub's documentation and REST description
(2026-03-10), with GET calls on the sandbox for the read endpoints; no write was made.

Findings on the branch `research/what-githubs-api-allows`, commit `77a0946`, never merged:

    git show research/what-githubs-api-allows:docs/research/2026-12-15-what-githubs-api-allows.md

| What | A script can | A person must |
| --- | --- | --- |
| The organization | Read its plan | Create it (on Enterprise Cloud a GraphQL mutation exists, under sudo mode) |
| The organization's settings | Apply the Actions policy, the workflow token, the fork approval, retention and the interaction limit | Set the policy on fine-grained tokens: no API |
| Teams and members | Create the teams, invite and add members | Register a machine account; accept the invitation |
| A GitHub App | Serve the manifest form, receive the redirect and exchange the code for the App's id and first key | Click "Create" as a signed-in owner; install the App on all repositories; accept a new permission; generate a later key |
| Fine-grained tokens (the Proxy reviewer's two, the Copilot token) | Read a token's owner and expiry | Create and renew each one in the owning account's session; approve the pending request |
| Repositories | Create them, set the variable, the environments with their branches and secrets, the reusable workflows' access, the rulesets and the collaborators | Nothing |
| The model token | Nothing | Run `claude setup-token` and authorize in the browser; turn usage credits off |

What changes a later decision:

- **One sitting needs one owner's token**: a classic token with `admin:org` and `repo`, or the
  token of `gh auth login` refreshed with `admin:org`. No App is needed to apply the
  checklist.
- **An owner's token cannot approve a pending fine-grained token.** The endpoint admits only a
  GitHub App with the organization permission "Personal access token requests", which neither
  App holds. It stays a step in the browser, or becomes a new permission.
- **The manifest flow is the only help for the Apps**, and it ends with a person's click.
  Whether GitHub accepts a redirect to `localhost` is not documented: a probe settles it.
- **A personal account is not enough for the Product as it is.** It has no teams, so no Role
  teams and no team as a code owner. Rulesets, environments and their secrets exist only on its
  public repositories, the same limit the sandbox lives under on Free.
- **Free and Enterprise Cloud share the endpoints.** They differ in what can be set: an
  enterprise policy can lock the Actions and token settings, and Enterprise Managed Users moves
  the creation of accounts to the identity provider.
- **Not verified:** sudo mode or a second factor on REST calls; the `localhost` redirect; the
  classic scopes for teams and rulesets; a machine account under Enterprise Managed Users.

Findings that are not the assistant's, for whoever takes them up:

- `docs/adoption/prerequisites.md` (step 4 and the Tokens table) reads as if an owner approved
  token requests by any means: only the browser, or an App with that permission, does.
- The Actions policy's allowed patterns apply to public repositories only.
  `actions/create-github-app-token` is GitHub-owned, so the pattern is redundant on Enterprise
  Cloud (`docs/adoption/github.md`, step 1; setup checklist, line 4).
- Setup checklist, line 7: the sandbox's API reports a maximum retention of 400 days, not 90.
- Setup checklist, line 10: GitHub's sudo-mode page does not list the acceptance of an App's
  new permission.
- Setup checklist, line 11: creating an environment and its branch policies needs
  Administration write, not Environments write, which covers its secrets. The provisioning App
  holds both.

**Portability:** the same endpoints answer on Enterprise Cloud (`GITHUB_API_URL`). There the
enterprise's owner may have to act first, where a policy locks a setting, and the identity
provider creates the accounts under Enterprise Managed Users.
