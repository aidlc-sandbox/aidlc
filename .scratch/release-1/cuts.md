# Release 1: register of cuts

Everything cut from release 1 for speed, in one place. Each line says what was cut, where the
decision is and what would have to be added to take it up again. The ticket holds the detail;
this file only gists it.

A session that cuts something adds a line here in the same change as its answer.

Work ruled beyond the destination is in the map's [Out of scope](map.md#out-of-scope). The
cuts made in the sandbox only (a declared deviation of the synthetic Devkit, or a limit of
the sandbox's free accounts) are marked **sandbox**: they return in the corporate
environment, with its Devkit or its paid seats.

The level of relevance of each cut and the order in which cuts are taken up are in the
[Roadmap](../../docs/roadmap.md), never here; its classification was decided in
[Enterprise roadmap from the cuts](issues/41-enterprise-roadmap-from-the-cuts.md).

## Scope of the vertical slice

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Only one epic goes beyond Planning | [Synthetic pilot inputs and the vertical slice](issues/04-synthetic-pilot-inputs-and-the-vertical-slice.md) | Dispatch `scope` with `epics: all` or more identifiers, and approve its pull request. No change to the product. |
| An epic without a user interface, which skips Design, is not carried to code | [Synthetic pilot inputs and the vertical slice](issues/04-synthetic-pilot-inputs-and-the-vertical-slice.md) | Add such an epic to the run scope. "Next work" already skips Design for it. |
| A specification larger than a context window | [Synthetic pilot inputs and the vertical slice](issues/04-synthetic-pilot-inputs-and-the-vertical-slice.md) | Make Planning and Architecture read by section through the specification index, as later stages already do. |
| A real Maven archetype and a real scaffolder | [Synthetic pilot inputs and the vertical slice](issues/04-synthetic-pilot-inputs-and-the-vertical-slice.md) | Replace the template and rename script of the devkit. The manifest already names a scaffolder per target. |
| Extending an existing target repository | [Artifact layout, ownership and traceability](issues/09-artifact-layout-ownership-and-traceability.md) | A manifest entry that points at an existing repository, and provisioning that installs the stub and overlay without creating. |
| The evaluation stage (judge, root-cause attribution, improvement loop) | [Release 1 map](map.md#out-of-scope) | Taken up on 2026-12-08 as the Retrospective: [its spec](../evaluation-stage/spec.md) and ADR-0018. |

## Agents and runtime

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Subagents: one job runs one agent | [Agent runtime portability](issues/07-agent-runtime-portability.md) | Allow the portable `Task` tool in the agent definition, lift it from the product-wide denial (ADR-0012) and add its row to the mapping table. |
| The `copilot -p` fallback proven with a Copilot Free token | [Copilot adapter in release 1](issues/22-copilot-adapter-in-release-1.md) | A task that gets a Copilot Free token, and a job that runs `copilot -p --no-ask-user` from the same agent definition. |
| The vertical slice run on the `gh-aw` adapter | [Copilot adapter in release 1](issues/22-copilot-adapter-in-release-1.md) | Set `runtime: gh-aw` in the sandbox environment file, with an API key and credit for about 0.25 USD per agent run. |
| A complete Agent record on the `gh-aw` adapter (duration, turns, tokens, denials) | [Copilot adapter in release 1](issues/22-copilot-adapter-in-release-1.md) | Taken up on 2026-12-13: a job after `safe_outputs` that reads the run's artifacts and edits the pull request as the App ([its ticket](../wave-0-sandbox/issues/02-the-agent-record-on-gh-aw.md)). |
| A product tag pinned per run | [Product configuration](issues/12-product-configuration.md) | Stubs call the reusable workflow at a tag instead of `@main`; a script updates the stubs of a run's repositories. |
| A changed approval matrix reaching repositories that already exist | [Product configuration](issues/12-product-configuration.md) | A provisioning job that regenerates CODEOWNERS and rulesets in every repository of a run. |
| The optional Actions actor policy of the sandbox (step A5) | [Provision the GitHub sandbox](issues/05-provision-the-github-sandbox.md) | Set the policy in the organization's Actions settings. |
| A network allow-list for the agent's Bash | [Guardrails and audit](issues/16-guardrails-and-audit.md) | Taken up on 2026-12-14 on `gh-aw`, its firewall, in its verification: the firewall admits each Code Agent's registries and refuses the rest ([Probe `awf` without an engine](../sandbox-before-production/issues/14-probe-awf-without-an-engine.md)), and the generated `code-service` builds a service through it ([its ticket](../wave-0-sandbox/issues/08-a-services-build-on-gh-aw.md)). Its limits: the runner's listeners on an address other than loopback answer the agent, and the firewall's API proxy opens `api.github.com`. The Claude Code adapter, the sandbox's test bench, stays unfiltered (ADR-0013). |
| A drift check of the public-repository settings | [Guardrails and audit](issues/16-guardrails-and-audit.md) | A manually dispatched workflow comparing every repository of the organization with the baseline in `product.yaml`. |
| The reads that private repositories need: every job that reads another repository with the workflow's own token, the home repository's `test` included | [Adoption guide](issues/76-adoption-guide.md) | Taken up on 2026-12-14: every such read takes a read-only token of the agent App narrowed to what it reads, a job that builds a Target holds no secret, and a static check refuses a regression ([the decision](../sandbox-before-production/issues/07-reads-of-private-repositories.md), [its ticket](../wave-0-sandbox/issues/12-reads-of-private-repositories.md)). The reads of a private Delivery repository, of private Targets and of a private home repository wait for the first corporate Run; the `gh-aw` adapter's are the next line. |
| The `gh-aw` adapter's reads of private repositories: its generated workflows check out the working, the Delivery and the Reference repositories with the workflow's own token | [Reads of private repositories](../wave-0-sandbox/issues/12-reads-of-private-repositories.md) | Make room in the `aidlc` stub's workflow tree first: a token in each lock file pushed it past the size GitHub starts (seen on 2026-12-14). Then either a pre-step that mints the token and gh-aw's `checkout.github-token`, or `read` handing the Delivery and the Reference repositories over as an artifact, which also shrinks the lock files. |
| A home repository's `agent` environment that admits only `main`: it admits the pull requests' merge refs, for `test`'s read of the Reference repository | [Reads of private repositories](../wave-0-sandbox/issues/12-reads-of-private-repositories.md) | A read-only App installed on the Reference repository alone, in an environment of its own for `test`. |
| An `agent` environment that admits only the refs the Product's events need: it admits the pull requests' merge refs | [Stopped Work items and the "Work item stopped" comment](issues/64-stopped-work-items-and-the-work-item-stopped-comment.md) | Narrow the baseline's branch policy in `product.yaml`, or require the operator's approval on the environment, and prove that a "Request changes" still starts a Revision. |
| Copilot billed to the organization with no personal token (`copilot-requests: write`) | [Adoption guide](issues/76-adoption-guide.md) | Check that the pinned `gh-aw` supports the permission, and let the generator write it instead of reading `COPILOT_GITHUB_TOKEN`. |

## Specification and reference material

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| An agent that normalises a specification to the format contract | [Spec ingestion and catalog consultation](issues/10-spec-ingestion-and-catalog-consultation.md) | A step before the start-run dispatch. The format check already says what does not conform. |
| A reading list computed by the workflow (the one hop is a skill instruction) | [Spec ingestion and catalog consultation](issues/10-spec-ingestion-and-catalog-consultation.md) | A script over the specification index that writes the list into the agent's inputs. Kept a Cut on 2026-12-14: planted case 4 passed in the grown Run of the sandbox, the Code Agent reading DEP-16.1 while applying DEP-6 by the skill instruction alone ([its ticket](../wave-0-sandbox/issues/14-run-dep-grows-to-dep-e02-and-dep-e05.md)). First remedy if a later Run fails it for a failure of reading, as its Agent record and transcript show. |
| A consultation record for the devkit, as for the catalog | [Spec ingestion and catalog consultation](issues/10-spec-ingestion-and-catalog-consultation.md) | A second consultation decision with an outcome per devkit entry, and its check. |

## Artifacts and review

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Per-role sections in architecture decisions | [Artifact layout, ownership and traceability](issues/09-artifact-layout-ownership-and-traceability.md) | Add the sections to the template of the skill. |
| Dark and high-contrast themes, a second width, Figma | [Design proposal form](issues/19-design-proposal-form.md) | More themes and widths in the static kit and in the render step. Figma needs its own decision. |
| A preview deployment of the mocks | [Design proposal form](issues/19-design-proposal-form.md) | A workflow step that publishes the mocks per pull request (GitHub Pages). |
| A check that a pull request body follows the template (the skill's self-check is the only guard) | [Reviewer experience on GitHub](issues/35-reviewer-experience-on-github.md) | A script in the adapter after the Agent that checks the sections and the Open questions against the marked assumptions, and fails the job. |
| A shared review guide linked from every body | [Reviewer experience on GitHub](issues/35-reviewer-experience-on-github.md) | A page in the home repository and a link in the head line; the collapsed instructions stay as they are. |

## Code and checks

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Static analysis gate (`DEL-008`, `COD-013`), **sandbox** | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | Enable the check in the Devkit template with the company's analysis service. |
| Dependency and image vulnerability scanning (`SEC-012`), **sandbox** | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | Enable the check in the Devkit template. |
| Building the container image (`DEL-009`), **sandbox** | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | Enable the build in the Devkit template. |
| Coverage of new and changed code only (`DEL-007`), **sandbox**: 80 % of the whole module instead | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | A coverage tool that reads the diff, in the Devkit template. |
| End-to-end tests between the frontend and the microservice | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | A work item after both code pull requests of a story are merged; needs both targets running together. |
| AsyncAPI conformance checked by a script | [Code stage quality bar](issues/14-code-stage-quality-bar.md) | A check in the product's CI overlay, next to the OpenAPI match. |

## Orchestration

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| An event when provisioning finishes | [Stage orchestration](issues/11-stage-orchestration.md) | A dispatch at the end of provisioning and a guard exception for the provisioning App. "Next work" does not change. |
| Automatic correction of a red draft | [Stage orchestration](issues/11-stage-orchestration.md) | A `workflow_run` trigger on the target's CI that calls `revise` with `checks.md`. It needs the round limit first. |
| A global limit on agents at once | [Stage orchestration](issues/11-stage-orchestration.md) | A lock outside GitHub. There is no native form across repositories. |
| Auto-merge | [Stage orchestration](issues/11-stage-orchestration.md) | A guard that accepts a merge made by the App and checks the approval instead of the actor. |
| Migration of stubs | [Stage orchestration](issues/11-stage-orchestration.md) | A script that pushes them to `main` and updates the branches of open pull requests. |
| Epics ordered by declared dependencies in Code | [Stage orchestration](issues/11-stage-orchestration.md) | A change inside "next work". |
| A notice for a failed proposal beyond GitHub's own notification | [When an agent cannot converge](issues/26-when-an-agent-cannot-converge.md) | The `notify` job opens an issue in the repository when the job has no pull request. |

## Consistency across artifacts

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| A specification that changes during a Run | [Consistency across artifacts](issues/37-consistency-across-artifacts.md) | An Amendment of the Plan whose Gap is the specification's diff, with the regenerated index; the Amendments downstream follow from the list of citing Artifacts. |
| A Target added after its stories exist | [Consistency across artifacts](issues/37-consistency-across-artifacts.md) | The event after provisioning (see "Orchestration"), and an Amendment of each story that gains Tasks on the new Target. |
| Approved Artifacts redone automatically after an Amendment | [Consistency across artifacts](issues/37-consistency-across-artifacts.md) | "Next work" starts an Amendment of every approved Artifact in the list of citing Artifacts, instead of leaving it to a person. |

## Jira mirror

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| The artifact's body copied into the issue | [Jira mirror](issues/15-jira-mirror.md) | A Markdown to ADF conversion in the reconciliation. |
| Links for the Plan and the contracts | [Jira mirror](issues/15-jira-mirror.md) | More remote links in the reconciliation. |
| Moving issues to In Progress | [Jira mirror](issues/15-jira-mirror.md) | A dispatch to the mirror when a pull request opens. |
| A notification when the mirror fails | [Jira mirror](issues/15-jira-mirror.md) | A step on failure that tells a named person or channel. |
| GitHub for Atlassian (live development status on issues) | [Jira mirror](issues/15-jira-mirror.md) | Install the app and put the Jira key in code pull request titles. |

## Approvals from Jira

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Only the Functional Expert decides from Jira, and only at Planning | [Gate with Jira approvals](issues/30-gate-with-jira-approvals.md) | A form of the review issue for that kind of Artifact, and a Proxy reviewer in that Role's team, with its own review token, which `record` picks by Role ([Adoption guide](issues/76-adoption-guide.md)). The Gate itself does not change. |
| A merge started from Jira | [Gate with Jira approvals](issues/30-gate-with-jira-approvals.md) | The Proxy reviewer merges when its approval makes the pull request mergeable, and the actor guard admits its push. See also "Auto-merge". |
| Line comments from Jira | [Gate with Jira approvals](issues/30-gate-with-jira-approvals.md) | A review issue that addresses single epics or lines, and a review with line comments submitted by the Proxy reviewer. |
| A second Role deciding from Jira in the sandbox (**sandbox**) | [Gate with Jira approvals](issues/30-gate-with-jira-approvals.md) | One machine account per Role. The Terms allow one free account per person, so it returns with the corporate seats. |
| A comparison between versions of a Review issue | [Review issue in Jira](issues/32-review-issue-in-jira.md) | Keep the earlier PDFs, or attach a PDF of the diff, on each Revision. |
| Remarks per epic from Jira | [Review issue in Jira](issues/32-review-issue-in-jira.md) | A sub-task or a form field per Artifact, and a Proxy reviewer that collects them. |
| A change of mind after Approve in Jira | [Review issue in Jira](issues/32-review-issue-in-jira.md) | A transition from Approved to Changes requested for the holder's group. |
| A status for a stopped Work item in Jira | [Review issue in Jira](issues/32-review-issue-in-jira.md) | A status "Stopped" and the product's transitions into and out of it. |
| Links from the mirror's Epic issues to the Review issue | [Review issue in Jira](issues/32-review-issue-in-jira.md) | One more remote or issue link in the mirror's reconciliation. |
| A dedicated repository for the workflow that receives the call from Jira | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | The Relay design of [A dedicated repository for the call from Jira](../sandbox-before-production/issues/06-a-dedicated-repository-for-the-call-from-jira.md): a Relay repository holding one Stub, which the rule wakes with the issue key and which wakes `review` in the home repository by a repository dispatch of the agent App; the rule's token scoped to the Relay repository. Built only if Early check 12 finds that others than the Product's operators can edit the rule. Until then the token can also cancel and delete runs and disable workflows in the home repository. |
| Reading the Jira group as a second check of who holds a Role | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | A Jira token with `read:group:jira` and `read:user:jira`, and one more check in `record`. The list in the environment file stays. |
| The Automation rule imported from a file | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | Keep the rule's exported JSON in the product and import it with Administer Jira; the token is still typed in by hand. |
| Images and attachments of a holder's comments | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | Upload them where the pull request can show them and link them from the review's body. |
| Comments in Jira that belong to no Jira decision, and other people's comments | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | A second rule on "commented" (2 more steps each) and a pull request comment by the Proxy reviewer. |
| A notification built by the product when the path from Jira fails, and a count of Automation steps | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | A step on failure that tells a named person or channel, and a read of the usage in the `review` job. |
| Closing the window between the last check and the Proxy reviewer's review | [Jira approval path and trust](issues/33-jira-approval-path-and-trust.md) | Taken up on 2026-12-14: GitHub refuses an approval for a superseded commit under the ruleset's stale dismissal, which the Preflight verifies, and `record` reports such a refusal as superseded ([the decision](../sandbox-before-production/issues/05-closing-the-review-window.md)). The Product dismisses no review of its own. |

## Success criteria

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Target values for the five criteria (only the build's 80 % coverage is a threshold) | [Measuring the success criteria](issues/17-measuring-the-success-criteria.md) | A `targets` block in `product.yaml` that the `report` script compares against. |

## Testing the product

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| A security analyzer of workflows (`zizmor`) | [How the product itself is tested](issues/38-how-the-product-itself-is-tested.md) | Taken up on 2026-12-13: a step of the workflow `test` ([its ticket](../wave-0-sandbox/issues/01-a-security-analyzer-of-workflows.md)). |
| A `replay` runtime that runs the workflows end to end at no usage cost | [How the product itself is tested](issues/38-how-the-product-itself-is-tested.md) | A `runtime: replay` in the environment file, whose adapter copies a prepared output from fixtures instead of calling `claude -p`. First remedy if the usage budget runs out during development. |
| A regression suite of Agents on fixed inputs | [How the product itself is tested](issues/38-how-the-product-itself-is-tested.md) | A dispatched workflow that runs each Stage's Agent on a frozen input and checks its planted cases and output structure; it needs the usage budget measured first. It also covers the Retrospective Agent, on a frozen evidence pack with known causes ([Retrospective spec](../evaluation-stage/spec.md#out-of-scope)). |

## Retrospective

Cuts of the [Retrospective](../evaluation-stage/spec.md), an effort after release 1. They are kept
here so that the Roadmap orders one register.

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| A dispatch that applies one Improvement and opens its pull request | [Retrospective spec](../evaluation-stage/spec.md#out-of-scope) | A dispatch naming the Retrospective and the Improvement, whose job applies the diff and opens the pull request in the Home or Reference repository; it needs write access to the Home repository for the App. |
| Reading the Retrospectives of other Runs | [Retrospective spec](../evaluation-stage/spec.md#out-of-scope) | A topic set by start-run on every Delivery repository, and a pure core that reads the front matter of their Retrospectives for recurring Findings and counts per cause. |
| A second Retrospective of a Run, after its Run scope grew or after one made by dispatch on an unfinished Run | [Retrospective spec](../evaluation-stage/spec.md#out-of-scope) | A numbered branch `aidlc/retrospective/<code>-<n>` and one file per Retrospective, each explaining only the events newer than the last one. |
| A Retrospective of a Run too large for one execution | [Retrospective spec](../evaluation-stage/spec.md#out-of-scope) | One execution per Stage over that Stage's part of the evidence pack, then one that joins the chains of causes across Stages (ADR-0018, Considered options). |

## Documentation

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| A documentation site: only GitHub renders the Product documentation | [Human documentation of the product](issues/39-human-documentation-of-the-product.md) | A static site generator over `docs/how-it-works/`, published from the home repository. |
| A check that a pull request changing `product/` or `.github/` updates its page | [Human documentation of the product](issues/39-human-documentation-of-the-product.md) | A table from paths to pages and a check in the workflow `test` that fails when a mapped path changes without its page. |
| Screenshots of the GitHub and Jira screens | [Human documentation of the product](issues/39-human-documentation-of-the-product.md) | Capture them during the vertical slice and link them from `gate.md` and `jira.md`. |
| Generated diagrams: the Stage flowchart can drift from `product.yaml` | [Human documentation of the product](issues/39-human-documentation-of-the-product.md) | Generate it into `reference.md` from the Stages and the Approval matrix. |
| Templates for the inputs: only rules and the synthetic inputs as examples | [Production adoption guide](issues/40-production-adoption-guide.md) | One empty skeleton per kind of input in `docs/adoption/templates/`, checked by the same commands as the inputs. |
| A script that checks the corporate setup: "done when" checks are by hand | [Production adoption guide](issues/40-production-adoption-guide.md) | A dispatched workflow comparing teams, environments, Apps and the Jira workflow with the baseline in `product.yaml`, extending the drift check of public-repository settings. |
| Screenshots of the GitHub and Jira administration screens | [Production adoption guide](issues/40-production-adoption-guide.md) | Capture them during the first corporate setup and link them from `github.md` and `jira.md`. |
| A translated or non-technical version of the Adoption guide beyond the per-Role page | [Production adoption guide](issues/40-production-adoption-guide.md) | Translate `roles.md` first, then the rest as readers need it. |

## Roadmap

| Cut | Decided in | To take it up again |
| --- | --- | --- |
| Cost estimates per item of the Roadmap | [Enterprise roadmap from the cuts](issues/41-enterprise-roadmap-from-the-cuts.md) | Size each item in days after the first corporate Run. |
| Dependencies item by item beyond those between waves | [Enterprise roadmap from the cuts](issues/41-enterprise-roadmap-from-the-cuts.md) | A "depends on" column in the wave tables. |
