# Enterprise roadmap from the cuts

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

How relevant is each cut of release 1 for an enterprise product, and in what order should
the cuts and the Out of scope work be taken up?

The developer wants a detailed document of the cuts, classified by relevance, with
suggestions for progressive improvements that turn the product into an enterprise one.
Decide:

- **Classification.** The levels of relevance and their criteria, for example: blocks
  production use, a risk accepted knowingly, an improvement. Every line of the
  [register of cuts](../cuts.md) gets a level, decided with the developer.
- **Before production.** Which cuts must be taken up before the first real Run in the
  corporate environment, and which **sandbox** cuts return by themselves.
- **Beyond the cuts.** Which items of the map's Out of scope (the evaluation stage,
  integration between Runs, a specification larger than a context window, deployment) enter
  the roadmap, and which "Unverified" items need a check first.
- **Progression.** Steps or waves of improvement, each with its gain and what it depends on.
- **Form and place.** One document, its relation to the register of cuts (which stays the
  index of cuts), and when it is revised (after the vertical slice, after the first corporate
  Run).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- The register of cuts already says, for every cut, where it was decided and what would have
  to be added to take it up again.

**2026-12-06, from [Production adoption guide](40-production-adoption-guide.md).** The
Adoption guide's acceptance checklist links this roadmap's "before production" list, so the
roadmap needs one. The guide collects every Unverified and Corporate only step; the roadmap
decides which of them need a check before the first corporate Run.

**2026-12-06, from the consistency review.**

- "A specification larger than a context window" is a Cut of Wave 2, as the wave lists have
  it. It leaves the "Not planned" line of the Out of scope work, where it was listed a second
  time. The map's Out of scope now marks it and the evaluation stage as Cuts.
- The totals count 72 Cuts and the register has 74 rows. The two more are this ticket's own
  (cost estimates per item, dependencies item by item). Both are Unscheduled Improvements.

## Answer

The Roadmap is one hand-written page, `docs/roadmap.md`, in the home repository. It gives every
Cut of the [register of cuts](../cuts.md) a level of relevance and orders the Cuts and four
Out of scope extensions in waves toward an enterprise product. Decided with the developer on
2026-12-06; nothing here was built. No new ADR: the page is revised on every change and nothing
in it is hard to reverse. The glossary gains **Cut** and **Roadmap**.

**Levels**

Three levels, exclusive:

- **Blocker**: without it the first corporate Run carries a risk nobody can sign (security, a
  lost Gate decision, a mandatory Standard broken). Done before production.
- **Accepted risk**: a known exposure or manual work, acceptable once someone signs it with a
  written mitigation. Taken up when volume grows.
- **Improvement**: adds reach, comfort or scale; reduces no risk. No deadline.

The **sandbox** mark stays a separate property: a sandbox Cut still gets a level, and for a
sandbox Blocker the action before production is to **verify** that the company's Devkit brings
it back, as a line of the Adoption guide's acceptance checklist.

**Promotion.** Some Improvements become Blockers only if a check fails. The Roadmap writes the
rule next to the Cut: "promoted to Wave 0 if <check> fails".

**Where it lives and what it owns**

- `docs/roadmap.md`, outside `product/`, linked from the root `README.md` ("Human
  documentation of the product"). The invariant of the workflow `test` extends to it: no file
  under `product/` links to or names it, so no Agent sees it.
- The register of cuts stays the index: what was cut, where it was decided, how to take it up
  again. The Roadmap owns the level and the order; it names each Cut with a link to its section
  of the register and never repeats the remedy. The register gets no level column.

**When it is written and revised**

- The classification below is decided now. The page is written after the vertical slice, like
  the Adoption guide, because the slice can add Cuts or prove Unverified items.
- Revised after the first corporate Run, and in the same pull request as any change that adds
  or takes up a Cut (the same-pull-request rule in `CLAUDE.md`). No calendar revisions.

**Page structure**

1. Purpose and how to read it, with one hand-written Mermaid diagram of the dependencies
   between waves.
2. The levels, their criteria and the sandbox mark.
3. Wave 0 in four blocks: Early checks, Blockers to build, Adoption guide steps, sandbox
   verifications.
4. Waves 1 to 4, each with its gain, what it depends on, and a table: Cut (linked to the
   register), level, mitigation and signing Role for an Accepted risk, promotion rule where one
   exists.
5. Unscheduled.
6. Not planned.

**Waves**

| Wave | Gain | Depends on |
| --- | --- | --- |
| **0 Before production** | The first corporate Run is safe and measurable | Nothing |
| **1 Operable** | Whoever runs the product sees every failure and governs versions and configuration across Runs, with no hidden manual work | Wave 0 |
| **2 Wider reach** | More Roles decide from Jira; more kinds of Run are covered (every epic, existing Targets, large or changing specifications) | Wave 1: auto-merge before a merge from Jira, the event after provisioning before a Target added later |
| **3 Many runs** | Several bounded contexts build on each other through approved Contracts and the Catalog | Wave 1 (pinned product tag, migration of stubs) and Wave 2 (existing target repositories) |
| **4 Learning** | The product measures and corrects itself | At least one measured corporate Run; `replay` and the regression suite also need the usage budget measured |

**Wave 0, Before production**

*Early checks.* Unverified items whose failure would change the design, not just a setting.
They are done first, before the corporate setup is invested in:

1. The gate loop on `gh-aw` with `engine: copilot`.
2. The `opus` and `sonnet` aliases in the organization's Copilot catalog.
3. Docker for Quarkus Dev Services inside the `gh-aw` agent sandbox.
4. Machine accounts and fine-grained tokens allowed under Enterprise Managed Users (if not, the
   gate App fallback of ADR-0014).
5. One paid seat per Proxy reviewer.
6. Jira "Send web request" to GitHub allowed, and the Automation quota of the company's plan.
7. Reusable workflows across private or internal repositories.
8. Northwind Lending's rules for repositories (one per microservice or not, the artifact
   registry, how repositories are created).
9. The size of the first real specification and its conformance to the format contract.
10. Whether GitHub counts an approval on a superseded commit, and whether the Proxy reviewer
    can dismiss its own review (needed by the Blocker on the review window).
11. Legal review of `product/skills/PROVENANCE.md` and the licence notices.

Every other Unverified or Corporate only item stays in the Adoption guide's acceptance
checklist. Items the vertical slice proves by itself (those whose proof is "the build") are not
in the Roadmap; the revision after the slice drops or keeps them.

*Blockers.*

| Cut | Action | Why a Blocker |
| --- | --- | --- |
| A real Maven archetype and a real scaffolder | Build | Corporate Targets must start from the company's templates |
| A dedicated repository for the workflow that receives the call from Jira | Build | Whoever can edit the rule holds a token that can cancel runs and disable workflows of the home repository |
| Closing the window between the last check and the Proxy reviewer's review | Build, after Early check 10 | Integrity of the Gate |
| A network allow-list for the agent's Bash | Build (on `gh-aw`, its firewall; to verify) | Exfiltration of code and specifications |
| A complete Agent record on the `gh-aw` adapter | Build | Without it agent time, and so the success criteria, cannot be measured |
| A security analyzer of workflows (`zizmor`) | Build | One step, and the workflows hold tokens |
| The optional Actions actor policy (step A5) | Adoption guide step | Corporate Actions policy |
| The vertical slice run on the `gh-aw` adapter | Adoption guide step | It is ADR-0013's acceptance pass |
| Static analysis gate, **sandbox** | Verify | Mandatory Standard |
| Dependency and image vulnerability scanning, **sandbox** | Verify | Mandatory Standard |
| Building the container image, **sandbox** | Verify | Mandatory Standard |
| Coverage of new and changed code only, **sandbox** | Verify | Mandatory Standard |

**Wave 1, Operable: Accepted risks**

Each is signed by the Role named; the Roadmap names no person. The Adoption guide's acceptance
checklist gains one line: "Accepted risks of the Roadmap signed".

| Cut | Mitigation | Signed by |
| --- | --- | --- |
| A product tag pinned per run | One Run at a time; no change to `product/` during a Run | DevOps |
| A changed approval matrix reaching existing repositories | Regenerate CODEOWNERS and rulesets by hand | DevOps |
| A check that a pull request body follows the template | The Skill's self-check; reviewers read the Open questions against the Artifact | Tech Lead |
| AsyncAPI conformance checked by a script | Checked by the reviewer at the Code Gate | Architect |
| An event when provisioning finishes | A manual dispatch | DevOps |
| A global limit on agents at once | The Run scope bounds the work; the organization's Copilot budget | DevOps |
| Migration of stubs | By hand | DevOps |
| A notice for a failed proposal beyond GitHub's own notification | GitHub's failed-run notification; a re-run | Tech Lead |
| A notification when the mirror fails | Actions' failure email; the mirror is never a source of approval | DevOps |
| Reading the Jira group as a second check of who holds a Role | The list of account ids in the environment file, reviewed when the group changes | Security |
| Comments in Jira that belong to no Jira decision | `roles.md` tells holders to put everything in the decision's comment | Product Manager |
| A notification when the path from Jira fails, and a count of Automation steps | The missing confirmation comment, the rule's audit log, a manual dispatch | DevOps |
| A status for a stopped Work item in Jira | The App's "Work item stopped" comment on the pull request | Tech Lead |
| The Automation rule imported from a file | Built by hand from the Adoption guide's `jira.md` | DevOps |
| A script that checks the corporate setup | "Done when" checks by hand | DevOps |
| A drift check of the public-repository settings | Same as above; corporate repositories are private | DevOps |

**Wave 2, Wider reach: Improvements**

- Run scope and Targets: only one epic goes beyond Planning; an epic without a user interface;
  a specification larger than a context window (promoted to Wave 0 if Early check 9 finds it
  does not fit); extending an existing target repository; a Target added after its stories
  exist.
- Specification and inputs: an agent that normalises a specification (promoted to Wave 0 if
  Early check 9 finds it does not conform); a specification that changes during a Run;
  templates for the inputs.
- Code and orchestration: end-to-end tests between the frontend and the microservice;
  automatic correction of a red draft; auto-merge; epics ordered by declared dependencies;
  approved Artifacts redone automatically after an Amendment.
- Jira: other Roles deciding from Jira; a merge started from Jira; line comments from Jira; a
  comparison between versions of a Review issue; remarks per epic; a change of mind after
  Approve; a second Role deciding from Jira (**sandbox**).
- Design: dark and high-contrast themes, a second width, Figma.

**Wave 3, Many runs** holds no Cut, only the Out of scope extensions below.

**Wave 4, Learning: Improvements**

The evaluation stage; target values for the five criteria; a `replay` runtime; a regression
suite of Agents on fixed inputs.

**Unscheduled Improvements**

Subagents; the `copilot -p` fallback (promoted to Wave 0 if Early check 1 fails); a reading
list computed by the workflow (promoted to Wave 0 if planted case 4 fails in the slice); a
consultation record for the Devkit; per-role sections in architecture decisions; a preview
deployment of the mocks; a shared review guide; the artifact's body copied into the issue;
links for the Plan and the contracts; moving issues to In Progress; GitHub for Atlassian; links
from Epic issues to the Review issue; images and attachments of a holder's comments; a
documentation site; a check that a pull request updates its documentation page; both
screenshot Cuts; generated diagrams; a translated or non-technical Adoption guide.

Totals: 12 Blockers, 16 Accepted risks, 21 + 4 + 19 Improvements, 72 Cuts in all.

**Out of scope work**

- Into the Roadmap: the evaluation stage (Wave 4, already a Cut); integration between Runs,
  with running Catalog microservices, which only matter then (Wave 3); extending a Catalog
  microservice owned elsewhere (Wave 3); deployment to EKS, as a hook into the company's
  continuous delivery rather than a Stage of the product (Wave 3).
- "Not planned", one line of reason each: Amazon Bedrock (ADR-0004); moving to the corporate
  environment (the Adoption guide covers it); the Copilot runtime in the sandbox (an acceptance
  item); the whole fixed asset management domain (use of the product, not an improvement);
  reverse engineering COBOL (another input, another product); a specification larger than a
  context window (already a Cut).

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| Cost estimates per item of the Roadmap | Size each item in days after the first corporate Run. |
| Dependencies item by item beyond those between waves | A "depends on" column in the wave tables. |

**Portability:** the Roadmap is about the corporate environment and moves with the home
repository unchanged. The first corporate Run settles the Early checks, applies the promotion
rules, gets the Accepted risks signed, and triggers the first revision.
