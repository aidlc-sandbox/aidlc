# Cross-repository gate loop

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved

## Question

Does the gate loop of ADR-0008 really work across repositories, with the product in the home
repository and the pull requests elsewhere?

ADR-0008 rests on mechanics that "Home repository and target repositories" inferred from
documentation and never ran. Build a throwaway loop on two public repositories of
`aidlc-sandbox` that stand in for a delivery repository and a target repository, with dummy
stages as in "Gate loop walking skeleton", and answer:

**The CLI adapter, at no cost**

- A stub in the delivery repository calls a reusable workflow of the home repository. Is the
  `agent` environment it names the caller's? Are `github.actor` and `github.triggering_actor`
  the developer on a dispatch, a "Request changes" review and a merge?
- Does the callee read prompts from `main` of the home repository, and does the agent see no
  dev tooling?
- Can a run in the delivery repository open a pull request in the target repository as the
  agent App, and does a review there start a revision through the target's own stub?
- Does a merge in the target repository find its delivery repository and start the next step?

**Provisioning**

- Create the provisioning App (Repository creation, Administration, Environments and Workflows
  write, Members read) and have the organization owner approve it. This part is a checklist
  for the developer.
- From a `provisioning` environment of the home repository: create a repository with
  `POST /orgs/{org}/repos`, push a first commit that holds workflow files, give teams access,
  create the ruleset with `required_reviewers` rules and a required check, create the `agent`
  environment and write its secrets. Which permissions were really needed?
- Does the agent App, installed on all repositories, reach the new repository at once? Can one
  App add a repository to another App's installation, or is "all repositories" the only way?
- Does a `repository_dispatch` sent from the delivery repository on `push` to `main` start the
  provisioning workflow, and what does it report as actor?

**`gh-aw`, on API credit**

- Run the review-triggered revision as a `gh-aw` workflow with `on: workflow_call` in the home
  repository, called from the target's stub. Does it load prompts and `.github` from the home
  repository or from the caller's base commit? Does the home repository's root `CLAUDE.md`
  reach the agent job?
- If it fails as a callee, confirm the fallback: the compiled workflow copied into the target.

The promotional API credit expires on 2026-12-08 and the key on 2026-12-14 ("gh-aw spike"), so
run the `gh-aw` part first. At most about ten `gh-aw` runs. Delete the throwaway repositories
afterwards and archive the workflows on a `prototype/` branch.

If a mechanic fails, say what changes in ADR-0008.

## Answer

Yes. The gate loop of ADR-0008 works across repositories with native gestures, on both the CLI
adapter and `gh-aw`, but two mechanics differ from what the research inferred:

- a stub must pass `secrets: inherit`, or the callee resolves the caller's `agent` environment
  with its variables but **empty secrets**;
- a `gh-aw` callee in another repository fails unless it is compiled with
  `inlined-imports: true`, and its agent then loads the **caller's** root `CLAUDE.md`.

ADR-0008 is amended with both. Nothing else in it changes.

The spike ran on 2026-12-05 on three throwaway public repositories (`proto-x-delivery`,
`proto-x-target`, and `proto-x-target-b`, which the loop itself provisioned). It is archived,
never merged, on the branch `prototype/cross-repository-gate-loop`:

    git show prototype/cross-repository-gate-loop:.github/workflows/proto-x-gate.yml
    git show prototype/cross-repository-gate-loop:.github/workflows/proto-x-aw-revise.md
    git show prototype/cross-repository-gate-loop:.github/workflows/proto-x-provision.yml
    git show prototype/cross-repository-gate-loop:prototype-cross-repo/provision.sh

**What the loop looked like**

1. A dispatch in the delivery repository ran the Architecture stand-in. It opened
   `proto-x-delivery#1` with an architecture note and a repository manifest.
2. Merging it started two runs.
   - On `pull_request: closed`, code task 1 opened `proto-x-target#1`, from a run in the
     delivery repository.
   - On `push`, a `repository_dispatch` reached the home repository's provisioning, which
     created `proto-x-target-b` from the manifest.
3. In the target, a "Request changes" review ran the `gh-aw` callee. A second one ran the CLI
   callee, chosen by a title prefix.
4. Merging in the target opened code task 2. It read the delivery repository named in the
   target's stub and cited it by full URL.

**The CLI adapter**

- **Environment.** The `agent` environment named in a reusable workflow is the **caller's**.
  Each repository's environment variable named itself in the run.
  - Its secrets reach the callee only when the stub says `secrets: inherit`. Without it,
    `CLAUDE_CODE_OAUTH_TOKEN` and `AGENT_PRIVATE_KEY` were empty and the agent failed after one
    turn.
  - No repository or organization secret exists, so `inherit` passes nothing beyond the
    environment's own.
- **Actors.** On a dispatch, a review and a merge, `github.actor` and `github.triggering_actor`
  were the developer, and `github.repository` was the caller. The developer-login guard works
  unchanged.
- **Prompts.** `job.workflow_repository` and `job.workflow_sha` give the callee's own
  repository and commit, and the callee checked out its prompts at exactly that commit.
  - The stub's `@main` is resolved on every run. A pull request opened before a product change
    still runs the new product; only the stub itself is frozen in the merge ref.
  - The `job` context is readable in steps, not in a job's `env:` block.
  - The organization's SHA-pinning policy and its actions allow-list accept a reusable workflow
    of the same organization at `@main`.
- **Dev tooling.** The agent saw none of the home repository: no `CLAUDE.md`, no `AGENTS.md`,
  no repository skills. It saw only Claude Code's bundled ones, as in "Gate loop walking
  skeleton". The sparse checkout also kept out a `CLAUDE.md` planted in the target.
- **Across repositories.**
  - A run in the delivery repository minted an agent App token for the target repository and
    opened a pull request there.
  - A review in the target started a revision through the target's own stub.
  - A merge in the target found its delivery repository through the stub's input.
  - Required check, code owners and the `required_reviewers` rule all behaved as in the home
    repository.
- **Cost.** An agent job took 34 seconds and 9 turns, about 0.08 USD notional. That is the same
  as in the home repository.

**Provisioning**

The developer created `aidlc-sandbox-provisioning` with the wizard
`prototype-cross-repo/wizard.sh`. Each call then minted an installation token with only the
permissions under test, narrowest first. Three runs gave the same results:

| Call | Needs | Narrower attempt |
|---|---|---|
| `POST /orgs/{org}/repos` | Repository creation (write) | Administration is not needed |
| First push holding `.github/workflows/` | Contents and Workflows (write) | Contents alone: "refusing to allow a GitHub App to create or update workflow" |
| Team access | Administration (write) **and** Members (read) | each alone: 403 or 404 |
| Ruleset with `required_reviewers`, required check, code owners, merge commits only | Administration (write) | |
| Creating the `agent` environment and its branch policies | Administration (write) | Environments alone: 403 |
| Environment secrets and variables | Environments (write) | Secrets is never needed |

- **The provisioning App's permissions** are therefore Repository creation, Administration,
  Contents, Workflows and Environments write, plus Members read. "Artifact layout, ownership
  and traceability" had left out Contents.
- **Adding a repository to another App's installation** is refused: `PUT
  /user/installations/{id}/repositories/{id}` with the provisioning App's token returns 403.
  "All repositories" is the only way.
- **Installation scope.**
  - With the agent App on "Only select repositories", a token for a new repository failed
    18 seconds after creation (422).
  - After the developer switched it to "All repositories", a token for `proto-x-target-b`
    succeeded 13 seconds after creation (201).
- **The `repository_dispatch`.** It was sent on `push` to `main` of the delivery repository,
  from its `agent` environment, with the agent App's token. It started the provisioning
  workflow on `refs/heads/main` of the home repository, so the `provisioning` environment
  admitted it. Actor and triggering actor were `aidlc-sandbox-agent[bot]`.
- **One run, one repository.** A provisioning run created and configured a repository in
  about 25 seconds.
- **Unauthenticated API calls fail.** From a hosted runner they fail with 403 on the shared
  per-IP limit. Every call must carry a token.

**`gh-aw` as a callee** (v1.2.2, `claude` engine, API credit)

- **Default compilation fails across repositories.**
  - `gh-aw` resolves the callee correctly, through `job.workflow_*` and the
    `referenced_workflows` API.
  - It then skips its `.github` checkout because the caller differs from the callee. Activation
    stops with `Failed to resolve runtime import path .github/workflows/proto-x-aw-revise.md`.
  - It loads neither the home repository's prompt nor the decoy planted in the target. The
    agent never starts, so the failure costs no credit.
- **`inlined-imports: true` works.**
  - The prompt is compiled into the lock file at the callee's commit. The agent quoted the home
    repository's marker and ignored the target's decoy.
  - It revised the pull request, and `safe-outputs` pushed and replied as the agent App in the
    target.
- **Agent configuration comes from the caller.** The agent works in the caller's pull request
  checkout and loaded the **target's** root `CLAUDE.md`. The home repository's root
  `CLAUDE.md` did not reach the agent job.
  - So the ADR-0006 conflict found by "gh-aw spike" disappears for runs outside the home
    repository.
  - Its condition hardens: delivery and target repositories must carry no `CLAUDE.md`,
    `AGENTS.md`, `.claude/` or `.agents/`, because the CLI adapter's sparse checkout has no
    equivalent in `gh-aw`.
- **Stub permissions.** A caller caps its callee's `GITHUB_TOKEN`, so the stub must grant the
  union of the compiled jobs' permissions: actions and checks read, contents, issues and
  pull-requests write.
- **The fallback is not needed.** The compiled workflow copied into each target was not tried.
- **Cost.** One run took 5.6 minutes: agent 121 s, threat detection 72 s, the rest setup and
  publishing. It used 15 turns and 286k tokens, almost all cache reads, about 13.7 AIC by
  `gh aw audit`, in line with "gh-aw spike". Two runs were used, one of which stopped before
  the agent.

**Paths tried and dropped**

- **Stubs without `secrets: inherit`.** Empty secrets, as above.
  - The stubs of the two first repositories were fixed with a direct push through a temporary
    organization-admin bypass of their rulesets, removed right after.
  - Provisioning's overlay now carries it.
- **Reading `job.*` in a job's `env:`.** GitHub refuses the workflow at dispatch time.
- **Unauthenticated `curl` to the API.** 403 from the runner.

**Settings changed**

- New GitHub App `aidlc-sandbox-provisioning`, installed on all repositories. It has the six
  permissions above plus Secrets write, which was granted for the test and is not needed. Kept
  for the release 1 build; drop Secrets then.
- The agent App `aidlc-sandbox-agent` is now installed on **all repositories**, as ADR-0008
  requires. It has a second private key, held only by the `provisioning` environment.
- New `provisioning` environment in the home repository, admitting only `main`. It holds
  `PROVISIONING_CLIENT_ID`, `PROVISIONING_PRIVATE_KEY`, `AGENT_CLIENT_ID`,
  `AGENT_PRIVATE_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` and `ANTHROPIC_API_KEY`. Kept: it is the
  environment ADR-0008 describes. The API key expires on 2026-12-14.
- The prototype's workflows and files were removed from `main` and archived on
  `prototype/cross-repository-gate-loop`.
- The three throwaway repositories were deleted (see the comment below).

**Portability:**

- On GHEC, private and internal callers need the home repository's Actions "Access" setting
  opened to the organization, and `gh-aw`'s cross-repository activation may need a custom
  activation token when the callee is private. Both untested.
- An organization ruleset targeted by a custom property replaces the per-repository ruleset
  call, which then needs organization Administration instead.
- The Copilot engine reads `.github/agents`, `.github/skills` and `AGENTS.md` from the
  caller's checkout as well, so the rule of no agent files in delivery and target repositories
  carries over unchanged.
- `secrets: inherit` and `inlined-imports: true` are runtime-neutral and carry over as they
  are.

## Comments

**2026-12-02, from "Artifact layout, ownership and traceability".**

- The shape to prove is in that ticket's answer: stubs calling reusable workflows, provisioning
  only in the home repository, both Apps on all repositories, secrets written by provisioning.
- The research's ten unverified points are listed in the answer of "Home repository and target
  repositories"; this ticket covers points 1 to 5.

**2026-12-05, cleanup.**

- `aidlc-sandbox/proto-x-delivery`, `proto-x-target` and `proto-x-target-b` were deleted
  with their pull requests and runs. The facts above are what was kept from them.
- The developer's `gh` token gained the `delete_repo` scope for this.
