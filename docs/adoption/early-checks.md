# Early checks

The questions whose answer could change the Product's design, not only a setting. Read this page
before anything else, and do its checks before the corporate setup is invested in: item 1 of the
[acceptance checklist](README.md#acceptance-checklist). Each check says what to do, when it is
done, and on a failure which fallback or promoted Cut applies and who decides. The
[Roadmap](../roadmap.md#early-checks) says why each one stays with the corporate environment; the
numbers are its own, and 2 and 7 are not Early checks any more.

The order is free. A failure is written into the Roadmap in the same pull request that records
it: a promoted Cut moves to [Wave 0](../roadmap.md#wave-0-before-production), and the check's
mark here changes. The marks are explained in the [guide's README](README.md#the-three-marks).

## Procedure

### 1. The gate loop on Copilot

Run the gate loop of the [proof loop][proof] on `gh-aw` with `engine: copilot`: a proposal, one
"Request changes" that starts a Revision, the merge, and the next Work item started by the merge.
It is the first half of the acceptance pass ([Runtime](runtime.md), step 5), done first, with
only the setup an Agent needs to open a pull request.

- **Done when:** the loop's three executions publish as they did with `engine: claude`.
- **If it fails:** a fault of the adapter is fixed in the adapter, as the proof loop's were. If
  `gh-aw` cannot run the loop on Copilot at all, the Cut "The `copilot -p` fallback proven with a
  Copilot Free token" is promoted to Wave 0. The Product steward decides, with DevOps.
- **Unverified.** The proof loop ran this loop with `engine: claude` only.

### 3. A container engine for a service's build

On `gh-aw` the Product gives a service's Code Agent no container engine, so it cannot run the
tests that start containers (Quarkus Dev Services) in its own run
([Agents and Runtimes](../how-it-works/agents-and-runtimes.md#a-services-build-on-gh-aw)). Two
routes were probed in the sandbox, each recorded with what it printed in
[What each route printed][routes]:

- **The socket route:** the runner's rootless Podman, its socket mounted into the Agent's
  sandbox. Simple, but its image pulls and its containers' traffic pass no allow-list and leave
  no log, and it works only because the Agent reaches the runner's listeners through the
  firewall network's gateway.
- **Route A confined:** a rootless Podman in a peer container on the runner's Docker, its pulls
  through the firewall's proxy and no egress for its containers. It keeps the allow-list, at the
  price of the runner's unprivileged user-namespace restriction lifted, seccomp and AppArmor
  unconfined on the peer, Testcontainers' Ryuk off, and an internal field of `gh-aw`'s
  frontmatter.

The check:

1. **Where do the runners run?** GitHub-hosted, self-hosted, or inside a cluster, and whether
   their network already filters egress.
2. **Choose the route.** The socket route where the runners' network already filters egress;
   route A confined where it does not. The company's Security decides, with whoever owns the
   runners.
3. **Probe the chosen route again on a corporate runner,** from its recipe, then add it to the
   generator of `code-service`'s workflow through a pull request of the home repository.
4. **A self-hosted runner's home and Java.** The generated `code-service` mounts the `~/.m2` of
   `/home/runner` and replaces Java's `cacerts` link with a copy of its target: check both
   against the runner.
5. **By hand:** no runner listener on a non-loopback address that the Agent must not reach.
   Every such listener answers the Agent through the firewall network's gateway, with no proxy
   and no log.

- **Done when:** a Code execution of a service on `gh-aw` runs `./mvnw verify` to the end.
- **Until the company chooses:** more red drafts and more Revisions, since the Code Agent cannot
  verify its change before the draft. No check is lost: the Target's required checks run
  `./mvnw verify` on every pull request, whatever the adapter.
- **If it fails:** neither route is accepted, and the cost above stays. No Cut is promoted.
  Security decides, with whoever owns the runners.
- **Corporate only.**

### 4. Machine accounts and fine-grained tokens

Ask the company's identity management and Security whether its policy allows GitHub accounts
that are not people, and fine-grained personal access tokens approved by the organization. The
Product needs one Proxy reviewer per Role decided from Jira, and the Copilot token's account
([Prerequisites](prerequisites.md), step 4). Under Enterprise Managed Users such an account must
come from the identity provider.

- **Done when:** the policy allows these accounts, and the organization allows fine-grained
  tokens with its approval.
- **If it fails:** with no machine accounts, the gate App of
  [ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)
  replaces the Proxy reviewer: a change to the generator of CODEOWNERS and rulesets and to the
  job that records a decision, built before production. With no personal tokens, the Cut
  "Copilot billed to the organization with no personal token" is promoted to Wave 0. Security
  decides, with identity management.
- **Unverified.**

### 5. A paid seat per Proxy reviewer

Ask the company's licensing for one GitHub Enterprise seat per Proxy reviewer: one per Role whose
holders decide from Jira ([Prerequisites](prerequisites.md), step 2).

- **Done when:** the seats are granted.
- **If it fails:** the gate App of ADR-0014 needs no seat, as in check 4. Or the Role's holders
  decide on GitHub with seats of their own, and no Role decides from Jira. Licensing decides, with
  the Product steward.
- **Corporate only.**

### 6. Jira's call to GitHub and its quota

Ask the Jira administrator and Security whether the company's Jira policy allows an Automation
rule's "Send web request" to `https://api.github.com`, and check the plan's monthly Automation
quota against two steps per Jira decision ([Prerequisites](prerequisites.md), step 3;
[Jira](jira.md), step 7).

- **Done when:** the call is allowed, and the quota covers the estimate.
- **If it fails:** with the call refused, the holders decide on GitHub, with seats of their own
  in their Role's team, and the rule is not made; the Jira mirror still works. With too small a
  quota, a larger plan, or fewer Roles deciding from Jira. Security decides the call, with the
  Jira administrator; licensing decides the plan.
- **Corporate only.**

### 8. The company's rules for repositories

Ask the Architect and DevOps for the company's rules on three points, against what the Product
does ([ADR-0008](../adr/0008-runs-live-outside-the-home-repository.md)):

- **one repository per microservice or not:** the Product creates one Target per microservice
  and per frontend application;
- **the artifact registry:** where builds take their dependencies and publish;
- **how repositories are created:** the Product creates them itself, under its provisioning App.

- **Done when:** each rule is known, and either matches the Product or is written as a change.
- **If it fails:** another topology, such as one repository per Bounded context, is a change of
  design and a new ADR. Repositories that only the company's own process may create promote the
  Cut "Extending an existing target repository" to Wave 0. A registry is a setting: the Devkit's
  build settings and the runners' mirrors ([Prerequisites](prerequisites.md), step 8). The
  Architect decides, with DevOps.
- **Corporate only.**

### 9. The first real specification

Prepare the first real specification as [Operating a Run](operating-a-run.md), step 1, says, and
measure it against the context window of the model the Planning Agent names.

- **Done when:** the index script writes the index with no line breaking the format contract,
  and the specification fits in that context window with room for the Agent's Skill and
  Reference material.
- **If it fails:** a specification that does not conform promotes the Cut "An agent that
  normalises a specification to the format contract", unless its owner rewrites it to the
  contract; one that does not fit promotes the Cut "A specification larger than a context
  window". The Product steward decides, with the Functional Expert who owns the specification.
- **Unverified.** The slice's synthetic specification passed the same script ([slice][slice]).

### 10. GitHub's refusal of a stale approval

On a pull request of a corporate Run repository, under its derived ruleset, whose head has moved
past a commit, repeat the two calls of [Early check 10 in the sandbox][t04] with the Proxy
reviewer's review token:

1. an approval of the superseded commit:
   `POST /repos/{owner}/{repo}/pulls/{n}/reviews` with `event: APPROVE` and that `commit_id`;
2. a dismissal of its own approval of the head:
   `PUT /repos/{owner}/{repo}/pulls/{n}/reviews/{id}/dismissals` with `event: DISMISS`.

- **Done when:** the first call answers 422 and records no review, and the second answers 200
  with the review dismissed.
- **If it fails:** an approval of a superseded commit that is accepted reopens the window between
  the last check and the Proxy reviewer's review. First find what differs from the sandbox: a
  ruleset of the organization, or a dismissal restriction that leaves the Proxy reviewer out.
  If the company keeps it, the Cut "Closing the window between the last check and the Proxy
  reviewer's review" is taken up again as a dismissal by the Product of an approval whose commit
  is not the head, which the second call shows possible. Security decides.
- **Unverified** in the corporate environment. Both calls answered as above in the sandbox on
  2026-12-11 ([Early check 10 in the sandbox][t04]); the first corporate Run repeats them.

### 11. Legal review of the Skills' provenance

Have the company's legal counsel review [`PROVENANCE.md`](../../product/skills/PROVENANCE.md),
the sources each Skill was written from with their licences, and the licence notices.

- **Done when:** legal counsel accepts the file and the notices.
- **If it fails:** the Skill is rewritten without the refused source, or the notice asked for is
  added. Legal counsel decides; the Product steward makes the change.
- **Corporate only.**

### 12. Who can edit the Automation rule

Ask Security, with the Jira administrator, who can edit the Automation rule in the company's Jira
([Jira](jira.md), step 5). Whoever can edit it holds the Proxy reviewer's dispatch token, which
can cancel, re-run and delete runs, delete logs, artifacts and caches, disable workflows and
change the OIDC subject template of the home repository. It cannot approve as a Role.

- **Done when:** Security has named every account that can edit the rule.
- **If it fails:** if accounts other than the Product's operators can, the Cut "A dedicated
  repository for the workflow that receives the call from Jira" is promoted to Wave 0, and its
  Relay design ([the decision][relay]) is built before the first Run. If only the operators can,
  Security signs the Roadmap's [Accepted risk](../roadmap.md#accepted-risks). Security decides.
- **Corporate only.**

## Portability

This page is about the corporate environment only. Each check asks the company something the
sandbox could not answer; once all are done, the Roadmap's revision after the first corporate
Run removes them.

[proof]: ../../.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md
[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[routes]: ../../.scratch/sandbox-before-production/assets/14-what-each-route-printed.md
[t04]: ../../.scratch/sandbox-before-production/issues/04-early-check-10-in-the-sandbox.md
[relay]: ../../.scratch/sandbox-before-production/issues/06-a-dedicated-repository-for-the-call-from-jira.md
