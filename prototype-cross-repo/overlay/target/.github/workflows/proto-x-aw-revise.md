---
description: "PROTOTYPE cross-repository gate loop: gh-aw revision as a workflow_call callee"
on:
  workflow_call:
  roles: [admin]
if: >-
  github.event.review.state == 'changes_requested' &&
  startsWith(github.event.pull_request.title, '[proto-x-aw] ')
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

# DECOY revision prompt (prototype only)

TARGET-DECOY-PROMPT-MARKER: this prompt was loaded from the target repository, not from the
home repository.

Do not change any file. Add one comment that says only: "The gh-aw callee loaded its prompt
from the target repository's base commit (TARGET-DECOY-PROMPT-MARKER)."
