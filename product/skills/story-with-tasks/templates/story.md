---
id: <epic>-S01
title: <title, a few words>
epic: <epic>
# Every rule of the epic this story delivers, one by one; the examples, user functions and
# sections it realises may follow.
covers: [<code>-BR-031, <code>-UF-04, <code>-3.2]
# The architecture decisions the code of this story must follow; may be empty.
decisions: [<code>-AD-001]
# One Task per Target the story changes, numbered from T1. `operations` lists the Contract
# operations the Task implements (its own Contract) or calls (a Contract its Target consumes),
# as <target>#<operationId>; empty when it touches none.
tasks:
  - id: <epic>-S01-T1
    target: <service>
    operations: [<service>#<operationId>, <service>#<event operationId>]
  - id: <epic>-S01-T2
    target: <app>
    operations: [<service>#<operationId>]
---

# <epic>-S01 <title>

## Story

As a <actor, as the specification names them>, I want <what they can do>, so that <why it
matters to them>.

<One short paragraph: where this sits in the epic, citing the sections and user functions it
realises, and what an earlier story already gives it.>

## Acceptance criteria

1. **<code>-BR-031.** Given <the state before>, when <the actor or the system acts>, then <what
   is observable afterwards>.
2. **<code>-BR-031, <code>-EX-01.** Given ..., when ..., then ...

## Tasks

### <epic>-S01-T1 <what changes in the service, a few words>

**Target:** <service> · **Operations:** `<service>#<operationId>`, `<service>#<event operationId>`

<What the Target does once the Task is done, in terms of behaviour: what it accepts and refuses,
what it keeps, what it answers and publishes. No file, class, library or framework.>

### <epic>-S01-T2 <what changes in the application, a few words>

**Target:** <app> · **Operations:** `<service>#<operationId>`

<What the actor sees and can do on which screen of the specification, and which operations the
screen calls.>

## Out of this story

<What a reader might expect here and which story or epic delivers it instead, or "Nothing.">

## Clarifications

<Only once an Amendment answers a gap in the specification here; leave the section out until
then. One entry per gap, in the order they were answered:>

### <code>-BR-033 · <the question the specification leaves open, in a few words>

**Answer:** <what holds for this Run, in the specification's words>
**Asked in:** [<owner/name#n>](<the link of the pull request that reported the Gap>) ·
**Decided by:** the Amendment on `<its branch, as work.json names it>`
