# Cross-repository gate loop

Map: [Release 1 map](../map.md)
Type: prototype
Status: claimed

## Question

Does the gate loop of ADR-0008 really work across repositories, with the product in the home
repository and the pull requests elsewhere?

ADR-0008 rests on mechanics that "Home repository and target repositories" inferred from
documentation and never ran. Build a throwaway loop on two public repositories of
`aidlc-sandbox` that stand in for a delivery repository and a target repository, with dummy
stages as in "Gate loop walking skeleton", and answer:

**The CLI adapter, at no cost**

- A stub in the delivery repository calls a reusable workflow of the home repository. Is the
  `agent` environment it names the caller's? Are `github.actor` and `github.triggering_actor`
  the developer on a dispatch, a "Request changes" review and a merge?
- Does the callee read prompts from `main` of the home repository, and does the agent see no
  dev tooling?
- Can a run in the delivery repository open a pull request in the target repository as the
  agent App, and does a review there start a revision through the target's own stub?
- Does a merge in the target repository find its delivery repository and start the next step?

**Provisioning**

- Create the provisioning App (Repository creation, Administration, Environments and Workflows
  write, Members read) and have the organization owner approve it. This part is a checklist
  for the developer.
- From a `provisioning` environment of the home repository: create a repository with
  `POST /orgs/{org}/repos`, push a first commit that holds workflow files, give teams access,
  create the ruleset with `required_reviewers` rules and a required check, create the `agent`
  environment and write its secrets. Which permissions were really needed?
- Does the agent App, installed on all repositories, reach the new repository at once? Can one
  App add a repository to another App's installation, or is "all repositories" the only way?
- Does a `repository_dispatch` sent from the delivery repository on `push` to `main` start the
  provisioning workflow, and what does it report as actor?

**`gh-aw`, on API credit**

- Run the review-triggered revision as a `gh-aw` workflow with `on: workflow_call` in the home
  repository, called from the target's stub. Does it load prompts and `.github` from the home
  repository or from the caller's base commit? Does the home repository's root `CLAUDE.md`
  reach the agent job?
- If it fails as a callee, confirm the fallback: the compiled workflow copied into the target.

The promotional API credit expires on 2026-12-08 and the key on 2026-12-14 ("gh-aw spike"), so
run the `gh-aw` part first. At most about ten `gh-aw` runs. Delete the throwaway repositories
afterwards and archive the workflows on a `prototype/` branch.

If a mechanic fails, say what changes in ADR-0008.

## Comments

**2026-12-02, from "Artifact layout, ownership and traceability".**

- The shape to prove is in that ticket's answer: stubs calling reusable workflows, provisioning
  only in the home repository, both Apps on all repositories, secrets written by provisioning.
- The research's ten unverified points are listed in the answer of "Home repository and target
  repositories"; this ticket covers points 1 to 5.
