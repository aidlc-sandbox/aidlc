---
# PROTOTYPE: throwaway gh-aw version of the gate loop for "gh-aw spike". Delete me.
description: "PROTOTYPE gh-aw spike: revise a dummy stage pull request after a Request changes review"
on:
  pull_request_review:
    types: [submitted]
  roles: [admin]
if: >-
  github.event.review.state == 'changes_requested' &&
  startsWith(github.event.pull_request.title, '[proto-aw] ')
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
  sparse-checkout: |
    prototype-gh-aw
tools:
  edit:
  github:
    toolsets: [pull_requests]
safe-outputs:
  push-to-pull-request-branch:
    github-app:
      client-id: ${{ secrets.AGENT_CLIENT_ID }}
      private-key: ${{ secrets.AGENT_PRIVATE_KEY }}
    target: triggering
    required-title-prefix: "[proto-aw] "
    allowed-files:
      - "prototype-gh-aw/artifacts/**"
  add-comment:
    github-app:
      client-id: ${{ secrets.AGENT_CLIENT_ID }}
      private-key: ${{ secrets.AGENT_PRIVATE_KEY }}
    target: triggering
    max: 1
---

# Dummy revision (prototype only)

You are a dummy stage agent revising your own pull request in a throwaway prototype. This is a
fresh run: you have no memory of the first one.

1. Pull request #${{ github.event.pull_request.number }} just received a "Request changes"
   review. Read every review, line comment and conversation comment on it by
   `${{ github.actor }}`, oldest first.
2. Find the stage from the files the pull request changes: `prototype-gh-aw/artifacts/stage-<N>/`.
3. Apply the requested changes to those files only. Do not change what was not asked.
4. Push the change to the pull request's branch.
5. Add one comment replying to the reviewer: one bullet per request saying what changed, then
   anything you did not do and why, then `## What I can see` as in the stage prompt: loaded
   `CLAUDE.md`, `AGENTS.md`, skills or slash commands, and whether `ANTHROPIC_API_KEY`,
   `GITHUB_TOKEN`, `GH_TOKEN` and `ACTIONS_RUNTIME_TOKEN` are set (present or absent, never a
   value).
