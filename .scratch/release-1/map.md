# Release 1 map

Label: wayfinder:map

## Destination

Nothing is left to decide before `/to-spec` writes `.scratch/release-1/spec.md`: the spec of
Northwind AI-SDLC release 1. Release 1 is the product running one vertical slice of the pilot
end to end in the sandbox: the synthetic functional spec of one bounded context, then the plan
and epics, architecture decisions and contracts, stories and tasks, a design proposal, and one
microservice and one frontend application whose code pull requests are approved, with the
traceability chain complete and the five success criteria measurable. At least one gate of the
slice is passed from Jira: a reviewer with no GitHub account sees the pull request there and
approves or rejects it with a comment by transitioning the issue.

The spec also covers three documents for people, delivered with release 1: the documentation
of how the product works, with flow and sequence diagrams, read by no Agent; a guide to
adopting the product in the corporate environment; and a roadmap that classifies the cuts by
relevance and orders the improvements toward an enterprise product. The developer added them
on 2026-12-06.

## Notes

**Read first:** `docs/brief.md`, `docs/adr/`, `GLOSSARY.md` and the files in `docs/research/`.
Use the glossary's terms in every ticket and answer.

**Skills:** grilling tickets call `grilling` and `domain-modeling`; research tickets call
`research`; prototype tickets call `prototype`; task tickets that hand the developer a
checklist can use `wizard`.

**This map plans, it does not build.** It decides how the product is made. What the product
produces for the pilot (epics, architecture decisions, the microservices that realise a
bounded context) is proposed by agents at run time and is never a ticket here. Where a
bounded context begins and ends is decided upstream by people and reaches the product as an
input.

**Standing preferences**

- The developer decides alone; no other Northwind Lending person is consulted.
- The developer is one person and plays every Role in the sandbox. Nothing may need a second
  person to finish release 1.
- Speed matters most. Prefer the simplest option that still exercises the mechanic, and say so
  when an option is being cut for speed. Every cut must be easy to take up again later: the
  answer says what would have to be added to bring it back, and the same change adds a line to
  the [register of cuts](cuts.md).
- Every answer ends with a **Portability** line: what changes when the product moves from the
  sandbox to the corporate environment.
- All repository content is in English.
- The product never polls. Every reaction starts from an event (a workflow trigger, a
  dispatch, a push from Jira); a scheduled scan counts as polling. Recovery after a failure is
  the next event or a manual re-run.
- The repository is public. The company is called Northwind Lending and the product Northwind
  AI-SDLC; never write the real company name or its business specifics anywhere in it.

**Fixed while charting** (do not reopen without the developer)

- Sandbox: public repositories on GitHub Free (ADR-0008), Claude Code in GitHub Actions on a personal
  Claude Max subscription, a Jira Cloud Free site reached over REST. Corporate environment:
  GitHub Enterprise Cloud, GitHub Copilot, the company's Jira Cloud. No Amazon Bedrock
  (ADR-0004).
- All pilot inputs are synthetic. No real Northwind Lending material enters the sandbox.
- The Copilot runtime is not run in the sandbox. Release 1 builds the `gh-aw` adapter anyway,
  proven once on `engine: claude` ("Copilot adapter in release 1", ADR-0013).
- The vertical slice exercises all five stages (ADR-0005) on two targets: one microservice and
  one frontend application, with a design proposal approved by UI/UX. The developer chose this
  on 2026-11-29 to avoid a separate later effort for the frontend.
- Frontend targets are Angular 19, with Node.js as toolchain only. The rest of the frontend
  stack comes from the synthetic frontend standards and devkit.
- Approvals from Jira are in release 1. The developer redrew the scope on 2026-12-05, after
  "Jira mirror" had ruled them out: a non-technical reviewer, such as the functional expert,
  approves or rejects from Jira with no GitHub account. The Gate stays a pull request review,
  which a Proxy reviewer records for them (ADR-0014).
- What a reviewer decides on in Jira is self-contained: it carries the Artifact's content and
  never depends on a link to a repository (ADR-0014).

**Facts every session should know**

- A pull request author cannot approve their own pull request, so agents open pull requests
  under a GitHub App or bot identity, never with the developer's token.
- Events created with the default `GITHUB_TOKEN` do not start further workflow runs, except
  `workflow_dispatch` and `repository_dispatch`.
- On GitHub Free, CODEOWNERS and rulesets are enforced only in public repositories. A free
  organization adds teams, team code owners and the required-reviewers rule.
- Actions logs of a public repository are readable by anyone.
- CI runs share the subscription's usage allowance with the developer's interactive work, and
  a run that hits the limit fails until the reset.
- The Rovo MCP server is not offered on Jira Cloud Free.
- The sandbox Jira site is `aidlc-sandbox.atlassian.net`, on Free. Its project roles and
  permission scheme are frozen since the downgrade from the trial, while users, product roles
  and groups stay editable; scripts call it through
  `https://api.atlassian.com/ex/jira/{cloudId}`.
- The site has a second person, "Functional Expert (sandbox)" (`712020:76c95afb-a9e6-43db-855e-3b27bcea318b`),
  a plain Jira user with no GitHub account. Every Jira user there can transition every `AIDLC`
  issue, except where a workflow condition limits a transition to a group, as on a `Review`
  issue; only the developer can administer the project or edit Automation rules.
- The `agent` environment admits `main` and `refs/pull/*/merge`, so reviews and merges start
  agents natively. Every delivery and target repository gets the same environment. Agents run through the pinned Claude Code CLI (`claude -p`), not
  `claude-code-action`, and the adapter follows `gh-aw`'s shape (ADR-0007). A second adapter
  generates committed `gh-aw` workflows, chosen per job by the environment file's `runtime`
  (ADR-0013).
- A stub calls the home repository's reusable workflow at `@main` with `secrets: inherit`;
  without it the callee gets the caller's `agent` environment with empty secrets. Both Apps are
  installed on all repositories of `aidlc-sandbox` (ADR-0008).
- The workflow keeps no state (ADR-0011). A `push` to `main` or a manual dispatch evaluates
  the whole run and starts every work item that can start, and a run that publishes a pull
  request evaluates it once more before it ends (ADR-0016). The branch `aidlc/<stage>/<id>` is
  a work item's identity and its claim, and `docs/run.yaml` holds the run scope, which changes
  only through the pull request of the `scope` dispatch.
- Concurrency groups do not span repositories.
- Check runs and commit statuses follow the Actions retention since 2026-10-01, so it stays at
  90 days, the maximum for public repositories (ADR-0012).
- Functional Expert is a seventh Role and owns the epics with the Product Manager. In the
  sandbox its team holds only the Proxy reviewer, so the Planning pull request waits for the
  decision from Jira; the developer joins the team to approve on GitHub if that path breaks
  (ADR-0014).
- On Jira Free a workflow condition can limit a transition to a group, and a validator can
  require the comment, even though the permission scheme is frozen. `AIDLC` has the issue type
  `Review` with its own workflow; the other types keep the simplified one.
- The Proxy reviewer is `aidlc-proxy-reviewer`, the only member of `functional-expert`. Its
  fine-grained token can review pull requests in every repository of `aidlc-sandbox` but only
  where the team has write, which a repository must grant explicitly for code owners. Token and
  account credentials are in `.env` (mode 600) at the root of the developer's clone of the
  home repository, which `.gitignore` keeps out of git; the developer uses no password
  manager. The workflows read the token from the `gate` environment (ADR-0015).
- A Jira Automation rule's "Send web request" fails silently for the reviewer and never
  retries: its audit log shows the error, and the rule's owner gets Jira's error email if
  "Notify on error" is set (unverified). Each rule run costs 2 steps of the 150 a month on
  Free. The scoped Jira token cannot read group membership.
- A concurrency group keeps one pending run, which a newer one replaces. Since 2026-05-07
  `queue: max` keeps up to 100 in order.
- Actions write on a fine-grained token also cancels and deletes runs, deletes logs and
  artifacts and disables workflows. A dispatch needs its owner to have write on the
  repository.
- Every Jira user can edit every `AIDLC` issue, labels, description and attachments included,
  so whatever a job reads from an issue is checked against the changelog's authors (ADR-0015).
- The home repository has three environments that run no agent: `jira`, `provisioning` and
  `gate`, which holds the Proxy reviewer's token. The workflow `review` writes Review issues
  and records Jira decisions; the Jira mirror never reads Jira back.
- `gh-aw` lets the agent name the pull request's branch. `preserve-branch-name: true` drops the
  random suffix and `allowed-branches` refuses names outside a pattern.
- The subscription is Max 5x with usage credits closed. `claude -p` in `stream-json` reports
  the five-hour and seven-day utilization in an undocumented `rate_limit_event`. Opus 5.5 and
  Sonnet 5.5 default to `medium` effort.
- A draft pull request requests no code owner. The agent App's `@team` mention notifies nobody and it cannot request a team's review without Members read. "Request changes" needs text, and a push dismisses approvals but not a request for changes.

## Decisions so far

<!-- one line per closed ticket: [title](issues/NN-slug.md): gist -->

- [Copilot as the corporate runtime](issues/01-copilot-as-the-corporate-runtime.md): GitHub Agentic Workflows on the Copilot engine is the likely surface, Copilot CLI in Actions the fallback, the cloud agent blocked by user-token and self-approval rules; skills, `AGENTS.md` and plain prompts are portable, agent files, model identifiers, hooks and the workflow layer are generated per runtime.
- [Safe agent triggering in a public repository](issues/02-safe-agent-triggering-in-a-public-repository.md): safe enough if all agent output and logs are accepted as public; collaborator-only pull requests and issues, a login guard in every workflow, an environment-scoped token and an App that cannot edit workflows; checklist on the research branch.
- [Exposing standards and the catalog to agents](issues/18-exposing-standards-and-the-catalog-to-agents.md): Copilot Spaces over MCP has no query and drops repository sources, so it is not shortlisted; the candidates are sparse checkout plus index files, one Agent Skill per collection, and GitHub MCP file reads driven by the same index files; the choice is left to spec ingestion and catalog consultation.
- [Workflow stages and artifact flow](issues/03-workflow-stages-and-artifact-flow.md): one run takes one bounded context through Planning, Architecture, Stories, Design and Code; Architecture precedes Stories and also proposes each microservice's contract; one code pull request per story and per target; release 1 exercises all five on a slice with one microservice and one frontend application (ADR-0005). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Synthetic pilot inputs and the vertical slice](issues/04-synthetic-pilot-inputs-and-the-vertical-slice.md): the slice is one whole epic of the Depreciation bounded context, chosen after the Planning gate; inputs are a 30 to 40 page specification, about ten standards files that choose Quarkus, a catalog of six documented microservices (neighbouring contexts included) and a minimal executable devkit; five planted cases with a key; documents written by a task ticket, devkit built with release 1.
- [Write the synthetic inputs](issues/20-write-the-synthetic-inputs.md): written under `synthetic-inputs/` (a 19,800-word Depreciation specification with 123 rules and 15 script-checked examples, nine standards files, six catalog entries, a design system description, provenance note); the key of the five planted cases is in the ticket.
- [Provision the GitHub sandbox](issues/05-provision-the-github-sandbox.md): org `aidlc-sandbox`, public repo `aidlc-sandbox/aidlc` with history neutralized to Northwind Lending, six role teams, custom App `aidlc-sandbox-agent` without Workflows, secrets only in the `agent` environment; safe-triggering checklist applied, with an admin bypass on the `main` ruleset so the developer pushes directly; F2–F4 checks moved to the walking skeleton. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Provision the Jira Cloud Free site](issues/06-provision-the-jira-cloud-free-site.md): Free site `aidlc-sandbox`, set up during its Standard trial so the developer keeps project admin and delete after the downgrade; company-managed Scrum project `AIDLC` with a required select field on its screens; scoped token stored locally only; entity properties are not searchable by JQL without an app, labels are.
- [Agent runtime portability](issues/07-agent-runtime-portability.md): agents are written once as runtime-neutral agent definitions and a runtime adapter per runtime runs them; `gh-aw` on Copilot is the corporate target, CLI the fallback; release 1 builds only the Claude Code adapter plus a mapping table; agents never commit or open pull requests, never load the dev tooling, and use no hooks, MCP or subagents (ADR-0006). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Gate loop walking skeleton](issues/08-gate-loop-walking-skeleton.md): the loop works with native gestures. A dispatch starts a stage, "Request changes" a revision, and the merge the next stage, once the `agent` environment admits pull request merge refs. The adapter runs the pinned CLI in `gh-aw`'s shape instead of `claude-code-action`. One approval satisfies several code-owner and required-reviewer teams. F2 passed and F3 stays unverified. A dummy stage takes about 1 minute (ADR-0007). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Copilot in the sandbox at no cost](issues/21-copilot-in-the-sandbox-at-no-cost.md): `gh-aw` on Copilot is not possible on Copilot Free, and organization plans are paid. Plain `copilot -p` with a Copilot Free PAT and automatic model selection is the only zero-cost candidate, unverified in Actions. The gh-aw spike uses the Claude engine on API credit.
- [gh-aw spike](issues/23-gh-aw-spike.md): the gate loop runs as real `gh-aw` workflows on the `claude` engine, differing from the corporate ones only in `engine:`, once three defaults are overridden. A run costs about 0.23 to 0.26 USD and 5.5 minutes, more than half of it threat detection, so ADR-0007's CLI adapter stays. `gh-aw` loads `.claude/`, `CLAUDE.md` and `AGENTS.md` as agent configuration, which conflicts with ADR-0006 while the dev tooling shares the repository.
- [Home repository and target repositories](issues/24-home-repository-and-target-repositories.md): only a caller stub plus a reusable workflow in the home repository keeps the gate loop native across repositories; one delivery monorepo per bounded context fits release 1, one repository per target is the likely corporate shape; repository creation needs a separate identity; `gh-aw` callees across repositories are unverified. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Artifact layout, ownership and traceability](issues/09-artifact-layout-ownership-and-traceability.md): runs live outside the home repository, in a delivery repository per bounded context for artifacts and a target repository per target, which DevOps approves as a manifest at the Architecture gate and a separate provisioning App creates from the home repository; contracts live in the delivery repository and are copied to targets; hierarchical identifiers (`DEP-E01-S03-T2`) in YAML front matter and commit footers (ADR-0008). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Spec ingestion and catalog consultation](issues/10-spec-ingestion-and-catalog-consultation.md): the workflow gives each stage only the reference material it is entitled to, by sparse checkout of the reference repository through hand-written index files; the specification stays one file with a script-built specification index and a format contract checked at run start; Planning and Architecture read it whole, later stages by `covers` plus one hop of "cited by"; one architecture decision per run is the catalog consultation, with an outcome for every catalog entry (ADR-0009). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Product configuration](issues/12-product-configuration.md): everything lives under `product/` of the home repository. Six agent definitions (Markdown with front matter) carry model, skills, abstract tools, commands and `reads`, which replaces the stage-to-material table. `product.yaml` holds the approval matrix and baseline, plus two environment files with one schema. CODEOWNERS, rulesets and runtime files are generated, never committed. The Claude Code adapter appends `product/AGENTS.md` to the system prompt, loads only the listed skills, removes bundled skills and CLAUDE.md, and calls the product at `@main` with its SHA in every pull request (ADR-0010). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Methodology source for stage skills](issues/13-methodology-source-for-stage-skills.md): skills are written in our own words with the sources as reading material, one per kind of artifact plus a shared `test-first`, each with steps, a template and a self-check; they hold method, never Standards; a product agent cannot ask, so it writes marked assumptions and lists them as "Open questions" in the pull request body; provenance in `product/skills/PROVENANCE.md`, MIT notices only where text is copied. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Code stage quality bar](issues/14-code-stage-quality-bar.md): the Standards are the bar. Their checks live in the Devkit templates, and the product's CI overlay adds contract match, a test per covered rule and example, no catalog call outside `reuses`, and kustomize/kubeconform validation. The sandbox cuts static analysis, vulnerability scanning, the image build and changed-code coverage (80 % on the whole module instead). The adapter opens code pull requests as drafts and marks them ready when the checks are green. No end-to-end tests are written: the frontend meets the microservice only through the contract. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Jira mirror](issues/15-jira-mirror.md): a full-state reconciliation in the home repository's `jira` environment, started only by dispatches on a push to `main` of the delivery repository and on a merged code pull request; epics, stories and tasks become Epic, Story and Sub-task, found by the label `aidlc-<id>`; remote links to artifacts, gate and code pull requests; only moves to Done, never deletes; no notification on failure in release 1; no GitHub for Atlassian. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Design proposal form](issues/19-design-proposal-form.md): `design.md` per epic (screens with component tree, states, interactions by contract operation) plus one static HTML mock per screen in `ds-` tags, drawn by a static kit shipped with the design system; the adapter renders every state to PNG with headless Chrome after the agent, so UI/UX reviews images inline and sees image diffs on revisions; `code-app` reads the Markdown and the mocks; no preview deployment, one theme and one width. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Cross-repository gate loop](issues/25-cross-repository-gate-loop.md): the ADR-0008 loop works across repositories on the CLI adapter and on `gh-aw`, provisioning included; stubs must pass `secrets: inherit` (otherwise the `agent` environment resolves with empty secrets), a `gh-aw` callee needs `inlined-imports: true` and loads the caller's `CLAUDE.md`, the provisioning App needs Contents too and no Secrets, and only "All repositories" lets the agent App reach new repositories (ADR-0008 amended).
- [Stage orchestration](issues/11-stage-orchestration.md): the workflow keeps no state; a push to `main` or a manual dispatch evaluates the whole run with one "next work" function over approved artifacts, the run scope in `docs/run.yaml` and branches named `aidlc/<stage>/<id>`, which are both identity and claim; a "Request changes" review starts a revision; recovery is a re-run, a dispatch, or deleting the branch; no global limit on agents; six cuts in the register (ADR-0011). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [A gate result on GitHub without a reviewer account](issues/28-a-gate-result-on-github-without-a-reviewer-account.md): an App review never satisfies code owners or `required_reviewers`; at no cost, either a required check bound to a dedicated gate App (Jira-owned paths get no code owner, and the required approval count drops to 0 everywhere) or a machine account as proxy reviewer; the check is a lock, not a record; the sandbox retention of 3 days also erases checks. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Carrying a Jira transition to GitHub](issues/27-carrying-a-jira-transition-to-github.md): one Jira Automation rule (work item transitioned, then "Send web request" to `workflow_dispatch` with a hidden fine-grained token holding only Actions write), the workflow reading the transition back from the changelog; on Free about 75 transitions a month, then silently dropped until the reset; the developer is the actor of the started run; anyone who can edit the rule can redirect the token; all unverified. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Guardrails and audit](issues/16-guardrails-and-audit.md): guardrails limit what an agent can reach (no secret, read-only inputs, a check of the changed paths, the Gate), not what it can run; `dontAsk` with `tools` and `commands` as flags and a fixed denial of web, MCP and subagents; new `writes`, `timeout` and `max_turns` in agent definitions, and protected paths that include agent configuration; transcript as a 30-day artifact, the **Agent record** in the pull request; Actions retention 90 days because checks follow it; nothing for client banks (ADR-0012). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Copilot adapter in release 1](issues/22-copilot-adapter-in-release-1.md): yes, as a generator of one committed `gh-aw` workflow per agent definition, with the prompt carrying the definition and `product/AGENTS.md`, no `.agent.md`, a drift check in CI, and only `opus` and `sonnet`; proven by compilation always and one gate loop on `engine: claude`, while the slice runs on the CLI adapter only; the move is a checklist of settings that touches no agent definition or skill (ADR-0013). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)

- [When an agent cannot converge](issues/26-when-an-agent-cannot-converge.md): a Work item is stopped when its last job failed or its pull request had five Revisions (`revision_limit` in `product.yaml`, counted from the App's replies); it then gets a "Work item stopped" comment of the App with cause and ways on, and nobody else is told; a red draft waits for a review with no deadline; `timeout` and `max_turns` start at 30/100 for document agents and 60/200 for code agents.
- [Add a reviewer without a GitHub account to the Jira site](issues/29-add-a-reviewer-without-a-github-account-to-the-jira-site.md): "Functional Expert (sandbox)" is a plain Jira user on a plus alias of the developer's mailbox, with no GitHub account; it can browse, comment, edit and transition every `AIDLC` issue but cannot administer, delete or see Automation; the site stays on Free with 2 users; users, product roles and groups are still editable without a trial, while project roles and the permission scheme stay frozen, so the sandbox cannot restrict a transition to a reviewer role. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Gate with Jira approvals](issues/30-gate-with-jira-approvals.md): the Gate stays a pull request review; a holder with no GitHub account decides in Jira and a Proxy reviewer, a machine account in the Role's team, records it as an ordinary review, with "Request changes" and a required comment for a rejection; Functional Expert is a seventh Role that owns the epics with the Product Manager, so Planning is the Gate passed from Jira; a person on GitHub merges; the issue in Jira is self-contained (ADR-0014).
- [Measuring the success criteria](issues/17-measuring-the-success-criteria.md): a `report` workflow in the home repository, dispatched by hand or once when the run is over, recomputes every criterion from git and pull requests into a job summary and an artifact, with counts and no targets; lead time from the delivery repository's first commit to the last code merge, split into agent time and Gate wait; **First-pass approval** per six work item types; whole-module line coverage from a build of each target's `main`; catalog reuse over reused and rejected, plus realised reuse in code; per-rule chain completeness on the slice epic; planted cases and agent usage as extra sections; Jira is still not a source. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Review issue in Jira](issues/32-review-issue-in-jira.md): one Jira issue of a new type `Review` per pull request, assigned to the holder, with an info panel (what to decide, for which commit, how), a one-line index, the summary and Open questions, and each Artifact as a PDF named with the commit; Approve, or Request changes with a comment Jira requires, both limited to a Jira group by a workflow condition that works on Free; a Revision replaces the PDFs, posts the Agent's reply and goes back to review; the other owner's reviews, a stopped Work item, the merge and the close become comments and statuses; Jira's own emails tell the holder.
- [Create the Proxy reviewer account](issues/34-create-the-proxy-reviewer-account.md): `aidlc-proxy-reviewer`, a Free machine account with 2FA, is a `member` of `aidlc-sandbox` and the only member of the closed team `functional-expert`, which has no repository access yet; its fine-grained token (all repositories, Pull requests write, expires 2027-06-29) needed the owner's approval and sits only in the developer's password manager; the code-owner check is left to "Jira approval walking skeleton". (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Jira approval walking skeleton](issues/31-jira-approval-walking-skeleton.md): an approval and a rejection given in Jira reached the pull request as reviews of the Proxy reviewer in 16 to 20 s, through one Automation rule (2 steps a decision) and a job that rereads the changelog; the approval satisfied `functional-expert` where the developer's alone did not, a rejection started a Revision that carried the comment, both lapsed on push, a decision on a superseded commit recorded nothing, and the merge started the next work; a failed web request shows only in the rule's audit log, and a manual dispatch recovers it; the scoped Jira token cannot read groups.

- [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md): a transition only wakes a workflow `review` in the home repository, one reconciliation per pull request that records a valid Jira decision and then brings the Review issue in line; the rule's token is the machine account's, with Actions write on the home repository only, and the Proxy reviewer's token lives alone in a new `gate` environment; who holds a Role in Jira is a list of account ids in the environment file, checked together with the Jira group; eight checks, among them that the product's account wrote what the holder saw; the holder gets a confirmation comment, and its absence is the only sign of a failed path (ADR-0015). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Reviewer experience on GitHub](issues/35-reviewer-experience-on-github.md): one body template for every Stage, opening with owners and the Open questions (assumed, alternative, link to the line), then each Role's checks, a table of the Artifacts, and the instructions and Agent record collapsed; "Request changes" needs one line of text and reads that review's line comments, "Approve" accepts the assumptions; a Revision replies with "You asked / Done / Where" and rewrites the body; a red draft reaches nobody, so the App requests the owning team, which needs Members read on the agent App. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Model and effort per stage, and the usage budget](issues/36-model-and-effort-per-stage-and-the-usage-budget.md): `opus` with high effort for Planning and Architecture, `sonnet` with medium effort for the other four; a new optional `effort` field (low, medium, high) mapped to `--effort` and, on `gh-aw`, to `engine.env` or the model alias; limits stay at 30/100 and 60/200; the Agent record adds the subscription's five-hour and seven-day utilization, and the budget (about 24 executions) is measured on Planning and Architecture, not guessed; only the Gates pace the slice; usage credits stay off; values are tuned once by hand after the slice.
- [Consistency across artifacts](issues/37-consistency-across-artifacts.md): a Gap found downstream is reported first among the Open questions and starts, with no gesture, an Amendment by the upstream Stage's Agent, which passes the owners' Gate again; closing it keeps the assumption, merging it starts a Revision of the asking pull request; the specification is frozen for a Run and answers go into Clarifications of the nearest epic or story; a changed Contract reaches each Target as a Code Work item; three cuts (ADR-0016). (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [How the product itself is tested](issues/38-how-the-product-itself-is-tested.md): TypeScript on Node.js 24 with type stripping; every script is a pure core over a snapshot, tested with hand-written fixtures and one case per rule, and a thin executor tested only by the sandbox Run; golden files from the real `product.yaml` for generators; `actionlint` and a script of invariants for workflows; schema checks for Agent definitions and Skills; the planted cases are the only check of Agents, a changed Skill re-runs its Stage by hand; a required workflow `test`, with pull requests for `product/` and `.github/`; three cuts (ADR-0017).
- [Human documentation of the product](issues/39-human-documentation-of-the-product.md): `docs/how-it-works/` in the home repository, for the people who build and run the product, with one page for Role holders; outside `product/`, so no Agent sees it, plus an invariant that nothing in `product/` links it; hand-written pages with eight required Mermaid diagrams never repeat a value, which only `reference.md` holds, generated from `product/` and checked by `test`; a root `README.md` leads to all three documents; written with the build, corrected after the slice, same-pull-request rule in `CLAUDE.md`; four cuts.
- [Production adoption guide](issues/40-production-adoption-guide.md): `docs/adoption/` in the home repository, written only in release 1 and only after the vertical slice; three parts (installers, Role holders, input authors); numbered procedures with "done when" checks, every step marked Verified, Unverified or Corporate only, and an acceptance checklist that absorbs ADR-0013 step 4; corporate target state only, sandbox differences in one table; `roles.md` owns each Role's duties at its Gate; inputs as rules plus examples from the Reference repository; values only in `reference.md`, hidden from Agents; four cuts. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)
- [Enterprise roadmap from the cuts](issues/41-enterprise-roadmap-from-the-cuts.md): `docs/roadmap.md`, written after the vertical slice, owns each Cut's level and wave while the register stays the index; three levels (Blocker, Accepted risk signed by a named Role with a mitigation, Improvement) with sandbox as a separate mark and conditional promotion; Wave 0 is eleven Early checks plus 12 Blockers (4 sandbox ones only verified), then Operable, Wider reach, Many runs (integration between Runs, EKS hook) and Learning; six Out of scope items Not planned; two cuts. (Amended by the consistency review of 2026-12-06: see the ticket's comments.)

## Not yet specified

Nothing. On 2026-12-06 the last four patches became tickets, and the developer added three
tickets for the documents of the destination. Every ticket is resolved: the map is ready for
`/to-spec`.

A consistency review on 2026-12-06 checked the record across tickets, ADRs, the register of
cuts and the glossary. Where a later decision changed an earlier answer, the earlier ticket
carries a dated comment "from the consistency review", which wins over its answer.

## Out of scope

- **Evaluation stage** (LLM-as-judge with root-cause attribution and an improvement loop): cut
  for speed. Only measuring the five success criteria stays in. It is also a Cut, in the
  [register of cuts](cuts.md).
- **Deploying to EKS**: agents generate deployment descriptors with the code, but no cluster is
  touched.
- **Moving to the corporate environment**: a later effort. This map only records portability
  notes, and release 1 writes the guide for the move ("Production adoption guide").
- **Running the Copilot runtime in the sandbox**: validated only in the corporate environment.
  [Copilot adapter in release 1](issues/22-copilot-adapter-in-release-1.md) kept it out and
  proves the `gh-aw` adapter on `engine: claude` instead.
- **Amazon Bedrock**: dropped by ADR-0004.
- **The whole fixed asset management domain**: release 1 proves one vertical slice; covering
  the domain is use of the product.
- **Reverse engineering COBOL**: the pilot starts from functional specifications.
- **Functional specifications larger than a context window**: the synthetic one fits in a
  window. Only reading by section is exercised. It is also a Cut, in the
  [register of cuts](cuts.md).
- **Running catalog microservices**: the catalog is documentation only; tests use mocks.
- **Integration between runs**: another bounded context building against an approved contract,
  and a finished microservice entering the catalog with its capabilities and integration
  specification. Release 1 has one run.
- **Extending a catalog microservice owned elsewhere**: an architecture decision may choose it,
  but its code is outside the repository.
