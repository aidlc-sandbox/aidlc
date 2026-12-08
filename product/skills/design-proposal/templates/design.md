---
id: <epic>
epic: <epic>
# Every story of the epic with a Task on an `app` Target.
stories: [<epic>-S02, <epic>-S03]
# The `app` Targets of those Tasks.
targets: [<app>]
# The kebab-case name of each screen; each has mocks/<screen>.html.
screens: [<screen>, <other-screen>]
---

# <epic> Design proposal: <epic title>

<One short paragraph: what a user can do on these screens once the epic is built, citing the
sections and user functions they realise.>

## Screens

| Screen | Route | Pattern | Stories |
| --- | --- | --- | --- |
| [<Screen title>](#<screen-title-anchor>) | `/<route>` | <pattern of the design system> (<rule id>) | <epic>-S02, <epic>-S03 |

## <Screen title>

**Purpose.** <Who comes here, to do what.>

**Data.** <Each field with the operation that carries it, as `<target>#<operationId>`.>

**Component tree**

```
ds-page-layout  pageTitle="<title>"  breadcrumbs="<level> › <level>"
├─ actions
│  └─ ds-button variant=primary "<label>"    → <what it does>
├─ message   (<which outcomes show here>)
└─ content
   └─ section "<heading>"
      └─ ds-table caption="<caption>"  columns: <column> · <column>
```

**States**

| State | Condition | What the user sees |
| --- | --- | --- |
| `<state>` | <what the data or the user did> | <what changes on the screen> |

![<Screen title>, <state>](screens/<screen>--<state>.png)
![<Screen title>, <other state>](screens/<screen>--<other-state>.png)

**Interactions**

| Action | Operation | Outcome |
| --- | --- | --- |
| <label> | `<target>#<operationId>` | <the states it leads to, and the message> |

## Badge mapping

| Value | Kind | Label |
| --- | --- | --- |
| `<value of the Contract>` | <badge kind> | <label> |

<Or "None." when no screen shows a status.>

## Open questions

<Each question as `Q<n>`, the same as in the pull request body, with a link to its marked line,
or "None.">
