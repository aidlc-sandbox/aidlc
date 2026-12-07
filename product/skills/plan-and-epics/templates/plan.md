---
id: <code>-PLAN
# Every epic, in delivery order.
epics: [<code>-E01, <code>-E02]
# Rules this Run does not deliver, each with a reason that cites the specification. Omit the
# key when there are none.
excludes:
  - rule: <code>-BR-nnn
    reason: <why, citing the section, such as "out of scope by <code>-1.3">
---

# <code> Plan: <Bounded context name>

<Two or three sentences: what the Run delivers and the idea behind the order of the epics.>

## Epics

| Order | Epic | Delivers | Needs |
| --- | --- | --- | --- |
| 1 | [<code>-E01 <title>](epics/<code>-E01-<slug>.md) | <what someone can do at its end> | none |
| 2 | [<code>-E02 <title>](epics/<code>-E02-<slug>.md) | <what someone can do at its end> | <code>-E01 |

## Coverage

<How the rules spread over the epics: which sections each epic takes, and which rules several
epics share and why. The coverage check proves the details; this is for the reviewer.>

## Not in this Run

<Each excluded rule and its reason, or "Every rule of the specification is covered.">
