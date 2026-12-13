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

## Product documentation

A pull request that changes `product/` or `.github/` updates, in the same pull request, the affected pages of the Product documentation (`docs/how-it-works/`) and of the Adoption guide (`docs/adoption/`, once it exists). Pages never repeat a configured value: they link the generated reference page, the ADRs and `GLOSSARY.md`, and every page ends with a Portability section.

## Building the Product

TypeScript on Node.js 24 with type stripping, erasable syntax only (no `enum`, `namespace` or parameter properties; imports end in `.ts`). Every script is a pure core over a snapshot plus a thin executor; tests call the core only (ADR-0017). Before a pull request: `npm run typecheck`, `npm test`, `npm run check`. After a change to `product/agents/`, `product/skills/`, `product/AGENTS.md` or the generator, `npm run generate:gh-aw -- sandbox` (with the `gh-aw` the sandbox environment file pins) and commit what it writes (ADR-0013).
