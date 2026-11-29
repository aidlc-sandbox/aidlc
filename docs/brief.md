# Northwind AI-SDLC — Project Brief

Starting point for planning this repository. It records what is known and decided as of
2026-11-29. Everything not listed under **Decided** is open and should be settled through
`/wayfinder` and `/grill-with-docs`. Decisions get recorded in `docs/adr/`, and domain
language goes in `GLOSSARY.md`.

Later decisions override this brief where they differ. The current state of the plan is the
map at `.scratch/release-1/map.md`; the open questions listed below now live there as tickets.

## Context

Northwind Lending builds enterprise lending software for banks. The company's
strategic platform is **GitHub Enterprise Cloud**.

## What this repository builds

**Northwind AI-SDLC**: an AI-driven software delivery lifecycle. AI agents **propose** every
delivery artifact, and Northwind Lending people in defined roles **approve** each one through
human-in-the-loop gates.

The first use case is the **modernization of a legacy COBOL system** into microservices. It
starts from existing detailed functional specifications, not from the COBOL code.

The pilot domain is **fixed asset management** (*gestione cespiti*).

### Inputs
- Detailed functional specifications (large Markdown documents)
- Northwind Lending standards documentation (Markdown); to be provided — ask for them when they block
  a decision
- Catalog of reusable Northwind Lending libraries and microservices

### Outputs and who approves them

| Artifact | Approved by |
| --- | --- |
| Architecture decisions (ADRs) | Architect, Security, DevOps |
| Planning | Product Manager |
| Epics, stories and tasks | Product Manager |
| Microservice code | Tech Lead |

### Target stack of the generated microservices
The baseline below is authoritative unless the Northwind Lending standards say otherwise:

- Java 21, Maven
- Quarkus or Open Liberty, Eclipse MicroProfile
- Apache Kafka, PostgreSQL
- Deployment on AWS EKS

## Decided

- **PR review is the only approval gate**; Jira Cloud mirrors approved work. See
  [ADR-0001](adr/0001-pr-review-is-the-only-approval-gate.md).
- **Model access follows the environment; Amazon Bedrock is dropped.** Claude Code on a
  personal Claude subscription in the sandbox, GitHub Copilot in the corporate environment.
  See [ADR-0004](adr/0004-model-access-follows-the-environment.md), which supersedes
  [ADR-0002](adr/0002-amazon-bedrock-as-model-provider.md).
- **Sandbox first.** The product is built and proven privately by one developer, on synthetic
  inputs only, before it is proposed to the company. No real Northwind Lending material enters the
  sandbox.
- **GitHub-native orchestration; AWS AI-DLC is not used.** See
  [ADR-0003](adr/0003-github-native-orchestration-not-aws-ai-dlc.md).
- **Monorepo on GitHub Enterprise Cloud**; processes run on GitHub's cloud.
- **Agents should be GitHub Copilot agents** (custom agents and Agent Skills) where this does
  not add disproportionate complexity. If it does, raise it rather than silently choosing
  otherwise.
- **Product configuration is independent of the dev setup.** The product's agent
  configuration (models per role or stage, provider, tools, skills, approval matrix) is
  versioned with the product. It must be configurable independently of the tooling developers
  use to build this repository.
- **Release 1 covers the complete workflow end to end** on the pilot domain, from ingesting
  specs to approved code. Reverse engineering of COBOL is out of scope.
- **Language:** all repository content is written in English.

## Success criteria (release 1)

- Lead time from functional spec to an approved code PR
- First-pass approval rate per artifact type
- Test coverage of the generated code
- Reuse rate of catalog libraries and microservices
- Traceability completeness: spec → epic → story/task → ADR → code

## Candidate capability (to discuss)

**End-to-end evaluation stage.** A final workflow step that uses LLM-as-judge to evaluate the
generated code against the inputs. It would attribute each weakness or failure to its root
cause — documentation, specification, agent, or configuration — and feed an improvement
loop. Whether it belongs in release 1 is open.

## Known open questions

These are seeds for the map; the list is not exhaustive.

1. **Where agents run.**
   - Option A: Copilot CLI (`copilot -p`) inside GitHub Actions.
   - Option B: the Copilot cloud agent. It does not support Bedrock (see research).
   - Option C: Claude Code via `anthropics/claude-code-action`.

   Also open: whether Copilot CLI can reach Bedrock through BYOK, which needs a spike.
2. **Methodology layer for the product's agents.** GitHub Spec Kit used as templates and
   skills, or forked pieces of Matt Pocock's skills, or a mix with awesome-copilot agents.
   Using Pocock's skills to build this repo is meant to inform this choice.
3. **Stage orchestration.** How a merged PR triggers the next stage, how review comments
   trigger revisions, and how idempotent re-runs work.
4. **Artifact model.** Where each artifact lives in the repo, CODEOWNERS paths per role, ADR
   format, and traceability IDs.
5. **Large specs.** How large Markdown specs are chunked and retrieved, and how the library
   and microservice catalog is consulted.
6. **Jira sync.** Mechanism after merge: Atlassian Rovo MCP with a service account, or the
   REST API from Actions.
7. **Guardrails and audit.** Tool allowlists, archived transcripts, and separating data per
   client bank.
8. **EKS.** Is deployment to EKS, or only generating deployment descriptors, part of
   release 1?
9. **The evaluation stage.** Scope and timing (see Candidate capability).

## Background

Research done on 2026-11-29 is in
[research/2026-11-29-platform-and-tooling.md](research/2026-11-29-platform-and-tooling.md).
It covers AWS AI-DLC, the GitHub Copilot cloud agent and CLI, spec-driven toolkits, and
Matt Pocock's skills.
