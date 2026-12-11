# A dedicated repository for the call from Jira

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved

## Question

What does the dedicated repository for the workflow that Jira's Automation rule calls hold,
and how is it proven in the sandbox? The register of cuts: a repository holding only a stub
that calls `review`, with the `gate` and `jira` secrets in its own environments and the
rule's token scoped to it, so that the token can no longer cancel runs or disable workflows of
the home repository. Decide its name and baseline, what moves from the home repository, the
change to the Jira rule on the Free site, and the pages and ADRs it amends (ADR-0014,
[Jira approval path and trust](../../release-1/issues/33-jira-approval-path-and-trust.md)).

## Answer

**The dedicated repository is not built in the sandbox. Its design is decided here and kept
ready; it is built only if the company's Security asks for it, once it has answered one
question: who can edit the Automation rule in the company's Jira.** Decided with the developer
on 2026-12-11.

**Why it is not built now**

- The risk does not exist in the sandbox: only the developer can edit the rule.
- In the company it exists only if people other than the Product's operators can edit the rule.
  Only the company knows that.
- What the token held in Jira can do in the home repository is sabotage by an insider, traced in
  the rule's audit log: cancel, re-run and delete runs, delete logs, artifacts and caches,
  disable workflows, change the OIDC subject template. It cannot approve as a Role (the eight
  checks of `record` stand), and a re-run by the machine account is refused by the guards, which
  read `triggering_actor`.
- Its cost stays for ever: a fifth kind of repository, one more hop that can fail, more setup
  steps in every environment, the agent App's key in one more place.
- If Security asks for it, the corporate move waits for one implementation ticket. Built and
  not needed, the complexity would stay.

**The design, ready** (Q1 to Q3 answered by the developer; Q4 to Q7 are the recommendation,
accepted as the ready design and confirmed again if it is built)

- **A relay, not a call to `review`.** The register of cuts wrote a stub that *calls* `review`
  with the `gate` and `jira` secrets in its own environments. Dropped: a called workflow runs in
  its caller's context, so the repository would need `jira`, `gate` and also `agent` (the `read`
  job mints the agent App's token); pull request events would still land in the home repository,
  so the credential that approves would live in two repositories, against ADR-0015; and the
  queue per pull request is a concurrency group, which GitHub's documentation scopes "in the
  repository", so two repositories running `review` would most likely not queue behind each
  other (implied, not stated). Moving the whole of `review` would fix both and re-route every
  Stub's dispatch for no gain against the risk.
- **What it holds.** One Stub and a README. The Stub is woken by the rule's `workflow_dispatch`
  with the issue key and calls, at `main`, a new reusable workflow of the home repository: a
  `guard` job with no secret (the logins admitted: the Proxy reviewers and the operator; the
  shape of the issue key) and a `dispatch` job in the repository's own `agent` environment. The
  Stub comes from a skeleton in `product/skeletons/`.
- **How it wakes the home repository.** A `repository_dispatch` of type `review` carrying the
  issue key alone, sent with the agent App's token minted for the home repository only, as the
  `dispatch` job of every Run repository does. No new token to rotate. The `guard` of `review`
  stops admitting the Proxy reviewers for a `workflow_dispatch` (the operator's stays) and
  accepts a repository dispatch that names an issue key. `aidlc-proxy-reviewer` loses write on
  the home repository and holds it on the dedicated repository only, where a dispatch needs it.
- **What the token held in Jira can still do.** Actions write on a repository that holds one
  Stub: start it, cancel it, disable it. That denies the path from Jira, which whoever edits the
  rule can do anyway.
- **Name.** A fifth kind of repository in the glossary, **Relay repository**; `jira-relay` in
  the sandbox; a value `relay_repository` of the environment file, next to
  `reference_repository`. The glossary's **Stub** widens to it. _Avoid_: gateway, inbox.
- **Creation and cutover.** By hand, once per environment, from the setup checklist; no script
  here (the setup assistant's matter). One sitting, no coexistence: the rule is pointed at the
  Relay repository with a new token scoped to it, and the old token is revoked.
- **ADR and pages.** A new ADR-0019 takes up the option ADR-0015 rejected "for speed" and amends
  where the call lands, what the token held in Jira is scoped to, and the machine account's
  write on the home repository; ADR-0015 gets its "amended by" status only; ADR-0014 does not
  change. With the code, in one pull request: `GLOSSARY.md`, `docs/how-it-works/jira.md` and
  `repositories.md`, the generated reference page, `docs/adoption/jira.md` (steps 4 and 5),
  `prerequisites.md` (Tokens), `github.md`, `jira-checklist.md` and `setup-checklist.md`.
- **Left for the ticket that builds it:** the Relay repository's baseline (a column of the
  baseline in `product.yaml`, an `agent` environment that admits `main` only, no team, the
  machine account's write) and the proof in the sandbox. A sketch of the proof: the new token
  answers 403 or 404 on the home repository's Actions endpoints; the old token answers 401; a
  transition in Jira starts the Stub and then a `review` run whose actor is the agent App; the
  first Run after it confirms a Jira decision end to end. No pull request of a Run is open in the
  sandbox today.

**What the last ticket orders** (documentation only, no code)

- The Roadmap: a new Early check, "who can edit the Automation rule in the company's Jira"; the
  Cut moves from the Blockers to build to the Accepted risks, signed by Security, with the
  mitigation "only the Product's operators can edit the rule; the rule's audit log", and the
  promotion "promoted to Wave 0 if the Early check finds other editors". The Promotion paragraph
  and the counts change with it.
- The register of cuts: the row's remedy becomes the relay above, with a link here.
- The Adoption guide: the question to Security, where the rule is made (`docs/adoption/jira.md`,
  step 5).

**The repositories of a Run stay as they are.** Asked in this session: the Stubs and
provisioning are a file and a workflow, not repositories; folding the Delivery repository into
the home repository would leave both in place for the Targets and would let Agents write where
the Product and its secrets live (ADR-0008). A single repository for a Run's Artifacts and code
is the trial profile of the setup assistant, already in the map's Out of scope.

**Does not take up the Cut:** "A dedicated repository for the workflow that receives the call
from Jira" stays a Cut, with a new level and a sharper remedy.

**Portability:** the design uses only what a Run repository's Stub already uses (a reusable
workflow called at `main`, an `agent` environment, a repository dispatch by the agent App), so
it ports wherever the Stubs do. The need for it is the environment's: it follows from who
administers the Jira project, not from the Product.
