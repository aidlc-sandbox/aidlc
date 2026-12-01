# Research: home repository and target repositories (2026-12-01)

A research agent gathered these findings on 2026-12-01 for the ticket "Home repository and
target repositories". The sources are GitHub docs, the `gh-aw` docs and source, Backstage docs
and source, the Maven and Angular docs, and read-only `gh` queries against the `aidlc-sandbox`
organization. Claims marked **unverified** were not confirmed against a primary source.
Claims marked **inference** follow from cited facts but are not stated anywhere.

It does not repeat "Safe agent triggering in a public repository", "Gate loop walking
skeleton" or "gh-aw spike".

Pinned sources:

- `github/gh-aw` at `c0ca76a6c5f84601e329350a73e179c677bb0fd0` (2026-12-01). Latest release
  `v1.2.2`. Docs site: https://github.github.com/gh-aw/
- `backstage/backstage` at `40fc2d202d61c23d4de2c4adde011f8cedb81aec`.
- `github/spec-kit` at `397d9d1b248421f46ede83114eec76ce8ac905a6`.
- `awslabs/aidlc-workflows` at `55b8c3a068ba1f09515da29183b0345295b3f22e`.

## Verdict

- **Events stay in the repository that holds the pull request.** A review or a merge in a
  target repository can only start a workflow that lives in that target repository. Every
  shape that puts gates outside the home repository needs a file in each target repository.
- **A caller stub plus a reusable workflow keeps the developer-login guard.** The called
  workflow sees the caller's `github` context, so `github.actor` is the human who reviewed or
  merged. Secrets and the `agent` environment must then live in the target repository.
- **`repository_dispatch` to the home repository loses the human.** The run reports the App
  that sent it. `gh-aw` admits such a run only through `on.bots`, never through `on.roles`.
- **The App can create repositories with a narrow permission.** "Repository creation" (new
  on 2026-10-13) plus "Contents" read is enough for `POST .../generate`. The App gets access to
  every repository it creates, even with "Only select repositories". The org owner must
  approve the new permission.
- **Nothing but files comes from a template.** Team access, rulesets, the `agent` environment
  and its secrets need API calls after creation, and most of them need "Administration"
  write. Organization rulesets would remove the ruleset step, but the Free organization
  returns 403 for them.
- **GitHub Packages needs a token even for public Maven and npm packages.** It accepts only
  `GITHUB_TOKEN` or a classic personal access token, never an App token.
- **A repository created from a clean template is free of the dev tooling.** Scaffolders can
  add their own agent files, though: `ng new --ai-config` writes AI tool configuration.
- **Shortlist:** B (one delivery repository per bounded context) for release 1. C as the
  corporate shape when the standards require one repository per microservice. A only as a
  fallback that changes the least today.

## 1. Prior art

### 1.1 `gh-aw`

`gh-aw` documents three ways to run agents from one repository against others.

**SideRepoOps (a "side repository").** A separate automation repository runs workflows and
writes to a main repository through `target-repo`.
https://github.github.com/gh-aw/patterns/multi-repo-ops/

- "A **side repository** is a dedicated automation repo that runs workflows targeting one or
  more main codebases. This keeps AI-generated issues, comments, and workflow runs isolated
  from your main repository."
- Its triggers are schedules and dispatches in the side repository. "Slash commands from a
  side repo require a bridge: a thin relay workflow in the main repo listens for the command
  and forwards it via `workflow_dispatch` to the side repo."
- The worked example gives the reason: "Because GitHub webhooks only fire in the repository
  where the event occurs, a thin relay workflow in the main repo forwards the command to the
  side repo via `workflow_dispatch`." The relay holds "a PAT with `Actions: write`" on the side
  repository.
  https://github.github.com/gh-aw/gallery/multi-repo/triage-from-side-repo/
- "Target-only checkout": a side repository can set `permissions.contents: none` to skip its
  own checkout and check out only the target.

**CentralRepoOps.** A central automation repository "holds the workflows, schedules, and
credentials; the software being improved stays in the target repositories". An optional
orchestrator dispatches workers with a target repository as input. "The workflows remain in
the central repository; they do not need to be installed in the software repositories."
https://github.github.com/gh-aw/patterns/central-repo-ops/

**Cross-repository safe outputs.** Most safe outputs take `target-repo`, `allowed-repos`, or
`target-repo: "*"`. https://github.github.com/gh-aw/reference/cross-repository/

- `create-pull-request` and `push-to-pull-request-branch` with a cross-repository target
  "require the target repository to be **checked out into the workflow workspace**".
- "The default `GITHUB_TOKEN` cannot access other repositories." Cross-repository reads and
  writes need a PAT or a GitHub App.

**Installing workflows from a source repository.**
https://github.github.com/gh-aw/guides/sharing-workflows/

- "The recommended enterprise pattern is to maintain one central `agentic-workflows`
  repository with versioned workflow templates and shared components. Consuming repositories
  then use `gh aw add` to install full workflows and `imports:` to pull in common modules."
- `gh aw add owner/repo/workflow@ref` writes a `source:` field. `gh aw update` pulls upstream
  changes "using a 3-way merge by default to preserve local edits".
- Remote `imports:` are resolved at compile time. "The compiled `.lock.yml` records the exact
  commit SHA of every remote import."

**`gh-aw` as a reusable workflow.** An agentic workflow can declare `on: workflow_call`.
https://github.github.com/gh-aw/reference/faq/

- "To share a central implementation without copying it, add `on: workflow_call` to its
  Markdown, compile it, and commit the `.lock.yml` under the central repository's
  `.github/workflows/`. Callers reference that file at the job level", for example
  `uses: my-org/agentic-workflows/.github/workflows/review.lock.yml@v1` with
  `secrets: inherit`.
- The activation job checks out the callee's `.github` and `.agents` folders at the exact
  executing revision (`job.workflow_sha`).
  https://github.com/github/gh-aw/blob/c0ca76a6c5f84601e329350a73e179c677bb0fd0/pkg/workflow/compiler_activation_context.go
- With only `GITHUB_TOKEN`, a cross-repository callee checkout is skipped (ADR-26336). The
  options are a custom activation token, or `inlined-imports: true`, which "embeds all
  imported content in the compiled `.lock.yml`".
  https://github.com/github/gh-aw/blob/c0ca76a6c5f84601e329350a73e179c677bb0fd0/docs/adr/26336-same-repo-guard-for-workflow-call-checkout.md
  and https://github.github.com/gh-aw/reference/imports/
- On failure, the compiled workflow prints: "For cross-repo workflow_call, secrets must be set
  in the repository that triggers the workflow."
  https://github.com/github/gh-aw/blob/c0ca76a6c5f84601e329350a73e179c677bb0fd0/pkg/workflow/compiler_activation_steps.go

The "Repo Factory" guide is not a repository creator. It is a recipe for an agent that
installs a portfolio of workflows into one existing repository.
https://github.github.com/gh-aw/guides/repo-factory/

### 1.2 GitHub Actions

**Reusable workflows** are called from a job with
`uses: {owner}/{repo}/.github/workflows/{filename}@{ref}`.
https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows

- "When a reusable workflow is triggered by a caller workflow, the `github` context is always
  associated with the caller workflow."
  https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations
- Runners and billing are "always evaluated using only the caller's context" (same page).
- Up to ten levels of nesting and 50 unique reusable workflows per caller file (same page).

**Required workflows** are now a ruleset rule, "Require workflows to pass before merging",
set at organization or enterprise level.
https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/troubleshooting-rules

- "Ruleset workflows support using the `pull_request`, `pull_request_target` and
  `merge_group` events." Filters such as `types` are ignored. The `pull_request` default types
  are `opened`, `synchronize` and `reopened`.
- "Ruleset workflows do not run on events triggered by the `GITHUB_TOKEN`."
- So a required workflow cannot react to a review or to a merge. It can enforce CI checks on
  agent pull requests, but it cannot carry the gate loop.

**Organization rulesets** target repositories by name or custom property "for customers on
GitHub Team or GitHub Enterprise plans".
https://docs.github.com/en/enterprise-cloud@latest/organizations/managing-organization-settings/creating-rulesets-for-repositories-in-your-organization

- Checked live: `gh api orgs/aidlc-sandbox/rulesets` returns 403, "Upgrade to GitHub Team to
  enable this feature." The organization is on the `free` plan.

### 1.3 Backstage software templates

A Backstage template loads a skeleton, fills in variables and publishes a repository.
https://backstage.io/docs/features/software-templates/ and
https://backstage.io/docs/features/software-templates/writing-templates

- The usual steps are `fetch:template`, then `publish:github`, then `catalog:register` with
  `catalogInfoPath: '/catalog-info.yaml'` (writing-templates page).
- `publish:github` "Initializes a git repository of contents in workspace and publishes it to
  GitHub". In the same call it sets branch protection, required code-owner reviews,
  collaborators (teams), repository variables, secrets and custom properties.
  https://github.com/backstage/backstage/blob/40fc2d202d61c23d4de2c4adde011f8cedb81aec/plugins/scaffolder-backend-module-github/src/actions/github.ts
- Separate actions exist for `github:environment:create` (with environment secrets and
  deployment branch policy) and `github:repo:rulesets:create`.
  https://github.com/backstage/backstage/tree/40fc2d202d61c23d4de2c4adde011f8cedb81aec/plugins/scaffolder-backend-module-github/src/actions
- The catalog groups components under a `System` (`spec.system`), which maps to a bounded
  context. https://backstage.io/docs/features/software-catalog/descriptor-format
- The pattern: the template carries files; every setting is an API call made after creation
  by a privileged identity.

### 1.4 Other agentic SDLC tools

- **Copilot cloud agent.** An issue in one repository can be assigned with
  `agent_assignment.target_repo`, "the repository where Copilot will work".
  https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api
  Actions-based sessions are single-repository: "Changes are made only in the specific,
  single repository context." Cloud sandbox sessions "can span across repositories in one
  organization".
  https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent
- **GitHub Spec Kit.** Specs live next to the code. A project is "directory-scoped", and each
  member project of a monorepo keeps its own `specs/`.
  https://github.com/github/spec-kit/blob/397d9d1b248421f46ede83114eec76ce8ac905a6/docs/how-to/monorepo.md
  Across repositories, "Publish a versioned contract artifact/package for consumers to pin, or
  synchronize a copy into each consuming repository."
  https://github.com/github/spec-kit/blob/397d9d1b248421f46ede83114eec76ce8ac905a6/docs/how-to/contract-driven-development.md
- **AWS AI-DLC.** Its records live inside the project, in a per-intent tree
  (`intents/`, legacy `aidlc-docs/`).
  https://github.com/awslabs/aidlc-workflows/blob/55b8c3a068ba1f09515da29183b0345295b3f22e/docs/harness-engineering/06-sensors.md
- None of the three runs a gate loop across repositories. The common pattern is: specs and
  run records stay with the code they describe, and contracts cross repository borders as
  versioned copies.

## 2. Triggering

The gate events are `pull_request_review` and `pull_request: closed`. They fire only in the
repository that holds the pull request (see 1.1). The table compares the ways a home
repository's agent can answer them.

| Mechanism | Actor GitHub reports | Where secrets and `agent` live | Which workflow file runs | Free, public | GHEC, private |
| --- | --- | --- | --- | --- | --- |
| Caller stub in target + reusable workflow in home (CLI adapter) | The human who reviewed or merged | Target repository (or org secrets) | Stub from the target; callee from home at the stub's `@ref` | Yes | Yes, with the home repository's Access setting |
| Caller stub + `gh-aw` workflow with `on: workflow_call` | Same | Target repository; `gh-aw` says so itself | Same; `gh-aw` reads `.github` of home at the callee SHA | Yes | Yes, same setting |
| `gh-aw` workflow installed in each target (`gh aw add`) | The human | Target repository | Copy in the target, pinned by `source:` | Yes | Yes |
| Relay in target + `repository_dispatch` to home | The App that sent it | Home repository | Home default branch | Yes | Yes |
| Relay in target + `workflow_dispatch` to home | The token's owner | Home repository | Home, at the given ref | Needs Actions write | Same |
| Ruleset required workflow | Not applicable | Target | Central repository | No (Team or GHEC) | Only `pull_request` opened/synchronize/reopened |

### 2.1 Caller stub plus reusable workflow

- **Actor.** The callee sees the caller's `github` context (1.2), so `github.actor` and
  `github.triggering_actor` are the human. The developer-login guard of ADR-0007 works
  unchanged. **Inference:** the guard was designed against exactly these context values.
- **Secrets.** "To use an environment secret in a reusable workflow, set `environment` on the
  job in the reusable workflow." "The job that calls the reusable workflow can't use the
  `environment` keyword." `secrets: inherit` passes the caller's secrets "in the same
  organization or enterprise".
  https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
  The environment belongs to the caller repository. `gh-aw` states it for its own callees
  (1.1). **Inference** for plain reusable workflows: the job runs in the caller's context.
- **Which file runs.** The stub comes from the target. On pull request events it comes from
  the pull request's merge ref, as the walking skeleton found. The callee comes from the home
  repository at the `@ref` in the stub. `@main` resolves at run time; a SHA is immutable.
  **Inference:** stale merge refs then affect only the stub, which rarely changes.
- **Prompts.** The callee must check out the home repository itself to read prompts and agent
  definitions from `main`. A public home repository needs no token. A private one needs a
  token with Contents read on it, for example an App token. **Inference**: the scoped token
  GitHub uses to download a private reusable workflow is not documented as usable for a
  checkout.
- **Policy.** "Allow OWNER, and select non-OWNER, actions and reusable workflows" allows
  "actions and reusable workflows within your organization". With SHA pinning required,
  "Reusable workflows can still be referenced by tag."
  https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization
  The sandbox has that policy (`allowed_actions: selected`, `sha_pinning_required: true`), so
  `@main` is allowed. Checked live.
- **Private callee.** "For private repositories, the Access policy on the Actions settings page
  of the called workflow's repository must be explicitly configured". A private caller can use
  private and public callees; a public caller only public ones.
  https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations
  and https://docs.github.com/en/actions/how-tos/reuse-automations/share-with-your-organization
- **Maintenance.** One stub file per target, plus the environment and its secrets per target.

### 2.2 `gh-aw` callee

- Everything in 2.1 applies.
- `on.roles` is checked in `pre_activation` against the actor's repository role. **Inference:**
  with a caller stub that is the human's role in the target repository.
- The activation job reads the home repository's `.github` and `.agents` at the callee SHA,
  but only with a custom activation token or `inlined-imports: true` (1.1).
- **Unverified, and decisive.** The checkout reference says the activation checkout "uses the
  PR **base SHA**" on pull request events, and "the resolved callee SHA when no PR event is
  active".
  https://github.github.com/gh-aw/reference/checkout/
  It does not say which repository's base SHA is used for a cross-repository callee on a
  review event. If it is the target's, prompts would load from the target. Needs a spike.

### 2.3 `gh-aw` installed in each target

- Native events and the human actor, as in a single repository.
- The compiled `.lock.yml` lives in each target and must be recompiled and committed there.
  The agent App has no Workflows permission, so every `gh aw update` is a human pull request
  per target. **Inference.**
- Most drift and most maintenance. It fits the corporate pattern of a central catalog of
  workflows, not a per-run delivery flow.

### 2.4 `repository_dispatch` to the home repository

- Runs from the home repository's default branch: "This event will only trigger a workflow
  run if the workflow file exists on the default branch."
  https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
  So secrets stay in the home `agent` environment, which admits `main`.
- Sending it needs Contents write on the home repository (`POST /repos/{owner}/{repo}/dispatches`
  is listed under "Contents" write).
  https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps
  The agent App already has Contents write on `aidlc`.
- **Actor.** `github.actor` is "the username of the user that triggered the initial workflow
  run". https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
  With an App token that is the App. `gh-aw`: "`on.roles:` is matched against repository
  collaborator roles and never matches an App sender"; the App must be listed in `on.bots`.
  https://github.github.com/gh-aw/reference/triggers/
- The reviewer's login can travel only in `client_payload` (at most 10 top-level properties,
  65,535 characters). Any holder of a Contents-write token on the home repository could forge
  it. "Safe agent triggering" already lists that token as a residual risk.
- A relay workflow is still needed in every target, with App credentials as a target secret.

### 2.5 `workflow_dispatch` to the home repository

- Needs Actions write on the home repository
  (https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps). The
  agent App does not have it.
- With `GITHUB_TOKEN` the actor is `github-actions[bot]` (walking skeleton). With an App token
  it is the App. Only a personal token keeps a human login, and the sandbox avoids personal
  tokens.

## 3. Secrets and environments by plan

| Feature | Free, public | Free, private | GHEC, private or internal |
| --- | --- | --- | --- |
| Repository secrets | Yes | Yes | Yes |
| Organization secrets | Yes | No | Yes |
| Environments, environment secrets | Yes | No | Yes |
| Deployment branch rules | Yes | No | Yes |
| Environment required reviewers | Yes | No | Yes |
| Reusable workflow in another repository | Public callee only | Not checked | Private or internal callee with Access setting |
| `secrets: inherit` | Same organization | Same organization | Same organization or enterprise |
| Standard hosted runners | Free | Included minutes | Included minutes |

Sources:

- "Organization-level secrets and variables are not accessible by private repositories for
  GitHub Free." An organization secret can be limited to all, private, or selected
  repositories.
  https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets
- "If you are using GitHub Free, environment secrets are only available in public
  repositories." Deployment branches and required reviewers have the same limit on Free.
  https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
- Standard GitHub-hosted runners "in public repositories" are free.
  https://docs.github.com/en/billing/concepts/product-billing/github-actions

What this means for target repositories:

- **Per-target environment.** Each target gets its own `agent` environment with the Claude
  token and App credentials. Rotation multiplies by the number of targets.
- **Organization secrets.** One copy, limited to selected repositories. But an organization
  secret is not tied to an environment, so any workflow in those repositories can read it.
  The environment's branch rule then guards only the jobs that name it. **Inference.**
- On GHEC both work. On Free both work only while the targets are public.

## 4. Creating repositories

### 4.1 Can the App create a repository from a template?

Yes. `POST /repos/{template_owner}/{template_repo}/generate` works with "GitHub App
installation access tokens". It needs one of:

- "Administration" repository permissions (write) and "Contents" repository permissions
  (read);
- "Contents" repository permissions (read) and "Repository creation" repository permissions
  (write).

https://docs.github.com/en/rest/repos/repos

"Repository creation" was added on 2026-10-13.
https://blog.github.com/changelog/2026-10-13-github-app-improvements-for-least-privilege-and-management/

- It "Allows the caller to create a repository in the account where it's granted".
  "Administration" write "also grants other repository administration features like deletion
  and transfer"; "Repository creation" does not.
- "When the repository is created, the app or user that created it will be given access to
  it."
- It is one of "three sensitive permission sets that require organization owner approval".
- "If your app only needs 'Administration' permission to create repositories, request the
  'Repository creation' permission instead."
  https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app

New repositories and the installation:

- "If the app creates any repositories, the app will automatically be granted access to those
  repositories as well." This holds with "Only select repositories".
  https://docs.github.com/en/apps/using-github-apps/installing-your-own-github-app
- Whether "All repositories" also covers repositories created by people is **unverified**; the
  current docs do not say.
- Checked live: `aidlc-sandbox-agent` is installed with `repository_selection: selected` and
  has Contents, Issues and Pull requests write and Metadata read. It cannot create
  repositories today.

### 4.2 What a template brings, and what it does not

- A repository from a template gets "the same directory structure and files" of the default
  branch, or of all branches, and "starts with a single commit". Git LFS files are not
  allowed in a template.
  https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template
  and https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-template-repository
- The docs list nothing else. **Inference:** settings, team access, rulesets, environments,
  secrets and custom property values are not copied. Backstage's design (1.3) assumes the same.
- `CODEOWNERS` and workflow files do come along, as files.
- **Unverified:** whether `generate` needs the Workflows permission when the template contains
  `.github/workflows/`. The endpoint's permission list does not mention it.

### 4.3 How the rest reaches a new repository

| Need | Mechanism | Permission (App) | Free | GHEC |
| --- | --- | --- | --- | --- |
| `CODEOWNERS`, stub workflow | Template file | none beyond creation | Yes | Yes |
| Teams with write access | `PUT /orgs/{org}/teams/{team_slug}/repos/{owner}/{repo}` | Administration write, Members read | Yes | Yes |
| Branch ruleset | Repository ruleset API | Administration write | Public only | Yes |
| Branch ruleset for many repositories | Organization ruleset by name pattern or custom property | Organization owner, once | No (403) | Yes |
| `agent` environment | `PUT /repos/{owner}/{repo}/environments/{name}` | Administration write | Public only | Yes |
| Environment secrets | `PUT .../environments/{name}/secrets/{secret_name}` | Environments write | Public only | Yes |
| Bounded-context tag | Custom property values | Custom properties write | API answers (schema empty) | Yes |

Sources: https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps,
https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
and
https://docs.github.com/en/organizations/managing-organization-settings/managing-custom-properties-for-repositories-in-your-organization.

- Code-owner teams "must have explicit write access to the repository, even if the team's
  members already have access". So team access is always an API call after creation.
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- Organization rulesets are "for customers on GitHub Team or GitHub Enterprise plans" (1.2).
  On GHEC one ruleset targeted by a custom property such as `bounded-context` would cover every
  new repository without a per-repository call.

### 4.4 Security

- Creating repositories needs only "Repository creation", which cannot delete or transfer.
- Configuring them needs "Administration" write, which can. That is the dangerous grant.
- **Recommendation (inference).** Keep the agent App as it is. Create and configure
  repositories with a separate identity, used only by a dispatch-only provisioning step that
  runs no agent:
  - in the sandbox, the developer's own `gh` session in a wizard, at no cost;
  - in the corporate environment, a provisioning App, or the platform's existing
    repository-creation process (Backstage-style), which is **unverified** for Northwind
    Lending.
- If the agent App ever gets "Repository creation", an agent that obtains its token could
  create repositories, but not delete them. ADR-0007 already mints the App token after the
  agent finishes.

## 5. Scaffolders

| Scaffolder | What it produces | Run from Actions | Version pin |
| --- | --- | --- | --- |
| Template repository | A copy of the files, one commit, no substitution | `POST .../generate` or `gh repo create --template` | The template's default branch at that moment; no pin |
| Maven archetype | A Maven project with groupId, artifactId, version and package substituted | `mvn -B archetype:generate` with the three archetype coordinates | `archetypeVersion` |
| Angular `ng new` (+ schematics) | A workspace with an initial application | `npx @angular/cli@<version> new <name> --defaults ...` | The CLI version; a schematic collection via `--collection` |
| Model application copied and renamed | A copy that a script or agent renames | Checkout, copy, rename, commit | The model application's tag or SHA |
| Backstage template | Skeleton plus variables, published and configured | Backstage itself, not Actions | The template's location |

Sources:

- Maven: "It is possible to get rid of the interactivity of the Maven Archetype Plugin by
  setting the interactive property to false or by using the -B flag." "The archetypeGroupId,
  archetypeArtifactId and archetypeVersion defines the archetype to use for project
  generation. The groupId, artifactId, version and package are the main properties".
  https://maven.apache.org/archetype/maven-archetype-plugin/examples/generate-batch.html
  A catalog from a custom repository needs a repository with id `archetype`, and a `server`
  entry with credentials if the repository needs them.
  https://maven.apache.org/archetype/maven-archetype-plugin/generate-mojo.html
  An archetype in GitHub Packages therefore needs a token (section 6).
- Angular: `ng new` "Creates and initializes a new Angular workspace with an initial
  application". `--defaults` disables prompts that have a default; `--collection` is "A
  collection of schematics to use in generating the initial application".
  https://angular.dev/cli/new
  Schematics are "packaged into collections and installed with npm"; `ng generate`, `ng add`
  and `ng update` run them. https://angular.dev/tools/cli/schematics
- The synthetic standards already pick the model-application route. TEC-006: "A new
  microservice shall be created by copying `service-template` and renaming its group id,
  artifact id, base package and application name." The frontend standard says the same of
  `app-template`. Both live in `synthetic-inputs/standards/`.

Notes:

- A template repository cannot rename packages. The rename is a second step: a script, or the
  agent in the first Code pull request. A Maven archetype does it in one step, but it must be
  built and published first. **Inference.**
- A template repository has no version pin. Tag the model application and copy from the tag
  for reproducible runs. **Inference.**

## 6. Devkit libraries across repositories

GitHub Packages:

- "You need an access token to publish, install, and delete private, internal, and public
  packages." This is said on both the Maven and the npm registry pages.
  https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-apache-maven-registry
  and https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry
- "GitHub Packages only supports authentication using a personal access token (classic)", plus
  `GITHUB_TOKEN` inside Actions. App tokens are not listed.
  https://docs.github.com/en/packages/learn-github-packages/about-permissions-for-github-packages
- Maven (and Gradle) are repository-scoped: a package "inherits the permissions and visibility
  of the repository in which the package is published". npm supports granular permissions.
- "To install packages associated with other private repositories that `GITHUB_TOKEN` can't
  access, use a personal access token (classic)". For granular registries such as npm, give
  "GitHub Actions access to the repositories where your workflow is run" on the package's
  settings page.
  https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility
- **Unverified:** whether a target repository's `GITHUB_TOKEN` can install a *public* Maven
  package published from another repository. The docs imply it, but do not say it.
- **Consequence for GHEC (inference).** A private Maven package in another private repository
  cannot be read with `GITHUB_TOKEN` and cannot be granted per repository. It needs a classic
  personal token, which ties the pipeline to a person.

Costs: "GitHub Packages usage is free for public packages." Private quotas are 500 MB storage
and 1 GB transfer a month on Free, 50 GB and 100 GB on GHEC. Downloads by Actions with
`GITHUB_TOKEN` do not count against transfer.
https://docs.github.com/en/billing/concepts/product-billing/github-packages

Free options for the sandbox:

1. **Public GitHub Packages.** Publish `error-model`, `event-envelope` and the design system
   from a public devkit repository. Consumers use `GITHUB_TOKEN` with `packages: read`.
   Developers on their laptops need a classic token.
2. **Build from source in CI.** Check out the devkit repository and run `./mvnw install` or
   `npm pack` before the build. No registry and no token for a public repository. It slows
   every build. **Inference.**
3. **Vendor into the model application.** The template carries the library sources or jars.
   Simple, but every target holds a copy that drifts. **Inference.**

The corporate environment probably has its own artifact registry; that is **unverified**.

## 7. Traceability across repositories

- Short references (`#26`, `owner/repo#26`) are autolinked only "within conversations on
  GitHub". "Autolinked references are not created in wikis or files in a repository."
  https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls
  Links inside artifact files must be full URLs.
- Custom autolinks (for Jira keys, for example) "are available in repositories with GitHub
  Pro, GitHub Team, GitHub Enterprise Cloud". Not on Free.
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/configuring-autolinks-to-reference-external-resources
- Code search over the REST API considers "Only the default branch" and is limited to "10
  requests per minute". It accepts installation tokens and works without a token for public
  resources. https://docs.github.com/en/rest/search/search
  It is too slow and too partial for a checker.

What a checker needs (inference):

- Stable identifiers in every artifact's front matter (spec rule, epic, story, task, ADR,
  contract, target), and the run's identifier in every pull request body.
- Cross-repository links as permalinks pinned to a commit SHA, so a later change cannot break
  them.
- A list of the run's repositories. A custom property such as `bounded-context`, or a
  Backstage-style `catalog-info.yaml` with `spec.system`, can provide it.
- Read access to each repository: none for public ones; an App installation token with
  Contents read for private ones. The App sees the repositories it created (4.1).
- Clone or read each repository and parse the files. One repository per run (shape B) needs
  no cross-repository step at all.

## 8. The agent's view

- A repository created from a template contains only the template's files (4.2). If the
  template has no `.claude/`, `CLAUDE.md` or Pocock skills, the "gh-aw spike" conflict does
  not arise for stages that run there.
- `gh-aw` restores `.claude/`, `.github/`, `.agents/`, `CLAUDE.md` and `AGENTS.md` from the
  base branch on pull request events (gh-aw spike). In a target repository that base is the
  target's own `main`. Whatever agent files the template or a scaffolder put there become
  agent configuration. **Inference.**
- Scaffolders can add such files. `ng new` has an `ai-config` option, "Specifies which AI
  tools to generate configuration files for", with values `claude-code`, `cursor`,
  `gemini-cli`, `open-ai-codex`, `vscode` and `none`. https://angular.dev/cli/new
  Generators must run with `--ai-config=none`, and the model applications must not carry agent
  files.
- A `gh-aw` callee checks out the home repository's `.github` and `.agents` in the activation
  job, in cone mode, so the home repository's root files come along. **Unverified:** whether
  any of that reaches the agent job's workspace.
- Stages that still run in the home repository keep the conflict. That is shape A for
  Planning to Design.

## 9. Comparison of the candidate shapes

- **A.** The home repository holds the product and the run artifacts. Code lives in
  per-target repositories.
- **B.** The home repository holds the product only. One delivery repository per bounded
  context holds the run artifacts and all its code (a monorepo of its microservices and
  frontend applications).
- **C.** The home repository holds the product only. One delivery repository per run holds
  the artifacts, and one code repository per target holds the code.

| Criterion | A: home + per-target code | B: delivery monorepo per bounded context | C: delivery repo + per-target code repos |
| --- | --- | --- | --- |
| Triggering | Planning to Design unchanged in home. Code gates in each target need a stub (2.1) | Every gate in one repository: one stub per run, native events, human actor | Stubs in the delivery repository and in every code repository |
| Secrets | Home `agent` env plus one per target, or org secrets | One `agent` env per run | One env in the delivery repo plus one per target |
| Repository creation | One per new target, during Architecture or Code | One per run, before Planning | One per run plus one per new target |
| Rulesets, CODEOWNERS | Home rules as now; each target needs team access and a ruleset (Tech Lead) | One repository: per-role paths in one `CODEOWNERS`, one ruleset | Roles split: PM, Architect and UI/UX in delivery repo; Tech Lead in each code repo |
| Devkit consumption | Each target consumes the devkit (6) | One build consumes it once per stack | Each target consumes it |
| Traceability | Artifacts → code crosses repositories; permalinks needed | Inside one repository; relative links; only spec and catalog are external | Two hops: home spec → delivery artifacts → code repos |
| Agent's view | Code stage clean; Planning to Design still see home dev tooling under `gh-aw` | Clean for every stage | Clean for every stage |
| Free vs GHEC | Free only while targets are public; GHEC fine. Org rulesets would help only on GHEC | Free with a public delivery repository; GHEC fine | Same as A, with more repositories |
| Fit with the model | Pilot output mixed into the product repository, against the glossary ("output of the product, not part of it") | Fits one run per bounded context (ADR-0005). An existing target in another repository breaks the shape | Fits one repository per microservice (TEC-006). Most moving parts |
| Main cost | Smallest change today; the dev-tooling conflict stays | Monorepo may contradict corporate standards | Most per-repository setup and most cross-repository links |

## 10. Shortlist

1. **B for release 1.** One delivery repository per bounded context, created from a template
   that carries the stub workflows, `CODEOWNERS`, the model applications and no agent files.
   - The gate loop keeps its native gestures and the human actor in one repository.
   - One environment, one ruleset and one team-access step per run, done by a provisioning
     wizard with the developer's own session. The agent App stays as it is.
   - Traceability needs no cross-repository step except back to the spec and the catalog.
   - It removes the "gh-aw spike" conflict for every stage.
   - Risk: an architecture decision that extends an existing target in another repository.
     The vertical slice creates new targets only, so release 1 can defer it.
2. **C as the corporate shape.** If Northwind Lending requires one repository per
   microservice (the synthetic TEC-006 suggests it), C is B with the code split out.
   - On GHEC an organization ruleset targeted by a custom property removes the per-repository
     ruleset step.
   - The callee and the stubs are the same as in B, so B can grow into C.
3. **A as the fallback.** It changes the least today, but it keeps run output in the product
   repository and keeps the dev-tooling conflict for four of five stages.

Rejected for the trigger: `repository_dispatch` and `workflow_dispatch` to the home
repository (they lose the human actor), and ruleset required workflows (no review or merge
events).

The choice belongs to "Artifact layout, ownership and traceability".

## 11. Costs and maintenance by hand

- **Sandbox, Free, public repositories:** all of the above costs nothing. Hosted runners and
  public packages are free. Each new repository needs, by hand or by a wizard: team access,
  a repository ruleset, the `agent` environment and its secrets, and the template's stub.
- **GHEC, private repositories:** environments, organization secrets and organization
  rulesets are all available. Private packages count against 50 GB storage and 100 GB
  transfer. A Maven package read across private repositories needs a classic personal token.
- **Rotation:** with per-repository environments, the Claude token and App key are set once
  per repository. With organization secrets, once, at the cost of the environment gate.

## 12. Unverified points

1. Whether a `gh-aw` `workflow_call` callee, on a `pull_request_review` event in the caller,
   reads prompts and `.github` from the home repository or from the target's base SHA (2.2).
2. Whether anything from the home repository's activation checkout, such as the root
   `CLAUDE.md`, reaches the agent job of a `gh-aw` callee (8).
3. Whether the environment named in a plain reusable workflow is always the caller
   repository's (2.1). `gh-aw` says so for its own callees; GitHub docs imply it.
4. Whether `POST .../generate` needs the Workflows permission when the template contains
   `.github/workflows/` (4.2).
5. Whether "All repositories" on an App installation covers repositories created later by
   people (4.1).
6. Whether a target repository's `GITHUB_TOKEN` can install a public Maven package published
   from another repository (6).
7. Whether a private home repository's callee can check out the home repository with the
   token GitHub issues for downloading the workflow (2.1).
8. Whether template generation copies nothing but files; the docs only list what is copied
   (4.2).
9. Whether reusable workflows across private repositories work on Free; not checked, since the
   sandbox is public.
10. Northwind Lending's real rules: one repository per microservice or not, its artifact
    registry, and its repository-creation process.
