# Northwind AI-SDLC

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## A public repository

Everything in the repository is written in English, whatever language the session is held in: files, commit messages, pull requests, tickets. The company the Product is built for is the fictional Northwind Lending: the repository names no real employer or customer, no person's e-mail address and no path on a developer's machine.

## Development process

How a session of an agent builds this repository. One developer plays every Role in the sandbox and delegates the routine to the agent.

- **Opening line.** A session's first output names the model and the effort its work needs: Opus 5.5 by default, Fable 5.2 for a grilling on platform or architecture. When the session runs on another model, it ends its turn there, so the developer switches first. Every subagent gets an explicit model, the cheapest that does its job.
- **One ticket per session**: the lowest-numbered one whose blockers are all resolved. A `ready-for-human` ticket is the developer's: say what they have to do.
- **Is it needed?** Before designing what a ticket takes for granted (a new mechanism, a new repository, a Cut taken up), say in plain words what it is for, what it costs for good and what happens without it. "Design ready, not built" is a valid outcome.
- **Analysis before choice.** Asked for pros and cons, write them and a recommendation in the conversation; a selection dialog comes after, if a choice is still open.
- **The sandbox spends nothing.** Free plans only; after a sign-up, check the plan that was actually created.
- **Autonomy in the sandbox.** Run its set-up yourself: repositories, secrets, rulesets, dispatches. An action on a Run's repositories (a comment, a review, a dispatch) is asked first, naming the gesture. A step only a person can do goes to the developer as a bare instruction, one per message. The sandbox accounts' credentials are in the git-ignored `.env`, and their values stay out of every output.
- **Ending a ticket.** Work on a branch, open the pull request and merge it yourself once `test` is green; a change to the home workflows first passes the trial of [what is not tested](docs/how-it-works/testing.md#what-is-not-tested-here). Then set the ticket to `Status: resolved`, with a `## Comments` note of what was verified live and what was not.
- **Ending a session.** The last output is the next session's prompt in one code block, a skill command alone (`/implement <ticket>`; `/wayfinder <map>` when no ticket is ready), under one line naming its model and effort.
- **Rules live here.** A rule that should outlast the session is written in this file or the page it points to, where every machine and every fork reads it, never in the assistant's private memory.

## Product documentation

A pull request that changes `product/` or `.github/` updates, in the same pull request, the affected pages of the Product documentation (`docs/how-it-works/`) and of the Adoption guide (`docs/adoption/`, once it exists). Pages never repeat a configured value: they link the generated reference page, the ADRs and `GLOSSARY.md`, and every page ends with a Portability section.

## Building the Product

TypeScript on Node.js 24 with type stripping, erasable syntax only (no `enum`, `namespace` or parameter properties; imports end in `.ts`). Every script is a pure core over a snapshot plus a thin executor; tests call the core only (ADR-0017). Before a pull request: `npm run typecheck`, `npm test`, `npm run check`. After a change to `product/agents/`, `product/skills/`, `product/AGENTS.md` or the generator, `npm run generate:gh-aw -- sandbox` (with the `gh-aw` the sandbox environment file pins) and commit what it writes (ADR-0013).
