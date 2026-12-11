---
id: <code>-RETRO
# The Product commit and the Reference pin you read: `product.sha` and the pin of `work.json`.
product: <product sha>
reference: <reference repository>@<tag>
findings:
  # Friction: the events of the evidence pack it explains, by their identifiers.
  - id: <code>-F01
    kind: friction
    evidence: [<event id>, <event id>]
    cause: skill
    target: { repository: <owner>/<home repository>, path: product/skills/<skill>/SKILL.md }
    improvement: <code>-I01
  # Missed by the Gate: the approved Artifact and the rule it breaks; evidence is optional.
  - id: <code>-F02
    kind: missed-by-gate
    breaks: { artifact: <identifier or path>, rule: <self-check item of its Skill, or Standards rule identifier> }
    cause: gate
    improvement: <code>-I02
  # A problem that came back after an applied Improvement changed its target.
  - id: <code>-F03
    kind: friction
    evidence: [<event id>]
    cause: standards
    target: { repository: <owner>/<reference repository>, path: standards/<group>/<area>.md }
    recurred-after: <delivery repository>#<improvement id>
  # No actionable cause: no target, no Improvement.
  - id: <code>-F04
    kind: friction
    evidence: [<event id>]
    cause: none
---

# Retrospective of the Run <code>

<Two or three sentences: how the Run went, how many events the pack holds, how many Findings
and Improvements, and where most of the causes land.>

## Findings

### <code>-F01 · <the problem, in one line>

**Kind:** friction · **Cause:** Skill · **Target:** `product/skills/<skill>/SKILL.md` ·
**Improvement:** [<code>-I01](#code-i01--title)

**Evidence:** [<event id>](<event url>): <what happened, in one line>; [<event id>](<event url>): ...

**Chain of causes:** <the problem> because <the Artifact or code that made it> because <what the
Skill, the definition, the Standard ... asked or failed to ask>. <Where the cause is assumed:>

> **Assumption Q1.** <the cause you assumed, and the other one you could not rule out>

### <code>-F02 · <the defect the Gate approved>

**Kind:** missed by the Gate · **Breaks:** <Artifact> against "<the self-check item or rule>" ·
**Cause:** Gate · **Improvement:** [<code>-I02](#code-i02--title)

**Chain of causes:** <what the Artifact does, what the rule asks, why the Gate passed it>.

## Improvements

### <code>-I01 · <title>

**Supported by:** <code>-F01 (a single Finding). **Cause:** Skill. **Changes:**
`<owner>/<home repository>`, `product/skills/<skill>/SKILL.md`.

````diff
--- a/product/skills/<skill>/SKILL.md
+++ b/product/skills/<skill>/SKILL.md
@@ -<line>,<count> +<line>,<count> @@
 <context line>
-<line removed>
+<line added>
 <context line>
````

Commit message:

```text
<Imperative subject line, at most 72 characters>

<Why: the Findings it answers, in a sentence or two.>

Improvement: <delivery repository>#<code>-I01
```

### <code>-I02 · <title>

**Supported by:** <code>-F02 (a single Finding). **Cause:** Gate. No diff: <what the Role should be
told to check, and where that instruction would live>.

Commit message:

```text
<Subject line>

<Why.>

Improvement: <delivery repository>#<code>-I02
```
