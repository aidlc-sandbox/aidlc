# <story> <story title>

## Open questions

<Each Gap under its `### Gap upstream · <Kind> <identifier>: <what is wrong>` heading, then each Open
question under its `### Q<n> · <question>` heading, as the Product instructions give them, or
the single line "None.". A Catalog entry needed outside the approved reuses is a Gap on the
decision that should reuse it, `Decision <code>-AD-nnn`.>

## What each owner checks

| Role | Checks |
| --- | --- |
| **Tech Lead** | Each Task's operations served or published as the Contract gives them; every acceptance criterion proved by a test; each rule and example tested under its identifier; the Standards your self-review cannot prove, such as rounding, the clock, security and complexity |

## What is proposed

<What the service does once this is merged, for the story's actor, in one or two sentences.
Then the build: `./mvnw verify` passed in the Agent's run, with <n> tests; or which tests could
not start their containers, with the error's first line.>

| Task | Operations | Code | Tests | Open questions |
| --- | --- | --- | --- | --- |
| <task id> <what the Target does once it is done> | `<target>#<operationId>`, ... | [<the main class>](blob:<path>), ... | [<test class>](blob:<path>): <rules and examples it names> | <Q numbers, or empty> |

## Self-review

| Axis | What was checked | Found and fixed |
| --- | --- | --- |
| Standards | <the rule identifiers your change touches that no check runs> | <what you changed, or "nothing"> |
| Spec | <the acceptance criteria, by number> | <what you changed, or "nothing"> |
