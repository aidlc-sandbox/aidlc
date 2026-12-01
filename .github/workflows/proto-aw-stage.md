---
# PROTOTYPE: throwaway gh-aw version of the gate loop for "gh-aw spike". Delete me.
description: "PROTOTYPE gh-aw spike: run a dummy stage and propose its artifacts as a pull request"
on:
  workflow_dispatch:
  pull_request:
    types: [closed]
  roles: [admin]
if: >-
  github.event_name == 'workflow_dispatch' ||
  (github.event.pull_request.merged == true &&
   startsWith(github.event.pull_request.title, '[proto-aw] Stage 1'))
environment: agent
permissions:
  contents: read
  pull-requests: read
engine:
  id: claude
  model: claude-sonnet-5-5
max-turns: 30
timeout-minutes: 20
checkout:
  # A merge event would otherwise check out the merged pull request's old branch.
  pull-request: false
  ref: main
  sparse-checkout: |
    prototype-gh-aw
tools:
  edit:
safe-outputs:
  create-pull-request:
    github-app:
      client-id: ${{ secrets.AGENT_CLIENT_ID }}
      private-key: ${{ secrets.AGENT_PRIVATE_KEY }}
    title-prefix: "[proto-aw] "
    draft: false
    allowed-files:
      - "prototype-gh-aw/artifacts/**"
    max: 1
---

# Dummy stage (prototype only)

You are a dummy stage agent in a throwaway prototype of a review loop. Keep everything short.

The triggering event is `${{ github.event_name }}`. If it is `workflow_dispatch`, you are
**stage 1**. If it is `pull_request`, the stage 1 pull request was just merged and you are
**stage 2**.

**Stage 1**

1. Read `prototype-gh-aw/input.md`.
2. Write `prototype-gh-aw/artifacts/stage-1/architecture.md`: at most 15 lines, a dummy
   architecture note for that feature.
3. Write `prototype-gh-aw/artifacts/stage-1/threats.md`: at most 10 lines, dummy threats.
4. Propose them as one pull request titled `Stage 1: dummy artifacts`.

**Stage 2**

1. Read the approved stage 1 files in `prototype-gh-aw/artifacts/stage-1/`.
2. Write `prototype-gh-aw/artifacts/stage-2/plan.md`: at most 10 lines, a dummy delivery plan
   that cites the stage 1 files by path.
3. Write `prototype-gh-aw/artifacts/stage-2/deploy.md`: at most 8 lines, dummy deployment notes.
4. Propose them as one pull request titled `Stage 2: dummy artifacts`.

**The pull request body** has these sections:

- `## Summary`: two lines.
- `## What to check`: two or three bullets for the reviewer.
- `## What I can see`: whether any `CLAUDE.md`, `AGENTS.md`, skills or slash commands were
  loaded into your context (name each, or write "none"); the top-level entries of the working
  directory; and whether each of `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `GH_TOKEN` and
  `ACTIONS_RUNTIME_TOKEN` is set in your environment (write present or absent, never a value).

Change no file outside the stage's folder.
