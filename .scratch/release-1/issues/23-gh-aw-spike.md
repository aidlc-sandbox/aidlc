# gh-aw spike

Map: [Release 1 map](../map.md)
Type: prototype
Status: open
Blocked by: 21

## Question

Can the sandbox run the gate loop as a real GitHub Agentic Workflows (`gh-aw`) workflow, so
that the sandbox adapter and the corporate one differ only in the engine line?

Build a throwaway `gh-aw` version of the walking skeleton's loop: a dispatch starts a dummy
stage, a "Request changes" review starts a revision, and a merge starts the next stage. Pull
requests and pushes go through `safe-outputs` as the App `aidlc-sandbox-agent`. Use it to
answer:

- Does `gh-aw` compile and run under the sandbox's Actions allow-list and SHA pinning?
- Can its secrets live in the `agent` environment?
- Do the actor guard (`on.roles`, `on.bots`) and the protected-files rules fit the loop?
- What does a run cost and how long does it take, compared with the CLI adapter?
- What does it change in ADR-0007?

**Engine.** Choose it from the answer of "Copilot in the sandbox at no cost": `copilot` if it
runs at no cost, otherwise `claude` on the developer's Anthropic API credit. For `claude`:

- use a dedicated key in a Console workspace with a monthly spend limit, with auto-reload
  off;
- the developer stores it as the `ANTHROPIC_API_KEY` secret of the `agent` environment;
- run at most about ten dummy runs.

## Comments

**2026-11-30, from "Gate loop walking skeleton".**

- The CLI adapter's loop and its findings are on `prototype/gate-loop-walking-skeleton`, and
  ADR-0007 records them. `gh-aw` does not accept `CLAUDE_CODE_OAUTH_TOKEN`, only
  `ANTHROPIC_API_KEY` or Anthropic workload identity federation.

**2026-11-30, from "Copilot in the sandbox at no cost".**

- The engine is `claude` on the developer's Anthropic API credit. `gh-aw` on the Copilot
  engine does not work on Copilot Free, and organization Copilot plans are paid.
