# One description of a setting

Map: [Setup assistant map](../map.md)
Type: grilling
Status: open

## Question

Is a setting of the environment described once, or once per use? Today it is written in up to
three places: a step of the Adoption guide or a line of a checklist, a check of the
[Preflight](../../../docs/how-it-works/preflight.md)'s catalog, and, for Jira's configuration
and the repositories' baseline, a script that applies it. An assistant that applies and guides
adds a fourth unless it is built on one of them.

Say first whether it is needed, what it costs for good and what happens without it. Then
decide:

- **The unit.** Whether the assistant's step is the Preflight's check grown a remedy (an
  application through an API, or an instruction for a person), or a list of its own beside the
  catalog, as `jira-site.ts` is today with its `plan` and `apply`.
- **Order.** The catalog has owners but no order, and setup has one: an App exists before its
  key is a secret. Whether steps declare what they wait for.
- **State.** Whether the assistant keeps any, or the live environment read by the Preflight is
  the only state, so that it can be stopped and started again by another owner.
- **What it is called.** "Setup assistant" is a working name: give it and its unit their terms
  in `GLOSSARY.md`, and say whether the decision deserves an ADR.

The answer shapes every later ticket of the map.
