# Roadmap

What release 1 of Northwind AI-SDLC left out, ordered toward the product Northwind Lending
needs in production. Every [Cut](../GLOSSARY.md#workflow) of the
[register of cuts][register] gets one level of relevance and one place: a wave, the Unscheduled
list, or [Taken up](#taken-up) once it is built. The register stays the index: it says what was
cut, where it was decided and how to take it up again. This page owns only the level and the
order, names each Cut with a link to its section of the register, and never repeats the remedy.

No Agent reads this page. The classification was decided in
[Enterprise roadmap from the cuts][t41] and written after the [Vertical slice][slice] and the
[Adoption guide](adoption/README.md), which added the Cuts they found.

## How to read it

Wave 0 is the gate to production: the first corporate Run starts once it is done. The waves
after it bring a gain each and can start once the waves they depend on are done. Within a wave
the order is free: this page gives no cost estimate and no dependency item by item (both are
[Cuts of their own](#unscheduled)).

```mermaid
flowchart LR
  w0["Wave 0<br>Before production"] --> w1["Wave 1<br>Operable"]
  w1 --> w2["Wave 2<br>Wider reach"]
  w1 --> w3["Wave 3<br>Many runs"]
  w2 --> w3
  w0 -- "a measured corporate Run" --> w4["Wave 4<br>Learning"]
  un["Unscheduled"]
  np["Not planned"]
```

| Wave | Gain | Depends on |
| --- | --- | --- |
| [0 Before production](#wave-0-before-production) | The first corporate Run is safe and measurable | Nothing |
| [1 Operable](#wave-1-operable) | Whoever runs the Product sees every failure and governs versions and configuration across Runs, with no hidden manual work | Wave 0 |
| [2 Wider reach](#wave-2-wider-reach) | More Roles decide from Jira; more kinds of Run are covered (every epic, existing Targets, large or changing specifications) | Wave 1: auto-merge comes before a merge from Jira, and the event after provisioning before a Target added later |
| [3 Many runs](#wave-3-many-runs) | Several Bounded contexts build on each other through approved Contracts and the Catalog | Wave 1 (a pinned product tag, migration of stubs) and Wave 2 (existing target repositories) |
| [4 Learning](#wave-4-learning) | The Product measures and corrects itself | At least one measured corporate Run; the `replay` runtime and the regression suite also need the usage budget measured |

**Counts.** The register holds 83 rows: 8 Blockers, 19 Accepted risks, 50 Improvements (22 in
Wave 2, 2 in Wave 3, 4 in Wave 4, 22 Unscheduled) and 6 taken up. Each row appears once on this
page.

## Levels

Three levels, exclusive:

- **Blocker**: without it the first corporate Run carries a risk nobody can sign (security, a
  lost Gate decision, a mandatory Standard broken), or cannot run at all. Done before
  production, in [Wave 0](#wave-0-before-production).
- **Accepted risk**: a known exposure or manual work, acceptable once the Role named here signs
  it with the written mitigation. Signed before production
  ([acceptance checklist](adoption/README.md#acceptance-checklist), item 8), taken up in
  [Wave 1](#wave-1-operable) when volume grows.
- **Improvement**: adds reach, comfort or scale, and reduces no risk. No deadline. This level of
  a Cut is not the [Improvement](../GLOSSARY.md#workflow) a Retrospective proposes.

**The sandbox mark** is a separate property. A Cut marked **sandbox** in the register is a
declared deviation of the synthetic Devkit or a limit of the sandbox's free accounts, and it
returns in the corporate environment by itself. It still gets a level: for a sandbox Blocker the
action before production is to verify that it came back.

**Promotion.** Some Improvements, and one Accepted risk, become Blockers only if a check fails.
The rule is written next to the Cut: "promoted to Wave 0 if" the check fails; the
[Early checks](adoption/early-checks.md) say who decides. The first corporate Run applies them.

## Wave 0, Before production

The first corporate Run is safe and measurable. Four blocks, in this order: the Early checks,
then the Blockers to build, the Adoption guide steps and the sandbox verifications. Most of it
stays with the corporate environment, and
[why](#what-stays-with-the-corporate-environment) is said once, at the end.

### Early checks

Unverified items whose failure would change the design, not just a setting. They come first,
before the corporate setup is invested in
([acceptance checklist](adoption/README.md#acceptance-checklist), item 1), and each is a
procedure of the Adoption guide's [Early checks](adoption/early-checks.md): what to do, "Done
when", and on a failure the fallback or promoted Cut and who decides. Every other Unverified or
Corporate only step stays in the Adoption guide. A question an API can answer is a check of the
[Preflight](how-it-works/preflight.md), not an Early check: 2 and 7 left the list for it, and
the numbers stay as they were.

| Early check | Why only the corporate environment settles it |
| --- | --- |
| [1. The gate loop on Copilot][ec1] | The sandbox pays for no engine ([Spend or not][spend]) |
| [3. A container engine for a service's build][ec3] | Where the runners run and what their network filters are the company's; the real path needs a paid engine |
| [4. Machine accounts and fine-grained tokens][ec4] | The company's identity policy |
| [5. A paid seat per Proxy reviewer][ec5] | The company's licences |
| [6. Jira's call to GitHub and its quota][ec6] | The company's Jira policy and plan |
| [8. The company's rules for repositories][ec8] | The company's own rules |
| [9. The first real specification][ec9] | The sandbox's specification is synthetic |
| [10. GitHub's refusal of a stale approval][ec10] | Proven in the sandbox ([taken up](#taken-up)), but a corporate ruleset or permission may differ |
| [11. Legal review of the Skills' provenance][ec11] | The company's legal counsel |
| [12. Who can edit the Automation rule][ec12] | Who administers the company's Jira; in the sandbox only the developer can edit the rule |

### Blockers to build

| Cut | Why a Blocker |
| --- | --- |
| [A real Maven archetype and a real scaffolder][scope] | Corporate Targets must start from the company's templates |
| [The `gh-aw` adapter's reads of private repositories: its generated workflows check out the working, the Delivery and the Reference repositories with the workflow's own token][agents] | A Run on `gh-aw` in private repositories fails at its Agent's first checkout ([GitHub](adoption/github.md), step 9; [acceptance checklist](adoption/README.md#acceptance-checklist), item 7) |

### Adoption guide steps

| Cut | Where | Why a Blocker |
| --- | --- | --- |
| [The optional Actions actor policy of the sandbox (step A5)][agents] | [GitHub](adoption/github.md), step 2 | Corporate Actions policy |
| [The vertical slice run on the `gh-aw` adapter][agents] | [Acceptance checklist](adoption/README.md#acceptance-checklist), item 3 | It is ADR-0013's acceptance pass |

### Sandbox verifications

Each is a mandatory Standard. Verify that a Target created from the company's scaffolders runs it
and fails when it fails ([acceptance checklist](adoption/README.md#acceptance-checklist), item 6).

| Cut |
| --- |
| [Static analysis gate (`DEL-008`, `COD-013`), **sandbox**][code] |
| [Dependency and image vulnerability scanning (`SEC-012`), **sandbox**][code] |
| [Building the container image (`DEL-009`), **sandbox**][code] |
| [Coverage of new and changed code only (`DEL-007`), **sandbox**: 80 % of the whole module instead][code] |

### What stays with the corporate environment

All of Wave 0 but the `gh-aw` adapter's reads of private repositories, which the sandbox can
build. Each item, and why:

- **The Early checks,** each for the reason its row gives.
- **A real Maven archetype and a real scaffolder:** only the company has its templates; the
  sandbox's Devkit is synthetic.
- **The Actions actor policy:** it is the corporate organization's Actions policy, which the
  sandbox's organization does not have to follow.
- **The four sandbox verifications:** they come back with the company's Devkit and scaffolders.
- **The Vertical slice on `gh-aw`, which is the acceptance pass:** `gh-aw` runs only on a billed
  engine, and the sandbox pays for none ([Spend or not][spend]).
- **What the acceptance pass inherits,** for the same reason:
  - the Agent record measured on a real `gh-aw` execution ([ticket 02][w02]);
  - a service's self-check building its overlays with the view's `kustomize` inside the firewall
    ([ticket 07][w07]);
  - a service's Code execution on `gh-aw` with an engine, and on a self-hosted runner if the
    company has one ([ticket 08][w08]);
  - the Preflight's model request through the Copilot CLI ([ticket 10][w10]);
  - the reads of a private Delivery repository, of private Targets and of a private home
    repository ([ticket 12][w12]), for another reason: the sandbox's Run repositories are
    public, because GitHub Free enforces CODEOWNERS and rulesets only there.

## Wave 1, Operable

Whoever runs the Product sees every failure and governs versions and configuration across Runs,
with no hidden manual work. Depends on Wave 0.

### Accepted risks

Each is signed before production by the Role named, with its mitigation; this page names no
person.

| Cut | Mitigation until it is built | Signed by | Promoted to Wave 0 if |
| --- | --- | --- | --- |
| [A product tag pinned per run][agents] | One Run at a time; no change to `product/` during a Run | DevOps | |
| [A changed approval matrix reaching repositories that already exist][agents] | Regenerate CODEOWNERS and rulesets by hand | DevOps | |
| [An `agent` environment that admits only the refs the Product's events need: it admits the pull requests' merge refs][agents] | Only someone with push access to a Run repository can open a pull request whose workflow runs with the agent App's key, and push access already allows more ([GitHub](adoption/github.md), step 7) | Security | |
| [A home repository's `agent` environment that admits only `main`: it admits the pull requests' merge refs, for `test`'s read of the Reference repository][agents] | Only someone with write access to the home repository, the operator and the Proxy reviewers, can open a pull request whose workflow reads the agent App's key; the Run repositories' rulesets still require their owners' reviews ([GitHub](adoption/github.md), step 6) | Security | |
| [A drift check of the public-repository settings][agents] | "Done when" checks by hand; corporate repositories are private | DevOps | |
| [A check that a pull request body follows the template (the skill's self-check is the only guard)][review] | Reviewers read the Open questions against the Artifact | Tech Lead | |
| [AsyncAPI conformance checked by a script][code] | Checked by the reviewer at the Code Gate | Architect | |
| [An event when provisioning finishes][orch] | A manual dispatch | DevOps | |
| [A global limit on agents at once][orch] | The Run scope bounds the work; the organization's Copilot budget | DevOps | |
| [Migration of stubs][orch] | By hand | DevOps | |
| [A notice for a failed proposal beyond GitHub's own notification][orch] | GitHub's failed-run notification; a re-run | Tech Lead | |
| [A notification when the mirror fails][mirror] | Actions' failure email; the mirror is never a source of approval | DevOps | |
| [A dedicated repository for the workflow that receives the call from Jira][jira] | Only the Product's operators can edit the rule; the rule's audit log | Security | [Early check 12][ec12] finds other editors |
| [A status for a stopped Work item in Jira][jira] | The App's "Work item stopped" comment on the pull request | Tech Lead | |
| [Reading the Jira group as a second check of who holds a Role][jira] | The list of account ids in the environment file, reviewed when the group changes | Security | |
| [The Automation rule imported from a file][jira] | Built by hand from the Adoption guide's [Jira](adoption/jira.md) page | DevOps | |
| [Comments in Jira that belong to no Jira decision, and other people's comments][jira] | [Roles](adoption/roles.md) tells holders to put everything in the decision's comment | Product Manager | |
| [A notification built by the product when the path from Jira fails, and a count of Automation steps][jira] | The missing confirmation comment, the rule's audit log, a manual dispatch | DevOps | |
| [A script that checks the corporate setup: "done when" checks are by hand][docs] | "Done when" checks by hand | DevOps | |

## Wave 2, Wider reach

More Roles decide from Jira, and more kinds of Run are covered. Depends on Wave 1. All
Improvements.

| Cut | Promoted to Wave 0 if |
| --- | --- |
| **Run scope and Targets** | |
| [Only one epic goes beyond Planning][scope] | |
| [An epic without a user interface, which skips Design, is not carried to code][scope] | |
| [A specification larger than a context window][scope] | Early check 9 finds that it does not fit |
| [Extending an existing target repository][scope] | [Early check 8][ec8] finds that only the company's own process may create repositories |
| [A Target added after its stories exist][consistency] | |
| [A Retrospective of a Run too large for one execution][retro] | |
| **Specification and inputs** | |
| [An agent that normalises a specification to the format contract][spec] | Early check 9 finds that it does not conform |
| [A specification that changes during a Run][consistency] | |
| [Templates for the inputs: only rules and the synthetic inputs as examples][docs] | |
| **Code and orchestration** | |
| [End-to-end tests between the frontend and the microservice][code] | |
| [Automatic correction of a red draft][orch] | |
| [Auto-merge][orch] | |
| [Epics ordered by declared dependencies in Code][orch] | |
| [Approved Artifacts redone automatically after an Amendment][consistency] | |
| **Jira** | |
| [Only the Functional Expert decides from Jira, and only at Planning][jira] | |
| [A merge started from Jira][jira] | |
| [Line comments from Jira][jira] | |
| [A comparison between versions of a Review issue][jira] | |
| [Remarks per epic from Jira][jira] | |
| [A change of mind after Approve in Jira][jira] | |
| [A second Role deciding from Jira in the sandbox (**sandbox**)][jira] | |
| **Design** | |
| [Dark and high-contrast themes, a second width, Figma][review] | |

## Wave 3, Many runs

Several Bounded contexts build on each other through approved Contracts and the Catalog. Depends
on Wave 1 and Wave 2. Besides two Improvements of the Retrospective, it holds three extensions
of the Product that the [Release 1 map][outofscope] ruled out of scope and that are not Cuts:

- **Integration between Runs:** another Bounded context building against an approved Contract,
  and a finished microservice entering the Catalog with its capabilities and integration
  specification, with the running Catalog microservices that only matter then.
- **Extending a Catalog microservice owned elsewhere.**
- **Deployment to EKS,** as a hook into the company's continuous delivery rather than a Stage of
  the Product.

| Cut |
| --- |
| [Reading the Retrospectives of other Runs][retro] |
| [A second Retrospective of a Run, after its Run scope grew or after one made by dispatch on an unfinished Run][retro] |

## Wave 4, Learning

The Product measures and corrects itself. Depends on at least one measured corporate Run. All
Improvements.

| Cut |
| --- |
| [Target values for the five criteria (only the build's 80 % coverage is a threshold)][criteria] |
| [A `replay` runtime that runs the workflows end to end at no usage cost][testing], after the usage budget is measured |
| [A regression suite of Agents on fixed inputs][testing], after the usage budget is measured |
| [A dispatch that applies one Improvement and opens its pull request][retro] |

## Unscheduled

Improvements with no wave: none is needed for the gains above.

| Cut | Promoted to Wave 0 if |
| --- | --- |
| [Subagents: one job runs one agent][agents] | |
| [The `copilot -p` fallback proven with a Copilot Free token][agents] | Early check 1 fails |
| [Copilot billed to the organization with no personal token (`copilot-requests: write`)][agents] | Early check 4 finds that the company forbids personal tokens |
| [A reading list computed by the workflow (the one hop is a skill instruction)][spec] | Planted case 4 fails for a failure of reading in a later Run; it passed in the grown Run of the sandbox, with the skill instruction alone |
| [A consultation record for the devkit, as for the catalog][spec] | |
| [Per-role sections in architecture decisions][review] | |
| [A preview deployment of the mocks][review] | |
| [A shared review guide linked from every body][review] | |
| [The artifact's body copied into the issue][mirror] | |
| [Links for the Plan and the contracts][mirror] | |
| [Moving issues to In Progress][mirror] | |
| [GitHub for Atlassian (live development status on issues)][mirror] | |
| [Links from the mirror's Epic issues to the Review issue][jira] | |
| [Images and attachments of a holder's comments][jira] | |
| [A documentation site: only GitHub renders the Product documentation][docs] | |
| [A check that a pull request changing `product/` or `.github/` updates its page][docs] | |
| [Screenshots of the GitHub and Jira screens][docs] | |
| [Generated diagrams: the Stage flowchart can drift from `product.yaml`][docs] | |
| [Screenshots of the GitHub and Jira administration screens][docs] | |
| [A translated or non-technical version of the Adoption guide beyond the per-Role page][docs] | |
| [Cost estimates per item of the Roadmap][roadmap] | |
| [Dependencies item by item beyond those between waves][roadmap] | |

## Not planned

Out of scope work of the [Release 1 map][outofscope] that does not enter the Roadmap:

- **Amazon Bedrock:** dropped by ADR-0004.
- **Moving to the corporate environment:** the [Adoption guide](adoption/README.md) covers it.
- **The Copilot runtime in the sandbox:** an acceptance item, Early check 1.
- **The whole fixed asset management domain:** use of the Product, not an improvement of it.
- **Reverse engineering COBOL:** another input, so another product.
- **Functional specifications larger than a context window:** already a Cut, in Wave 2.

## Taken up

| Cut | Built as |
| --- | --- |
| [The evaluation stage (judge, root-cause attribution, improvement loop)][scope] | The [Retrospective](how-it-works/retrospective.md) ([ADR-0018](adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)), proven on the Vertical slice ([its Retrospective][retroslice]). Its own Cuts are in Waves 2 to 4. |
| [A security analyzer of workflows (`zizmor`)][testing] | A step of the workflow `test`, with its accepted findings and their reasons in `.github/zizmor.yml` ([Testing](how-it-works/testing.md#the-workflow-test)). |
| [A network allow-list for the agent's Bash][agents], on `gh-aw` its firewall | Verified by [Probe `awf` without an engine][t14]: the firewall admits the registries of each Code Agent and refuses the rest, and the generated `code-service` builds a service through it ([Agents and Runtimes](how-it-works/agents-and-runtimes.md#a-services-build-on-gh-aw)). Two limits beside it: every runner listener on an address other than loopback answers the Agent through the firewall network's gateway, with no proxy and no log, checked by hand on the corporate runner in Early check 3; the firewall's API proxy opens `api.github.com`, a host on neither allow-list. |
| [A complete Agent record on the `gh-aw` adapter (duration, turns, tokens, denials)][agents] | A job of each generated workflow, after its safe outputs, that measures the record from `gh-aw`'s artifacts ([Agents and Runtimes](how-it-works/agents-and-runtimes.md#the-agent-record-on-gh-aw)). Built on the artifacts of two real runs; verified on a real execution in the acceptance pass. |
| [The reads that private repositories need][agents] | Every job that reads another repository takes a read-only token of the agent App narrowed to what it reads, a job that builds a Target holds no secret, and a check of `npm run check` refuses a regression ([GitHub](adoption/github.md), step 9; [ADR-0012](adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)). Proven for the Reference repository, made private for it; the reads of a private Delivery repository, of private Targets and of a private home repository go to the first corporate Run, and the `gh-aw` adapter's stay a Blocker. |
| [Closing the window between the last check and the Proxy reviewer's review][jira] | GitHub's own refusal of an approval for a superseded commit, under the ruleset's stale dismissal, which the Preflight verifies; `record` reports such a refused approval as superseded and the run ends green; no dismissal of the Product's own ([the decision][window], [Jira](how-it-works/jira.md#how-a-decision-is-recorded)). |

## Revisions

The page is revised in the same pull request as any change that adds a Cut to the register or
takes one up, and once after the first corporate Run, which settles the Early checks, applies the
promotion rules and gets the Accepted risks signed. There are no calendar revisions.

## Portability

The Roadmap is about the corporate environment and moves with the home repository unchanged. The
**sandbox** Cuts return there by themselves and are only verified; every other Cut keeps its
level until the first corporate Run revises it.

[register]: ../.scratch/release-1/cuts.md
[scope]: ../.scratch/release-1/cuts.md#scope-of-the-vertical-slice
[agents]: ../.scratch/release-1/cuts.md#agents-and-runtime
[spec]: ../.scratch/release-1/cuts.md#specification-and-reference-material
[review]: ../.scratch/release-1/cuts.md#artifacts-and-review
[code]: ../.scratch/release-1/cuts.md#code-and-checks
[orch]: ../.scratch/release-1/cuts.md#orchestration
[consistency]: ../.scratch/release-1/cuts.md#consistency-across-artifacts
[mirror]: ../.scratch/release-1/cuts.md#jira-mirror
[jira]: ../.scratch/release-1/cuts.md#approvals-from-jira
[criteria]: ../.scratch/release-1/cuts.md#success-criteria
[testing]: ../.scratch/release-1/cuts.md#testing-the-product
[retro]: ../.scratch/release-1/cuts.md#retrospective
[docs]: ../.scratch/release-1/cuts.md#documentation
[roadmap]: ../.scratch/release-1/cuts.md#roadmap
[outofscope]: ../.scratch/release-1/map.md#out-of-scope
[t41]: ../.scratch/release-1/issues/41-enterprise-roadmap-from-the-cuts.md
[t14]: ../.scratch/sandbox-before-production/issues/14-probe-awf-without-an-engine.md
[window]: ../.scratch/sandbox-before-production/issues/05-closing-the-review-window.md
[slice]: ../.scratch/release-1/issues/74-run-the-vertical-slice.md
[retroslice]: ../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
[ec1]: adoption/early-checks.md#1-the-gate-loop-on-copilot
[ec3]: adoption/early-checks.md#3-a-container-engine-for-a-services-build
[ec4]: adoption/early-checks.md#4-machine-accounts-and-fine-grained-tokens
[ec5]: adoption/early-checks.md#5-a-paid-seat-per-proxy-reviewer
[ec6]: adoption/early-checks.md#6-jiras-call-to-github-and-its-quota
[ec8]: adoption/early-checks.md#8-the-companys-rules-for-repositories
[ec9]: adoption/early-checks.md#9-the-first-real-specification
[ec10]: adoption/early-checks.md#10-githubs-refusal-of-a-stale-approval
[ec11]: adoption/early-checks.md#11-legal-review-of-the-skills-provenance
[ec12]: adoption/early-checks.md#12-who-can-edit-the-automation-rule
[spend]: ../.scratch/sandbox-before-production/issues/03-spend-or-not.md
[w02]: ../.scratch/wave-0-sandbox/issues/02-the-agent-record-on-gh-aw.md
[w07]: ../.scratch/wave-0-sandbox/issues/07-deployment-overlays-in-a-services-self-check.md
[w08]: ../.scratch/wave-0-sandbox/issues/08-a-services-build-on-gh-aw.md
[w10]: ../.scratch/wave-0-sandbox/issues/10-the-preflight-workflow-model-request-jira-and-proof.md
[w12]: ../.scratch/wave-0-sandbox/issues/12-reads-of-private-repositories.md
