# Northwind AI-SDLC

An AI-driven software delivery lifecycle: agents propose every delivery artifact and people in
defined roles approve each one.

## Language

### The product and its first use

**Product**:
The delivery machine this repository builds: the workflow, its **Agents**, their skills, the
**Product configuration** and the rules for where **Artifacts** live.
_Avoid_: platform, framework, AI-DLC (that is the AWS product we rejected)

**Pilot**:
The first use of the **Product**: modernizing fixed asset management starting from functional
specifications. What the pilot produces is output of the product, not part of it.
_Avoid_: demo, proof of concept

**Bounded context**:
A part of a legacy system's domain with an agreed boundary, cut out and approved by people
before the **Product** is involved. Its functional specification is the input of one **Run**.
_Avoid_: context boundary, module, subdomain

**Vertical slice**:
The part of the **Pilot** that release 1 carries through every **Stage**: one epic of the
Depreciation **Bounded context**, ending in one microservice and one frontend application whose
code has passed its **Gate**.

**Synthetic inputs**:
Invented functional specifications, **Standards**, **Catalog** and **Devkit** that stand in
for Northwind Lending's real ones in the **Sandbox**.
_Avoid_: fake docs, test data

**Catalog**:
The reusable Northwind Lending microservices that a **Run** is expected to reuse instead of rebuilding.
Each entry describes its capabilities (what it offers, when to use it and when not) and,
separately, its integration specification (how to call it).
_Avoid_: registry, service list

**Devkit**:
The Northwind Lending libraries, design system and starting tools, such as project templates, that
generated code is built with.
_Avoid_: catalog (that holds microservices), toolkit, SDK

**Standards**:
Northwind Lending's rules for building software, grouped by area: coding, technology, integration,
observability, delivery and security. Frontend applications have a group of their own.
_Avoid_: guidelines, conventions, policies

**Reference material**:
The **Standards**, **Catalog** and **Devkit** taken together: what a **Run** consults and
never produces.
_Avoid_: knowledge base, context, docs

**Specification index**:
The list, derived mechanically from a functional specification, of its sections, rules and
examples and of which rules cite which. It adds no wording of its own.
_Avoid_: summary, digest

### Workflow

**Artifact**:
Something an **Agent** proposes and a **Role** approves: a **Plan**, an epic, an architecture
decision, a **Contract**, a repository manifest, a story with its **Tasks**, a design proposal,
code or a **Retrospective**.
_Avoid_: deliverable, output, document

**Plan**:
The index of one **Run**: the epics a **Bounded context** breaks into, their order, what each
depends on and which parts of the functional specification each covers. It carries no
estimates or dates.
_Avoid_: planning (that is the **Stage**), roadmap, backlog

**Task**:
A piece of technical work listed inside a story. It has its own identifier but is proposed and
approved with its story, never on its own.
_Avoid_: subtask, ticket

**Target**:
A microservice or frontend application, new or existing, that the **Tasks** of a story change.
Architecture decisions say which Targets realise a **Bounded context**.
_Avoid_: component, module, service

**Contract**:
What a **Target** exposes to others, its operations and events, approved before the code that
implements it exists.
_Avoid_: interface, API spec

**Catalog consultation**:
The record, among a **Run**'s architecture decisions, of the outcome given to every **Catalog**
entry: reused, rejected or not relevant.
_Avoid_: reuse analysis, catalog check

**Agent**:
An AI worker that proposes **Artifacts** and revises them when a **Role** asks for changes.
_Avoid_: bot, assistant

**Role**:
A Northwind Lending responsibility that approves **Artifacts**: Architect, Security, DevOps, Product
Manager, Functional Expert, UI/UX, Tech Lead or Product steward. One person may hold several
roles, and several people may hold one. The Product steward looks after the **Product** itself
and approves the **Retrospective**.
_Avoid_: persona, user, approver

**Gate**:
The approval of an **Artifact** by the **Roles** that own it. It is always recorded as a pull
request review: a Role's holder reviews the pull request, or gives a **Jira decision** that
the **Proxy reviewer** records.
_Avoid_: checkpoint, sign-off, approval step

**Proxy reviewer**:
The automated GitHub account that records a **Jira decision** on a pull request, as an
ordinary review. It decides nothing itself.
_Avoid_: bot, machine user, gate App

**Review issue**:
The Jira issue in which a **Role**'s holder with no GitHub account decides on one pull
request. It carries the **Artifacts** themselves and shows which commit the decision is for.
It is not part of the **Jira mirror**.
_Avoid_: approval ticket, review ticket

**Jira decision**:
The approval or the request for changes that a **Role**'s holder gives on a **Review issue**.
It counts only once the **Proxy reviewer** has recorded it on the pull request.
_Avoid_: decision alone (an architecture decision is an **Artifact**), approval (that is only
one of its two outcomes), verdict, vote

**Jira mirror**:
The copy in Jira of approved epics, stories and **Tasks**, kept by the workflow after each
**Gate**. It is never a source of approval.
_Avoid_: Jira sync, sync

**Stage**:
A step of the workflow in which **Agents** propose **Artifacts** that must then pass a
**Gate**. There are five, in this order: Planning, Architecture, Stories, Design and Code.
Design applies only to epics that have a user interface.
_Avoid_: phase, step

**Run**:
One pass of the workflow through every **Stage** for one **Bounded context**, from its
functional specification to approved code. It lasts as long as its **Gates** take; a single
execution of an automation job is not a Run.
_Avoid_: execution, pipeline, job

**Run scope**:
The epics that a **Run** takes beyond Architecture, chosen by a person: all of the **Plan**'s
epics or a named few.
_Avoid_: selection, slice (the **Vertical slice** is what release 1 carries)

**Work item**:
What one pull request carries: the **Artifacts** of one **Stage** for one subject, which is
the **Run**, an epic, a story on one **Target**, an approved Artifact under **Amendment**, or
a changed **Contract** on one Target. The **Retrospective** of a Run is one more, outside any
Stage. An **Agent** proposes it once and revises
it as often as its **Gate** asks; it is done when the pull request is merged. It is stopped
when its Agent will not be started again until a person acts outside the review: its last job
failed, or its **Revisions** reached their limit. Waiting for a **Role** is not stopped.
_Avoid_: task (a **Task** is part of a story), ticket, job, proposal (a design proposal is an
**Artifact**)

**Revision**:
A new version of a **Work item**, made by its **Agent** in answer to a review that requests
changes or to a merged **Amendment** that the Work item asked for.
_Avoid_: fix, rework, iteration

**Gap**:
Something an **Agent** finds upstream that prevents it from doing the right thing: an approved
**Artifact** or the functional specification that contradicts itself or is silent, or a
**Catalog** entry it needs and may not use. The Agent reports it in its pull request and
never fixes it in place. A minor ambiguity is an **Open question**, not a Gap.
_Avoid_: issue, defect, blocker (a Blocker is a level of a **Cut** in the **Roadmap**)

**Open question**:
An assumption an **Agent** made where it could not ask, marked in the **Artifact** and listed
in its pull request for the reviewer. Approving the pull request accepts it.
_Avoid_: TODO, clarification (a **Clarification** answers a gap in the functional specification)

**Amendment**:
A **Work item** that corrects an approved **Artifact** after a **Gap**, proposed by the
**Agent** of the Stage that owns it and approved again by the same **Gate**.
_Avoid_: change request, rework, reopen

**Clarification**:
The answer to a **Gap** in the functional specification, written into the epic or story
closest to it by an **Amendment**. The specification itself does not change during a **Run**.
_Avoid_: spec change, erratum, note

**First-pass approval**:
A **Work item** merged as its **Agent** first proposed it: no **Revision**, no change by
anyone but its Agent, and no second proposal. A Work item that was stopped never has it.
_Avoid_: first-time right, clean approval

**Retrospective**:
The **Artifact** that looks back on a **Run** once its code is approved: it explains each
problem of the Run as a **Finding** and proposes **Improvements**. It changes nothing outside
the **Delivery repository**.
_Avoid_: evaluation (the reading of repository state that every merge wakes), evaluation stage,
judge, post-mortem

**Finding**:
One problem a **Retrospective** reports, with its evidence, the chain of causes behind it and
the place where its correction belongs. It is either friction the **Run** recorded, such as a
review that requests changes, a **Gap** or a stopped **Work item**, or a defect a **Gate**
approved. It names **Roles**, never people.
_Avoid_: issue, defect, Gap (a Gap is reported by an **Agent** during the Run)

**Improvement**:
The correction a **Retrospective** proposes for one or more **Findings**: a change ready to
apply to one file of the **Product** or of the **Reference material**, or a rule for what has
no file to change, such as the way functional specifications are written. It takes effect only
when a person carries it into the repository it belongs to and it passes review there.
_Avoid_: fix, recommendation, lesson learned

**Product configuration**:
The versioned settings that say which model, tools and skills each **Agent** uses and which
**Roles** own which **Artifact**. It has one part common to every environment and one part per
environment. It is independent of the tooling used to build this repository.
_Avoid_: settings, dev config

**Approval matrix**:
The part of the **Product configuration** that says, for each kind of repository, which
**Roles** own which **Artifacts**. Every ownership rule of a **Gate** is derived from it.
_Avoid_: CODEOWNERS (that is one thing derived from it), ownership table

**Product instruction file**:
The rules every **Agent** follows whatever its **Stage**, written once for every **Runtime**.
_Avoid_: system prompt, CLAUDE.md

**Product documentation**:
The explanation, written for people and read by no **Agent**, of how the **Product** works as
built. The **Product configuration** and the decisions stay the sources; it only explains them.
_Avoid_: manual, docs

**Adoption guide**:
The written instructions, for people and read by no **Agent**, for installing and using the
**Product** in the **Corporate environment**: what to provide, how to configure it, what each
**Role** does at its **Gate**, and how to write the inputs.
_Avoid_: migration guide, setup manual

**Cut**:
Something release 1 of the **Product** deliberately left out for speed, recorded with the way
to take it up again. Unlike work ruled out of scope, it lies on the way to the product the
company needs.
_Avoid_: shortcut, gap, technical debt

**Roadmap**:
The document, for people and read by no **Agent**, that gives each **Cut** a level of relevance
(Blocker, Accepted risk or Improvement) and orders the Cuts and the planned extensions of the
**Product** in waves. Its level Improvement is not the **Improvement** of a **Retrospective**.
_Avoid_: backlog, plan (that is an **Artifact**)

### Environments

**Sandbox**:
The developer's own environment where the **Product** is built and proven on **Synthetic
inputs** before it is proposed to the company.
_Avoid_: dev environment, test environment

**Corporate environment**:
Northwind Lending's own accounts and services, where the **Product** runs once the company adopts it.
_Avoid_: production, target

**Preflight**:
The repeatable check, started by someone and never by a **Run**, that an environment is set up
as its environment file and the **Product** require. It is the only such check: what no API can
read it reports to be checked by hand, never as passed.
_Avoid_: health check, readiness check, early check, setup check

**Home repository**:
The repository that holds the **Product** and the tooling used to build it. No **Run** writes
to it: a Run's **Artifacts** and code live in other repositories.
_Avoid_: product repo, main repo, monorepo

**Reference repository**:
The repository that holds the **Reference material** and the functional specifications that
wait for their **Run**.
_Avoid_: inputs repo, docs repo, knowledge repo

**Delivery repository**:
The repository of one **Run**: the functional specification of its **Bounded context** and the
Run's **Artifacts**, but not code. The operator creates it by starting the Run.
_Avoid_: project repo, run repo

**Target repository**:
The repository that holds the code of one **Target**. It is created by provisioning from a
repository manifest approved at the Architecture **Gate**: its first commit is a **Devkit**
template without its example, the Target's Contract copies and the Product's stubs.
_Avoid_: service repo, code repo

**Stub**:
A workflow of a **Delivery repository** or **Target repository** with no logic of its own: it
passes the repository's events to a reusable workflow of the **Home repository**, which decides
what they start.
_Avoid_: caller, wrapper, proxy workflow

**Runtime**:
The software that executes **Agents** in an environment: the Claude Code CLI in the
**Sandbox**, GitHub Agentic Workflows (`gh-aw`) on the Copilot engine in the **Corporate
environment**.
_Avoid_: provider; engine (the model service `gh-aw` runs on, a setting of that Runtime)

**Agent definition**:
What describes an **Agent** independently of any **Runtime**: its purpose, instructions,
skills, the tools it needs and its model family.
_Avoid_: agent file, custom agent

**Skill**:
The method an **Agent** follows to propose one kind of **Artifact**: its steps, the Artifact's
template and a self-check. It holds no **Standards**.
_Avoid_: prompt, playbook, methodology

**Runtime adapter**:
The part of the **Product** that makes **Agent definitions** run on one **Runtime**, opens
their pull requests and records their work.
_Avoid_: wrapper, integration

**Agent record**:
What is kept of one execution of an **Agent** on a **Work item**, a proposal or a **Revision**:
which version of the **Product** ran, with which model, at what cost, what the Agent was
refused, which inputs it was given and where each came from. It is kept with the pull request;
the full transcript is kept only for a short time.
_Avoid_: run record (a **Run** is the whole pass of a **Bounded context**), audit log, execution log
