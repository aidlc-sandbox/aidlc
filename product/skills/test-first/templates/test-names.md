# Test names

A test is named after what it proves. The qualified identifiers of the rules and examples it
proves go into its name, where the Target's checks find them: on a service its method name or
display name, on an application the text of its `it` or `describe`. A comment beside the test
does not count.

| What it proves | Display name | Method name |
| --- | --- | --- |
| a rule | `<code>-BR-<nnn> <what holds, in the specification's words>` | `<whatHolds>_<code>_BR_<nnn>` |
| a worked example | `<code>-EX-<nn> <the example's case, with its figures>` | `<theCase>_<code>_EX_<nn>` |
| several rules at once | `<code>-BR-<nnn>, <code>-BR-<mmm> <what holds>` | `<whatHolds>_<code>_BR_<nnn>_<code>_BR_<mmm>` |
| an operation | `<operationId> <answers what, for which caller>` | `<operationId><Answers><What>` |
| an acceptance criterion | `<story> AC<n> <its Given, When and Then in a few words>`, with the rules it opens with | `<theCase>_<code>_BR_<nnn>` |

Rules on the name:

- Write the identifier exactly as the index has it, qualified by the code; in a method name
  replace each `-` with `_`.
- Use the specification's words for the behaviour, never the class or method under test.
- A parameterised test carries the identifier in its own name, and each case may add its
  figures.
- On an application the display name is the `it` text, and the `describe` names the page or
  component; a state of a screen is `<screen> <state>: <what the user sees>`.
