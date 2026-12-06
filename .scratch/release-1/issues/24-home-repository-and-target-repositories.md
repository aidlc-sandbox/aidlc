# Home repository and target repositories

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

How do established approaches run an agentic delivery workflow from one **home repository**
that holds the product, while the code it generates lives in other repositories created from
scaffolders? What are the GitHub mechanics and costs of that shape in the sandbox and in the
corporate environment?

Context: until now the product, its dev tooling, the pilot's artifacts and the generated code
were all planned for one monorepo (`aidlc-sandbox/aidlc`). The option now under study is:

- a home repository holding the product (agent definitions, skills, workflows, configuration);
- generated code in other repositories, shaped per implementation (a monorepo of a project's
  backend and frontend, or one repository per microservice or frontend application), created
  from scaffolders such as GitHub template repositories, Maven archetypes or Angular
  generators;
- where the run's own artifacts (Plan, epics, architecture decisions, contracts, stories,
  design proposals) live is open: in the home repository, in a per-project delivery repository,
  or with the code.

The gate loop must keep working with native gestures only (ADR-0001, ADR-0007): a dispatch
starts a stage, a "Request changes" review starts a revision, a merge starts the next stage.
Pull requests are opened by the App `aidlc-sandbox-agent`, which has no Workflows permission.

Find out, against primary sources (GitHub docs, `gh-aw` docs and source, Backstage docs,
Maven and Angular docs):

1. **Prior art.** How these handle "central automation repository, many target repositories":
   - `gh-aw` patterns (look for SideRepoOps, MultiRepoOps, cross-repository safe outputs with
     `target-repo`, `imports:` from another repository, `gh aw add` and `gh aw update` to
     install workflows from a source repository);
   - GitHub reusable workflows called from a stub in each target repository, required
     workflows and organization rulesets;
   - Backstage software templates and similar internal developer platform scaffolders;
   - the Copilot cloud agent and other agentic SDLC tools working across repositories (GitHub
     Spec Kit, AWS AI-DLC), only as far as they show a pattern.
2. **Triggering.** Events happen in the repository that holds the pull request. How does a
   review or a merge in a target repository start an agent whose definition lives in the home
   repository? Compare a caller stub plus a reusable workflow, an installed `gh-aw` workflow,
   and `repository_dispatch` to the home repository. For each: which actor GitHub reports
   (the walking skeleton found that a dispatched run reports `github-actions[bot]`, which
   defeats the developer-login guard), where secrets and the `agent` environment must live,
   and whether the workflow comes from `main` of the home repository or from the target.
3. **Secrets and environments.** Environment secrets are per repository. What do organization
   secrets, environments and reusable workflows allow on GitHub Free for public repositories,
   and on GitHub Enterprise Cloud for private and internal ones?
4. **Creating repositories.** Can a GitHub App installation token create an organization
   repository from a template repository (`POST /repos/{template_owner}/{template_repo}/generate`)?
   Which permission does that need, does an App installed on all repositories gain access to
   new ones by itself, and what does granting it mean for security? How do teams, CODEOWNERS,
   rulesets and the `agent` environment reach a new repository: template content,
   organization rulesets (which plans have them), or an API call after creation?
5. **Scaffolders.** Template repository against Maven archetype against Angular schematics or
   a model application copied and renamed: what each produces, how it is run from Actions,
   and how a scaffolder's version is pinned.
6. **Devkit libraries across repositories.** How generated code in another repository
   consumes the devkit's Java and npm libraries: GitHub Packages (does Maven need a token
   even for public packages?), building from source in CI, or other free options.
7. **Traceability across repositories.** How identifiers and links are usually carried when
   the chain spec → epic → story/task → architecture decision → code spans several
   repositories, and what a script needs to check it (tokens, API calls).
8. **Agent's view.** Whether a target repository created from a template is free of the dev
   tooling (`.claude/`, `CLAUDE.md`), so that the conflict found in "gh-aw spike" (`gh-aw`
   loads them as agent configuration) disappears for stages that run there.

For each mechanism state whether it works on GitHub Free with public repositories and on
GitHub Enterprise Cloud with private repositories, what it costs, and what must be maintained
by hand. End with a comparison of the candidate shapes and a shortlist; the choice belongs to
"Artifact layout, ownership and traceability".

Builds on "Safe agent triggering in a public repository", "Gate loop walking skeleton" and
"gh-aw spike"; do not repeat them.

## Answer

Shape B fits release 1 best: one delivery monorepo per bounded context, created from a
template, holding the run's artifacts and all its targets' code, with every stage started by a
caller stub that calls a reusable workflow in the home repository. Shape C (a delivery
repository plus one repository per target) is the likely corporate shape if Northwind Lending
requires one repository per microservice, and B can grow into it. Shape A (run artifacts in the
home repository, code elsewhere) is only a fallback. Nothing was run that creates repositories,
Apps or secrets.

Full findings, the comparison table and the sources are on the branch
`research/home-repository-and-target-repositories`, commit `be2697e`, never merged:

    git show research/home-repository-and-target-repositories:docs/research/2026-12-01-home-repository-and-target-repositories.md

**Findings**

- **Events fire only where the pull request is.** Every shape with gates outside the home
  repository needs a workflow file in each repository that holds gated pull requests.
- **Caller stub plus reusable workflow in the home repository** is the only trigger that keeps
  the gate loop native:
  - the callee gets the caller's `github` context, so `github.actor` is the human and the
    developer-login guard keeps working;
  - secrets and the `agent` environment live in the caller's repository;
  - the callee runs from the home repository at the stub's `@ref`;
  - the organization's actions policy already allows in-organization reusable workflows, and
    SHA pinning still allows `@main`.
- **Rejected triggers.** `repository_dispatch` to the home repository reports the App as actor,
  and the reviewer's login could only travel in a forgeable payload. `workflow_dispatch` needs
  Actions write, which the App does not have. Ruleset required workflows run only on
  `pull_request` opened, synchronize and reopened, never on reviews or merges, and need Team
  or GHEC.
- **Plan limits.** The organization is on Free: organization rulesets answer 403. On Free,
  environments, environment secrets and deployment-branch rules work in public repositories
  only, and organization secrets are not tied to an environment.
- **Creating a repository.** `POST /repos/{template_owner}/{template_repo}/generate` accepts
  App installation tokens with Administration write, or the new "Repository creation" write,
  plus Contents read. The App gains access to repositories it creates. A template copies files
  and branches only: team access, rulesets, the `agent` environment and its secrets each need
  Administration or Environments write afterwards. The research recommends keeping the agent
  App as it is and provisioning with a separate identity; in the sandbox, the developer's own
  `gh` session in a wizard.
- **Scaffolders.** The synthetic standard TEC-006 already says to copy `service-template` or
  `app-template` and rename it. A Maven archetype pins by `archetypeVersion`; `ng new` takes
  `--collection` and needs `--ai-config=none` to write no AI-tool files.
- **Devkit packages.** GitHub Packages needs a token even for public Maven and npm packages,
  and accepts `GITHUB_TOKEN` or a classic personal token, never an App token. Free options:
  public packages, building from source in CI, or vendoring into the template.
- **Traceability.** Autolinks do not work inside repository files, so artifacts need full
  links; REST code search covers only the default branch at 10 requests a minute, so a
  checker should clone and parse.
- **Agent's view.** A repository created from a clean template has no dev tooling. `gh-aw`
  restores agent files from the target's own base branch, so templates must carry none.

**Unverified**

1. Whether a `gh-aw` `workflow_call` callee reads prompts and `.github` from the home
   repository or from the target's base commit on a review event. It decides whether B and C
   work on `gh-aw`; it needs a spike.
2. Whether the home repository's root `CLAUDE.md`, checked out in the `gh-aw` activation job,
   reaches the agent job.
3. Whether the environment named in a plain reusable workflow is always the caller's.
4. Whether `generate` needs the Workflows permission when the template holds
   `.github/workflows/`.
5. Whether an App installed on "All repositories" covers repositories people create later.
6. Whether a target's `GITHUB_TOKEN` installs a public Maven package published from another
   repository.
7. Whether a private home repository's callee can check itself out with the token GitHub
   issues to download the workflow.
8. Whether a template copies nothing but files.
9. Whether reusable workflows across private repositories work on Free.
10. Northwind Lending's real rules: one repository per microservice or not, its artifact
    registry, its repository creation process.

**Portability:** on GHEC every mechanism works in private or internal repositories. An
organization ruleset targeted by a custom property replaces the per-repository ruleset step,
the home repository's Access setting lets private callers use its workflows, and the
repository creation process is Northwind Lending's own (point 10).

## Comments

**2026-12-06, from the consistency review.** Superseded by
[Artifact layout, ownership and traceability](09-artifact-layout-ownership-and-traceability.md)
(ADR-0008): release 1 has a delivery repository per bounded context and one target repository
per Target, not the delivery monorepo of shape B. Repositories are created by a provisioning
App from the home repository, not by the developer's `gh` session in a wizard.
