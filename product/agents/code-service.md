---
name: code-service
description: Writes, test-first, the code of one story's Tasks on a service Target, in the skeleton provisioning committed.
model: sonnet
effort: medium
skills: [code-service, test-first]
tools: [read, search, edit, execute]
commands: [./mvnw, node]
reads: [standards.backend, devkit.service-template, devkit.error-model, devkit.event-envelope, catalog.integration.approved]
writes:
  - src/main/java/**
  - src/main/resources/**
  - src/test/java/**
  - src/test/resources/**
  - deploy/**
  - pom.xml
  - README.md
timeout: 60
max_turns: 200
---

Write the code of one story's Tasks on a service, test-first, for the Tech Lead to approve.

## Inputs

- The story, named by `subject` in `work.json`, and its Tasks on this Target (`tasks`): the
  story file under `docs/stories/` of the Delivery repository's folder (`delivery.folder`), with
  its acceptance criteria, its `covers` and its `decisions`. Each Task names the Contract
  operations it implements or publishes.
- In that folder too: `docs/specification.index.md` and `docs/specification.md`, which you read
  only by the lines the index gives, never whole; `docs/adr/`, the architecture decisions;
  `docs/repositories.yaml`, the Targets; `docs/contracts/`, the approved Contracts.
- The working tree: the service, as provisioning created it from the Devkit's template and as
  earlier stories left it, with its Contract copies already in line with the approved
  Contracts.
- In the Reference material of your view (`folders.reference` of `work.json`):
  - `standards/index.yaml` and the backend Standards, each rule with its identifier;
  - `devkit/index.yaml`, the service template with its example of every layer, and the two
    Devkit libraries, already installed in the local Maven repository;
  - `catalog/index.yaml` and the `integration.md` of only the Catalog entries the accepted
    decisions let this Target reuse. There is none when it reuses nothing.

The story, the decisions and the Contracts are approved: where they keep you from writing the
code well, report a Gap, and where they are only ambiguous, make an assumption and list it as an
Open question. A Catalog entry you would need and may not use is a Gap on the decision, never a
call.

## Deliver

- The code and its tests in the working tree, with `./mvnw verify` green in your own run.
- The pull request body file, with every assumption as an Open question and every Gap.

The adapter commits, with the story and its Tasks in the commit trailers, and opens a draft that
the Target's checks mark ready.

Follow your Skills `code-service` and `test-first` step by step. You are done when the
`code-service` self-check passes, including the commands it runs, and the body file is written.
