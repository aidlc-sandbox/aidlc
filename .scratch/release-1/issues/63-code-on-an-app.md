# 63: Code on an app

**What to build:** the frontend counterpart of ticket 62. When a story's Target is an `app`, its queue is free and the epic's Design is on `main`, the `code-app` Agent works test-first on `aidlc/code/<story>` in the application repository. It reads the frontend Standards and Devkit, the index and the story's `covers` plus one hop, and the design proposal's Markdown and mocks; it uses the typed client generated from its Contract copy. The frontend queue stops at the first story whose epic has no approved Design, while the backend code of the same story does not wait. See the spec, user stories 16–17, 80–82; sections "Code stage quality bar", "Agent definitions and Skills".

**Blocked by:** 60, 62

**Status:** ready-for-agent

- [ ] `code-app` definition (`sonnet`, `medium`, 60 minutes, 200 turns) and the `code-app` Skill, sharing `test-first`
- [ ] With the Design merged, the evaluation starts the app code Work item; the service code of the same story starts without waiting for Design
- [ ] The draft goes ready when the Devkit's checks (lint, design-system rules, Jest at 80 %, `jest-axe`) and the product's contract-copy check are green
- [ ] Components are only the design system's `ds-` wrappers
