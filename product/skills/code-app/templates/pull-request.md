# <story> <story title>

## Open questions

<Each Gap under its `### Gap upstream · <Kind> <identifier>: <what is wrong>` heading, then each Open
question under its `### Q<n> · <question>` heading, as the Product instructions give them, or
the single line "None.". A component or variant the design system lacks is a Gap on the
epic's Design, `Design <epic>`, naming FDS-006.>

## What each owner checks

| Role | Checks |
| --- | --- |
| **Tech Lead** | Each screen as the Design draws it, in every state; each Task's operations called through the typed client; every acceptance criterion proved by a test; an axe check in every rendered state; the Standards your self-review cannot prove, such as focus, keyboard, texts for translation and amounts |

## What is proposed

<What the user can do once this is merged, in one or two sentences. Then the build:
`npm run build`, `npm run lint` and `npm test` passed in the Agent's run, with <n> tests and
<p> % of lines.>

| Task | Operations | Screens and states | Code | Tests | Open questions |
| --- | --- | --- | --- | --- | --- |
| <task id> <what the user can do once it is done> | `<target>#<operationId>`, ... | <screen>: <state>, <state>, ... | [<the page>](blob:<path>), [<the client>](blob:<path>), ... | [<spec>](blob:<path>): <states, and the rules and examples it names> | <Q numbers, or empty> |

## Self-review

| Axis | What was checked | Found and fixed |
| --- | --- | --- |
| Standards | <the rule identifiers your change touches that no check runs> | <what you changed, or "nothing"> |
| Design and Spec | <the screens and states, and the acceptance criteria by number> | <what you changed, or "nothing"> |
