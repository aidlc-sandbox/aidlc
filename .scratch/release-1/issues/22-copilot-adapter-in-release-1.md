# Copilot adapter in release 1

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 12, 21, 23

## Question

Does release 1 build the Copilot runtime adapter as well as the Claude Code one, and how is it
proven before the move to the corporate environment?

The developer wants the move to the corporate environment, where the product will first be
used with GitHub Copilot, to be as painless as possible. This reopens ADR-0006, which builds
only the Claude Code adapter and keeps the Copilot side as a mapping table.

Decide:

- whether release 1 generates `gh-aw` workflows and `.github/agents/*.agent.md` files from the
  same agent definitions;
- how that adapter is tested in the sandbox, depending on "Copilot in the sandbox at no cost";
- whether both adapters run the same gate loop, or one is only kept compiling;
- what "painless" means concretely, as a checklist of what changes on the move.

The Copilot cloud agent stays out of the design for the reasons in ADR-0006.

## Comments

**2026-11-30, from "Gate loop walking skeleton".**

- The Claude Code adapter already follows `gh-aw`'s shape (ADR-0007): native triggers, an
  agent that only writes files, and a separate step that publishes as the App. Its hand-written
  publish step is what `gh-aw` `safe-outputs` replace.

**2026-11-30, from "Copilot in the sandbox at no cost".**

- At no cost the sandbox can at best run `copilot -p --no-ask-user` in Actions with a Copilot
  Free PAT (unverified), using automatic model selection only. `gh-aw` on Copilot and the
  model mapping can be proven only in the corporate environment, or in the sandbox with a paid
  organization plan.
- `gh-aw` itself can be tried in the sandbox with `engine: claude` ("gh-aw spike").
