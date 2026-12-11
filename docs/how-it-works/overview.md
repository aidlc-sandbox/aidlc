# Overview

A [Run](../../GLOSSARY.md#workflow) takes the functional specification of one
[Bounded context](../../GLOSSARY.md#the-product-and-its-first-use) to approved code ([ADR-0005](../adr/0005-a-run-takes-one-bounded-context-through-five-stages.md)).
It passes through five Stages, in order. In each Stage, Agents propose
[Artifacts](../../GLOSSARY.md#workflow) as pull requests, and each pull request passes a
[Gate](../../GLOSSARY.md#workflow): the Roles that own its Artifacts approve it with an ordinary
pull request review ([ADR-0001](../adr/0001-pr-review-is-the-only-approval-gate.md)). A Role
holder without a GitHub account decides from Jira instead, and the Proxy reviewer records the
decision as a review ([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)).

```mermaid
flowchart LR
  spec[/Functional specification/] --> planning
  subgraph planning [Planning]
    plan[Plan and epics]
  end
  subgraph architecture [Architecture]
    ad[Architecture decisions, Contracts, repository manifest]
  end
  subgraph stories [Stories]
    st[Stories with their Tasks, per epic]
  end
  subgraph design [Design]
    dp[A design proposal, per epic with a user interface]
  end
  subgraph code [Code]
    cd[Code, per story and Target]
  end
  planning -- Gate --> architecture -- "Gate, then the Run scope" --> stories
  stories -- "Gate, epic with an app Target" --> design
  design -- "Gate, on the app Target" --> code
  stories -- "Gate, on a service Target" --> code
  code -- Gate --> done([Approved code])
  done -. "Run over" .-> retro[Retrospective, at the Product steward's Gate]
```

- **Planning** breaks the Bounded context into epics, in order, each covering parts of the
  specification.
- **Architecture** decides which Targets realise the Bounded context, freezes their Contracts
  and lists the new repositories in a manifest.
- **Stories** writes one story per piece of an epic, with its Tasks, each naming one Target.
- **Design** proposes the screens of an epic that has a user interface.
- **Code** implements a story on one Target, one pull request per story and Target. An app
  Target waits for its epic's approved design; a service Target does not.

After Architecture the operator chooses the Run scope, the epics this Run carries on
([choosing the Run scope](run-and-next-work.md#choosing-the-run-scope)). Once the code of those
epics is approved, the Run is over and one more Work item starts, outside the Stages: the
[Retrospective](retrospective.md), which looks back on the Run and proposes Improvements to the
Product and its Reference material
([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)).

Which Roles own which Artifact, and so whose review each Gate waits for, is the Approval
matrix of the Product configuration. An Agent never fixes a problem it finds upstream in
place: it reports a [Gap](../../GLOSSARY.md#workflow), and the owning Stage corrects its
Artifact by an Amendment that passes the same Gate again
([ADR-0016](../adr/0016-a-gap-found-downstream-is-corrected-upstream-by-an-amendment.md)).

## Portability

In the corporate environment the Stages, Artifacts, Gates and the Retrospective stay the same.
The repositories' visibility, the Runtime and its engine come from the corporate environment
file ([reference](reference.md#environments)), and each Role decided in Jira needs its own
machine account.
