# Safe agent triggering in a public repository

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

The sandbox repository is public and its workflows hold a personal Claude subscription token.
What must be configured so that only the developer can make an agent run, the token cannot
leak, and nothing sensitive is published by accident?

Cover: which events run with secrets when a stranger opens a pull request from a fork or
comments on an issue or pull request; the Actions settings for fork and outside-contributor
workflows; ways to limit who can comment or open pull requests on a public repository; the
actor checks and security guidance of `anthropics/claude-code-action`; prompt injection
through public comments; what Actions logs and artifacts expose publicly; and hardening
(minimal `permissions`, pinned actions, environment secrets). End with a checklist of settings
to apply when the sandbox is provisioned.

## Answer

A public repository can be made safe enough for the sandbox, provided everything the agents
write and every run log is accepted as public.

Full findings and the ordered provisioning checklist (organization, GitHub App, repository,
token, workflows, verification tests) are on the branch
`research/safe-agent-triggering-in-a-public-repository`, commit `f8d1b88`, never merged:

    git show research/safe-agent-triggering-in-a-public-repository:docs/research/2026-11-29-safe-agent-triggering-in-a-public-repository.md

**Settings that matter most**

- Pull requests and Issues restricted to "Collaborators only".
- An organization-wide "Limit to repository collaborators" interaction limit. It is the only
  control on comments by strangers and lasts at most six months, so it must be renewed.
- An `if:` guard on the developer's exact login (`github.actor` and
  `github.triggering_actor`) in every agent workflow.
- The subscription token stored only as a secret of an `agent` environment with branch rules.
- A custom GitHub App without the Workflows permission, plus CODEOWNERS on `/.github/`, so an
  agent cannot edit workflow files.
- `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`, and `WebFetch` and `WebSearch` denied.
- `show_full_output` off and no debug re-runs; either would publish the full transcript.
- Log retention of a few days, and actions pinned to commit SHAs.

**Risks that settings cannot remove**

- The App token stays in the agent's shell environment for up to an hour. An injected
  instruction could use it to push to agent branches, post comments or fire
  `repository_dispatch`.
- The model's own process holds the one-year subscription token.
- Hosted runners allow all outbound traffic; only Bash can be restricted, through Claude Code's
  sandbox.
- Every comment an agent posts is public, and secret masking covers logs only.

**Facts for later tickets**

- Forking a public repository cannot be disabled.
- GitHub blocks `pull_request_target` by default on public repositories from 2026-12-02.
- Ten points are unverified and listed in section 7 of the findings; checklist part F turns
  the testable ones into checks to run when the sandbox is provisioned. The main one: whether
  the subprocess scrub removes `CLAUDE_CODE_OAUTH_TOKEN`.

**Portability:** in the corporate environment the repository is private and members are
managed, so the interaction limit, the collaborator-only settings and the public-log concerns
fall away. The workflow guards, the App without the Workflows permission, the pinned actions
and the environment-scoped secret remain good practice and carry over.
