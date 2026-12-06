# Provision the GitHub sandbox

Map: [Release 1 map](../map.md)
Type: task
Status: resolved
Blocked by: 02

## Question

Set up the sandbox on GitHub so the walking skeleton can run. Human-in-the-loop: the developer
performs the account steps, guided by a checklist.

1. Choose the organization and repository names. The repository is public, and this repo's
   documents name Northwind Lending and its business; decide whether to keep or neutralize the name
   before the first push.
2. Create a free organization and a public repository in it; push this repository.
3. Create one team per role (Architect, Security, DevOps, Product Manager, Tech Lead) with the
   developer as member.
4. Give the agents an identity of their own: the Claude GitHub App or a custom GitHub App.
5. Run `claude setup-token` and store the result as the `CLAUDE_CODE_OAUTH_TOKEN` secret.
6. Apply the settings checklist from "Safe agent triggering in a public repository".

The answer records the organization and repository URLs, team slugs, the App's identity and
the secret names.

## Answer

The sandbox is provisioned. Browser-only steps were done by the developer with a throwaway
wizard; the rest was applied with `gh` and read back.

**Name.** The real company name is neutralized before the first push. The fictional company is
**Northwind Lending** and the product **Northwind AI-SDLC**; the business description in the
brief is generalized to "enterprise lending software for banks". History was rewritten with
`git filter-repo` on every branch, and commit emails were moved to the developer's GitHub
noreply address, which is now this repository's `user.email`. Never write the real name or
business specifics in the repository, commits, issues or agent prompts.

**Identities and URLs**

- Organization: `aidlc-sandbox` (Free plan), https://github.com/aidlc-sandbox. The developer
  (`fabio-vitali`) is the only owner and member.
- Repository: https://github.com/aidlc-sandbox/aidlc, public. `main` and the three
  `research/*` branches are pushed.
- Teams, one per **Role**, developer as maintainer, each with write access to the repository:
  `architect`, `security`, `devops`, `product-manager`, `ui-ux`, `tech-lead`. UI/UX is added
  to the five the question listed, because ADR-0005 makes it the sixth role.
- Agent identity: custom GitHub App `aidlc-sandbox-agent` (App ID 5992496), bot login
  `aidlc-sandbox-agent[bot]`. Repository permissions Contents, Issues and Pull requests read
  and write, Metadata read; no Workflows, Actions, Administration or hooks. Webhook inactive,
  installable only on this account, installed only on `aidlc`. The Claude GitHub App is not
  used.
- Secrets, all in the `agent` environment and none at repository level:
  `CLAUDE_CODE_OAUTH_TOKEN`, `AGENT_CLIENT_ID`, `AGENT_PRIVATE_KEY`. The `agent` environment
  accepts deployments from `main` only.

**Checklist from "Safe agent triggering in a public repository", as applied**

- A1–A4 done: interaction limit "collaborators only" until 2027-05-30; Actions limited to
  GitHub-owned actions plus `anthropics/claude-code-action@*` and
  `actions/create-github-app-token@*`; full-SHA pinning required; fork pull requests from all
  external contributors need approval; workflow token read-only and unable to approve pull
  requests; artifact and log retention 3 days (inherited by the repository).
- A5 skipped for speed: no optional Actions actor policy. The `pull_request_target` default
  block is left as GitHub sets it.
- B done with the App above. D done: token stored only as the environment secret; calendar
  reminders set for rotation (2027-11-15) and interaction-limit renewal (2027-05-25).
- C1: pull request creation "collaborators only", wiki and projects off, discussions off, via
  API. "Issues → collaborators only" and "Allow comments on individual commits" have no API and
  are set by the developer in the browser; until then the org interaction limit covers both.
- C4 ruleset `main` (default branch): pull request with one approval, code-owner review,
  stale approvals dismissed, approval of the most recent push; force pushes and deletion
  blocked. **Deviation:** the Repository admin role bypasses it always, so the developer can
  push map and ticket updates straight to `main`; the App has no admin permission, so agent
  work still needs a pull request and the developer's code-owner approval. The cost: the
  developer could merge an agent pull request without approving it, so the gate relies on
  discipline.
- C5 tag ruleset `all tags`: creation, update and deletion restricted, empty bypass list.
- C6, C10: `.github/CODEOWNERS` (`@fabio-vitali` on everything, explicitly on `/.github/`,
  `/.claude/`, `CLAUDE.md`, `AGENTS.md`) and `.github/dependabot.yml` (`github-actions`,
  weekly). Per-role code owners wait for "Artifact layout, ownership and traceability".
- C8, C9: no repository-level secrets, no debug variables; secret scanning and push
  protection on.
- E applies to agent workflows, none of which exist yet.
- F1 checked anonymously after the push (see the comment below). F2–F4 need an agent workflow
  and a second person, so they move to "Gate loop walking skeleton".

**Facts for later tickets**

- Teams with one member each: whether one approval by the developer satisfies code owners for
  several teams stays a walking-skeleton question.
- A local backup bundle of the history before rewriting exists outside the repository; it is
  never pushed.

**Portability:** in the corporate environment the organization, teams and memberships already
exist under GitHub Enterprise Cloud and the repository is private, so the name neutralization,
interaction limit, collaborator-only settings and short log retention are not needed. A GitHub
App for agent identity, the read-only workflow token, SHA pinning, the actions allow-list,
CODEOWNERS on `/.github/`, environment-scoped secrets and the rulesets carry over, but the
ruleset bypass should go to a named release role, not to every repository admin. The Claude
token is replaced by the Copilot runtime's credentials.

## Comments

**F1, anonymous check after the push (2026-11-30).** Without a token: repository, Actions run
list (empty), environment names (`agent`), the `main` ruleset's rules and `CODEOWNERS` are
readable; Actions secrets, environment secrets and the collaborator list return 401. Run logs
will be public once workflows run, as the research expected. The direct push of `main` went
through the admin bypass.

**2026-12-06, from the consistency review.** The answer is the sandbox as it was on
2026-11-30. Later tickets changed it:

- [Gate loop walking skeleton](08-gate-loop-walking-skeleton.md): the `agent` environment also
  admits `refs/pull/*/merge`.
- [Cross-repository gate loop](25-cross-repository-gate-loop.md) (ADR-0008): the agent App is
  installed on all repositories of the organization.
- [Guardrails and audit](16-guardrails-and-audit.md) (ADR-0012): the retention is 90 days, not
  3.
- [Create the Proxy reviewer account](34-create-the-proxy-reviewer-account.md): a seventh
  team, `functional-expert`.
- [Reviewer experience on GitHub](35-reviewer-experience-on-github.md): the agent App gains the
  organization permission Members read, so that it can request a team's review. That ticket
  left it to "Product configuration", which was already resolved, so it is recorded here.
