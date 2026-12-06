# How the product itself is tested

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

## Question

What does "tested" mean for the product's workflows, scripts, skills and agent definitions,
as opposed to the code the product generates?

Decide:

- **The deterministic parts:** "next work", the generators of CODEOWNERS, rulesets and
  `gh-aw` workflows, the path check, the reconciliations of the Jira mirror and of `review`,
  the run report. Which get tests, against what (snapshots, recorded API answers), and where
  the tests run.
- **The workflows themselves.** Whether anything short of a real run in the sandbox checks
  them.
- **Skills and agent definitions.** Whether the five planted cases are the only check of
  what Agents produce, and when they are run again after a skill changes.
- **What must be green** before a change to the product reaches `main`, given that Runs call
  the product at `@main`.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The five planted cases of the synthetic inputs each have a known right outcome (key in
  "Write the synthetic inputs"). Cases 1 and 2 can be read by a script from the catalog
  consultation, and case 4 from the `covers` of the stories.
- Case 4 also fails the rule and example test check on the code pull request when `EX-14`
  has no test ("Code stage quality bar").
- "Next work" is a function of a snapshot of the repositories, so it can be tested without
  GitHub (ADR-0011).
- The run report shows cases 1, 2 and 4 by script and lists the others for a check by hand
  ("Measuring the success criteria").
- The evaluation stage, with a judge and an improvement loop, is out of scope.

**2026-12-06, from "Jira approval path and trust".**

- The `record` job of `review` is eight checks over what Jira and GitHub return, so it can be
  tested against recorded answers. Its setup checklist already holds one live test, of
  Jira's error email.

**2026-12-06, from "Consistency across artifacts".**

- "Next work" gains rules to test: a Gap with no Amendment starts one; one open Amendment per
  Artifact; no new Work item on an Artifact under Amendment; a merged Amendment starts a
  Revision of each open pull request it answers that is older than the merge; an approved
  Contract that differs from a Target's copy starts a Code Work item (ADR-0016).
- Gaps are read from fixed headings of a pull request body written by an Agent, and a script
  lists the Artifacts that cite an amended one from front matter identifiers.
