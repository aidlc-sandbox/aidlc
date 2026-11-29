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

**Vertical slice**:
The part of the **Pilot** that release 1 carries through every **Stage**, ending in one
microservice whose code has passed its **Gate**.

**Synthetic inputs**:
Invented functional specifications, standards and **Catalog** that stand in for Northwind Lending's real
ones in the **Sandbox**.
_Avoid_: fake docs, test data

**Catalog**:
The list of reusable Northwind Lending libraries and microservices that generated code is expected to
reuse.

### Workflow

**Artifact**:
Something an **Agent** proposes and a **Role** approves: planning, an epic, a story, a task, an
architecture decision or microservice code.
_Avoid_: deliverable, output, document

**Agent**:
An AI worker that proposes **Artifacts** and revises them when a **Role** asks for changes.
_Avoid_: bot, assistant

**Role**:
A Northwind Lending responsibility that approves **Artifacts**: Architect, Security, DevOps, Product
Manager or Tech Lead. One person may hold several roles.
_Avoid_: persona, user, approver

**Gate**:
The approval of an **Artifact** by the **Roles** that own it, given only as a pull request
review.
_Avoid_: checkpoint, sign-off, approval step

**Stage**:
A step of the workflow in which **Agents** propose **Artifacts** that must then pass a
**Gate**.
_Avoid_: phase, step

**Product configuration**:
The versioned settings that say which model, tools and skills each **Agent** uses and which
**Roles** own which **Artifact**. It is independent of the tooling used to build this
repository.
_Avoid_: settings, dev config

### Environments

**Sandbox**:
The developer's own environment where the **Product** is built and proven on **Synthetic
inputs** before it is proposed to the company.
_Avoid_: dev environment, test environment

**Corporate environment**:
Northwind Lending's own accounts and services, where the **Product** runs once the company adopts it.
_Avoid_: production, target
