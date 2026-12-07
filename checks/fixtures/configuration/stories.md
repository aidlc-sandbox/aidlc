---
name: stories
description: Proposes the stories of one epic, each with its Tasks.
model: sonnet
skills: [story-with-tasks]
tools: [read, edit, search, execute]
commands: [node product/scripts/coverage.ts]
reads: [standards.backend.coding]
writes: ["docs/stories/<epic>-S*-*.md"]
timeout: 30
max_turns: 100
---

The job of a fixture Agent.
