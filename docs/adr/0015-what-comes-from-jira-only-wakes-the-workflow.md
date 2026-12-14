---
status: accepted, amends ADR-0007
---

# What comes from Jira only wakes the workflow

A Jira decision has to become a review by the Proxy reviewer (ADR-0014), so something in Jira
must be able to reach GitHub, and something on GitHub must hold a credential that approves as
a Role. We decided that Jira is never believed on its own word. A transition only wakes a
workflow in the home repository, which reads Jira and GitHub again and applies its own checks.
Who holds a Role is said on the GitHub side, so nobody who administers Jira can approve as a
Role by changing Jira alone.

- **The call from Jira carries an issue key and nothing else.** One Automation rule sends a
  `workflow_dispatch` to the workflow `review` of the home repository.
- **The credential held in Jira belongs to the Proxy reviewer's machine account,** not to a
  person. It is a fine-grained token for the home repository with Actions write only. The run
  it starts has the machine account as actor, and only `review` admits that actor.
- **The credential that approves lives alone.** The Proxy reviewer's token is in an
  environment `gate` of the home repository, which admits only `main`. One job uses it: the
  one that verifies and records. The jobs that write Review issues and the Jira mirror, which
  handle text written by Agents, never see it. Amended 2026-12-14: the `gate` job of the `preflight` workflow
  holds it too, to prove it with `GET /user` and its expiry. It reads nothing an Agent wrote,
  makes no other call, and carries the operator's actor guard.
- **Who holds a Role in Jira is a list of Jira account ids per Role in the environment file.**
  The Jira group that limits who is offered Approve stays as the guard on the Jira side. A
  Jira decision is recorded only when both agree.
- **The job checks who wrote what the holder saw.** Every Jira user can edit every issue, so
  the summary, description and labels must have been last written by the product's Jira
  account, and every PDF the description names must have been attached by it.
- **One reconciliation per pull request.** Every wake, from Jira or from a pull request
  event, does everything for that pull request: it records a valid Jira decision that is not
  yet recorded, then brings the Review issue in line. It keeps no state (ADR-0011), so every
  event also recovers a lost one.
- **A rejection's text reaches an Agent only as the body of the Proxy reviewer's review,**
  after the checks. No Agent job reads Jira.

This amends the actor guard of ADR-0007: a workflow that starts a Revision admits the Proxy
reviewer's login for `pull_request_review` events, and for nothing else.

## Considered options

- **The Jira group as the mapping from account to Role.** Rejected for release 1. It is one
  source instead of two lists, and the company's groups come from its identity provider. But
  then whoever can edit a group or a workflow in Jira can approve as a Role, and the scoped
  token cannot read groups. It can be added as a second check; it should not replace the list
  without accepting that trust.
- **A dedicated repository that only receives the call.** Rejected for speed. The token held
  in Jira could then touch nothing else. In the home repository it can also cancel and delete
  runs and logs and disable workflows, and anyone who can edit the rule can point it at those
  endpoints without reading it. In the sandbox only the developer can edit the rule.
- **The developer's token in the rule,** as the walking skeleton had. Rejected. The runs
  would have the actor that every other workflow of the home repository admits.
- **The Proxy reviewer's token next to the Jira token in the `jira` environment.** Rejected.
  The jobs there render and copy text that Agents wrote.
- **Two workflows, one that receives Jira decisions and one that writes Review issues.**
  Rejected. A web request that fails is never retried by Jira, and with one reconciliation
  the next event on the pull request picks the Jira decision up.
- **Automation's own "Approve pull request" action.** Rejected. It approves with the identity
  connected to Jira, whoever moved the issue, and nothing is checked.

## Consequences

- The Jira token is a secret of two environments, `jira` and `gate`, and is rotated in both.
- The machine account needs write on the home repository, because a dispatch needs it. Its
  two tokens differ: the one in Jira cannot review, and the one in `gate` cannot dispatch.
- Adding a holder in Jira takes two gestures: the Jira group, and a commit to the environment
  file.
- A holder sees a confirmation comment on the Review issue when a Jira decision is recorded.
  Its absence is how they learn that the path failed, since Jira shows the issue as decided
  either way.
- Between the last check and the review a second or two pass. Whether GitHub counts an
  approval submitted for a commit that has just been superseded is undocumented; the window
  is accepted in release 1.
