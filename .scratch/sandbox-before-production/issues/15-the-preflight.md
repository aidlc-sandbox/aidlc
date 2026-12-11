# The preflight

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open

## Question

What does an environment-independent preflight check before a Run, derived from the environment
file (runtime, engine, Jira, the Apps, environments and secrets, Roles, teams and Proxy
reviewers)? Decide how it reports what it cannot read with its own permissions (never "ok",
always "check by hand"), whether it makes a model request to prove the engine credential, how
it relates to the sandbox's [setup checklist](../../../product/config/environments/setup-checklist.md),
the [Jira checklist](../../../product/config/environments/jira-checklist.md) and the Early
checks of the [Roadmap](../../../docs/roadmap.md#early-checks), and how the sandbox proves it
on itself at no cost before the corporate environment runs it. Raised by
[Spend or not](03-spend-or-not.md). The Product never polls: the preflight runs when someone
starts it.

Design it as the verifying core of a later setup assistant (see the map's Out of scope): its
checks must be callable one at a time, so that a guided step, manual or applied through an API,
can be checked right after it is done, by whoever owns it. Decide the check's unit and its
report with that use in mind; the assistant itself is not decided here.

## Comments

- From [Closing the review window](05-closing-the-review-window.md): the preflight must read the
  live `main` ruleset of every Run repository and report `dismiss_stale_reviews_on_push` missing
  or `false`, since it carries the Gate's integrity; where its permissions cannot read rulesets,
  "check by hand".
