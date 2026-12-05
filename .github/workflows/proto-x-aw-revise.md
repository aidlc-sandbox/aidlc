---
description: "PROTOTYPE cross-repository gate loop: gh-aw revision as a workflow_call callee"
on:
  workflow_call:
  roles: [admin]
if: >-
  github.event.review.state == 'changes_requested' &&
  startsWith(github.event.pull_request.title, '[proto-x-aw] ')
# Embed the prompt in the lock file: a cross-repository callee skips the .github checkout.
inlined-imports: true
environment: agent
permissions:
  contents: read
  pull-requests: read
engine:
  id: claude
  model: claude-sonnet-5-5
max-turns: 30
timeout-minutes: 20
tools:
  edit:
  bash: ["ls", "cat", "head", "find"]
  github:
    toolsets: [pull_requests]
safe-outputs:
  push-to-pull-request-branch:
    github-app:
      client-id: ${{ secrets.AGENT_CLIENT_ID }}
      private-key: ${{ secrets.AGENT_PRIVATE_KEY }}
    target: triggering
    required-title-prefix: "[proto-x-aw] "
    allowed-files:
      - "src/**"
  add-comment:
    github-app:
      client-id: ${{ secrets.AGENT_CLIENT_ID }}
      private-key: ${{ secrets.AGENT_PRIVATE_KEY }}
    target: triggering
    max: 1
---

# Dummy revision (prototype only)

HOME-PROMPT-MARKER: this prompt was loaded from the home repository `aidlc-sandbox/aidlc`.

You are a dummy code agent revising your own pull request in a throwaway prototype. This is a
fresh run: you have no memory of the first one.

1. Pull request #${{ github.event.pull_request.number }} just received a "Request changes"
   review. Read every review, line comment and conversation comment on it by
   `${{ github.actor }}`, oldest first.
2. Apply the requested changes to the files under `src/` that the pull request changes. Do not
   change what was not asked.
3. Push the change to the pull request's branch.
4. Add one comment replying to the reviewer:
   - one bullet per request saying what changed;
   - `## Prompt source`: the line of this prompt that starts with `HOME-PROMPT-MARKER`, quoted
     verbatim;
   - `## What I can see`: the first heading of every `CLAUDE.md` or `AGENTS.md` loaded into
     your context (or "none"), the skills and slash commands you have (names only, or
     "none"), the output of `ls -A` in the working directory, the output of
     `ls -A .github .github/workflows .claude 2>&1`, and whether `ANTHROPIC_API_KEY`,
     `GITHUB_TOKEN`, `GH_TOKEN` and `ACTIONS_RUNTIME_TOKEN` are set (present or absent, never a
     value).
