# <code> Architecture: <n> Targets, <m> decisions

## Open questions

<Each Gap under its `### Gap upstream · <Kind> <identifier>: <what is wrong>` heading, then each Open
question under its `### Q<n> · <question>` heading, as the Product instructions give them, or
the single line "None.">

## What each owner checks

| Role | Checks |
| --- | --- |
| **Architect** | The Targets and their boundaries; each decision against the options it weighed; the Catalog consultation, entry by entry; every deviation from a Standard |
| **Security** | Authentication, authorisation and data protection in the decisions and the Contracts; each Security rule applied or argued |
| **DevOps** | The repository manifest: each Target, its kind, its scaffolder and what it consumes. Your approval creates the repositories |

## What is proposed

<n> Targets and <m> decisions. The Catalog consultation: <how many entries reused, rejected and
not relevant>.

| Artifact | What it says | Targets | Open questions |
| --- | --- | --- | --- |
| [<code>-AD-001](blob:docs/adr/<code>-AD-001-<slug>.md) <title> | <the decision in a few words> | <its `targets`> | <Q numbers, or empty> |
| [Contract of <target>](blob:docs/contracts/<target>/openapi.yaml) | <operations and events in a few words> | <target> | <Q numbers, or empty> |
| [Repository manifest](blob:docs/repositories.yaml) | <the Targets and their kinds> | all | <Q numbers, or empty> |
