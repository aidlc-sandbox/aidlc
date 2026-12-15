# Sandbox before production map

Label: wayfinder:map

## Destination

Nothing is left to decide about what the sandbox still builds or verifies, at no cost, before
the Product moves to the corporate environment. The map ends with an ordered list of
implementation tickets, each ready for an agent, and with the decision on the `max_turns` tuned
on 2026-12-10. Every Wave 0 item of the [Roadmap](../../docs/roadmap.md#wave-0-before-production)
that stays with the corporate environment says why, once.

## Notes

**Read first:** the [Roadmap](../../docs/roadmap.md) (Wave 0), the
[register of cuts](../release-1/cuts.md), the closed tickets
[Run the Vertical slice](../release-1/issues/74-run-the-vertical-slice.md),
[The Code Agent builds a service inside the Bash sandbox](../release-1/issues/79-code-agent-builds-the-service-inside-the-sandbox.md),
[The `gh-aw` Code Agent's build has no container engine](../release-1/issues/80-gh-aw-code-agent-has-no-container-engine.md),
[An execution ends `success` above its turn limit](../release-1/issues/81-an-execution-ends-above-its-turn-limit.md),
[The Retrospective of the Vertical slice](../evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md),
and the merged Retrospective `docs/retrospective.md` of `aidlc-sandbox/depreciation`
(Improvements DEP-I01 to DEP-I05). Use `GLOSSARY.md`'s terms.

**Skills:** grilling tickets call `grilling` and `domain-modeling`; research tickets call
`research`; task tickets that hand the developer a checklist can use `wizard`.

**This map plans, it does not build.** Each answer decides; the building is a later effort
made of the tickets the last ticket of this map orders.

**Standing preferences**

- **Zero cost.** The Claude subscription, already paid, counts as zero, as do GitHub Free and
  Jira Free. No API credit is bought and no paid plan is started:
  [Spend or not](issues/03-spend-or-not.md) settled it. Check every sign-up for a silent paid
  trial.
- Every answer ends with a **Portability** line.
- A ticket that takes up a Cut says so; its implementation ticket revises the Roadmap and the
  register of cuts in the same pull request.
- All repository content is in English; the company is Northwind Lending. The Product never
  polls.
- **Simple, agnostic, standard.** The Product stays simple, standard and free of any one
  company's setup. What depends on the corporate environment is left to the company, with a
  procedure clear enough for whoever takes it over.

**Ready to hand off** (decided elsewhere, no decision ticket; the last ticket only orders them)

- A security analyzer of workflows (`zizmor`), as the register of cuts says.
- DEP-I01 (refused shell forms in `product/AGENTS.md`), DEP-I04 ("skipped", not "failed") and
  DEP-I05 (the app template's test timeout), as the merged Retrospective of `depreciation` says.
- The Agent record on `gh-aw`, built from ticket 73's run artifacts and verified in the
  acceptance pass, and the Early checks as a procedure of the Adoption guide, as
  [Spend or not](issues/03-spend-or-not.md) says.

## Decisions so far

- [`awf` without an engine](issues/01-awf-without-an-engine.md): partly; `awf` runs alone at no cost, the generated strict profile gives the Agent no container engine, two candidate routes to probe
- [What a small spend would buy](issues/02-what-a-small-spend-would-buy.md): 10–15 USD of API credit settles the four `gh-aw` items; Copilot only for Early check 1 (Pro has no Opus); Early check 2 stays corporate
- [Spend or not](issues/03-spend-or-not.md): nothing is spent; the paid items go to the corporate environment, the Agent record on `gh-aw` is built from ticket 73's logs, the Early checks become a procedure, and a preflight for every environment is a new ticket
- [Early check 10 in the sandbox](issues/04-early-check-10-in-the-sandbox.md): passes; under the ruleset GitHub refuses (422) an approval for a superseded commit, because of `dismiss_stale_reviews_on_push`, and the Proxy reviewer can dismiss its own review (200)
- [Closing the review window](issues/05-closing-the-review-window.md): no dismissal by the Product; the ruleset's stale dismissal closes it, the preflight verifies the parameter, `record` ends green on a 422 for a moved head, a stale Request changes is accepted (fails closed)
- [A dedicated repository for the call from Jira](issues/06-a-dedicated-repository-for-the-call-from-jira.md): not built in the sandbox; the design (a Relay repository with one Stub that wakes `review` through the agent App) is kept ready, built only if Security finds that others than the operators can edit the rule; the Cut becomes an Accepted risk with an Early check
- [Reads of private repositories](issues/07-reads-of-private-repositories.md): the agent App's token narrowed per read in `environment: agent`; a job that runs the Run's code holds no secret (an artifact from a preceding job); `test` reads its environment's pin; a static check; proven by making the Reference repository private for the proof only
- [Recount the slice's model requests](issues/08-recount-the-slices-model-requests.md): in model requests, the most per Agent is planning 17, architecture 43, stories 16, design 35, code-service 115, code-app 130, retrospective 81, all under the old limits of 100 and 200; the highest is 65% of its limit, and `num_turns` ran 1.4 to 2.4 times the requests ([table](assets/08-model-requests-of-the-slice.md))
- [`max_turns`](issues/09-max-turns.md): Code back to 200 and Architecture to 100, the others unchanged; `max_turns` stops a fast loop, the `timeout` slow work; one rule in `measuring.md` retunes both after each corporate Run (2× the most requests, 1.5× the longest duration); no new warning
- [Prettier under the scrub](issues/10-prettier-under-the-scrub.md): fixed in the Devkit: the app template's `.prettierignore` lists the names the CLI's sandbox plants, proven by a probe of the pinned CLI (`npm run lint` and `npm run format` exit 0, a badly formatted file still fails); not in the adapter (Prettier reads no environment variable) nor in the Skill
- [Deployment overlays in the self-check](issues/11-deployment-overlays-in-the-self-check.md): yes, a service's self-check runs `kustomize build` on every overlay and names each failure with its first error line; `kubeconform` stays in `checks / deployment`; `kustomize` is installed into the locked view before the lock on both adapters, from one script that holds the tools' pins; proven by a probe of the pinned CLI
- [Planted cases 4 and 5](issues/12-planted-cases-4-and-5.md): yes, Run DEP grows on the subscription as the sandbox's last work; DEP-E02 to the service's Code up to the DEP-BR-097 story (no app), DEP-E05 to Stories only; case 5 passes only with a Gap; case 4 promotes the reading-list Cut only for a failure of reading
- [Probe `awf` without an engine](issues/14-probe-awf-without-an-engine.md): the allow-list holds at no cost; the socket route and route A (confined: pulls through Squid, no egress) both pass the service's 49 tests; three faults (`~/.m2`, `setup-java`'s `settings.xml`, Temurin's truststore) stop every Java build in the generated `code-service`; the agent reaches the runner's listeners ([record](assets/14-what-each-route-printed.md))
- [The preflight](issues/15-the-preflight.md): the Product's only check of an environment, started by someone, never by a Run; its checks apply only as the environment file configures them; one catalog, four outcomes (`ok`, `fail`, `check by hand`, `not configured`), runnable by id or owner from a command or a `preflight` workflow; it absorbs Early checks 2, 7 and the parameter of 10; a model request proves the engine credential
- [A service's build on `gh-aw`](issues/16-a-services-build-on-gh-aw.md): no engine from the Product on `gh-aw`; the generator fixes the three faults of the Java build (a mount, `overwrite-settings: false`, a real `cacerts`); Early check 3 stays corporate as a procedure with the two probed routes; the runner's listeners are checked by hand and reported upstream; until the company chooses, more red drafts and no lost check
- [Order of the sandbox work](issues/13-order-of-the-sandbox-work.md): fourteen implementation tickets in `.scratch/wave-0-sandbox/issues/`, from `zizmor` and the Agent record on `gh-aw` through the Code fixes, the Preflight, the review window and the private reads, to the Early checks' procedure and the grown Run DEP last; the private reads are proven by `test` and by that Run, with the Reference repository private

## Not yet specified

Nothing. The map is done: the way is clear, and the building continues in
[`.scratch/wave-0-sandbox/issues/`](../wave-0-sandbox/issues/).

## Out of scope

- Waves 1 to 4 and the Unscheduled Cuts: an Accepted risk is signed, not built, before
  production. An Unscheduled Cut comes in only if a sandbox check promotes it.
- What only a paid engine or plan could settle in the sandbox, ruled out by
  [Spend or not](issues/03-spend-or-not.md): Early check 1, Early check 3 on `gh-aw`'s real path,
  the turn count on `gh-aw`, the Agent record on a real `gh-aw` run, and the negative case of the
  private reads.
- The Wave 0 items only the corporate environment can settle: Early checks 2, 4 to 9 and 11;
  a real Maven archetype and scaffolder; the four **sandbox** verifications of the Devkit; the
  Vertical slice on `gh-aw` (the acceptance pass).
- **A setup assistant, for the company and for a developer trying the Product** (the next
  effort, charted as the [Setup assistant map](../setup-assistant/map.md)): a generator of the environment file from a
  questionnaire, scripts that apply what GitHub's and Jira's APIs allow, guided manual steps
  each checked by [The preflight](issues/15-the-preflight.md)'s checks, per-owner checklists for
  the company's segregated administrators, and a minimal trial profile (Claude Code, no Jira, no
  Proxy reviewer, one team), which is a product decision. It starts with a research ticket on
  what the APIs allow (GitHub Apps, fine-grained tokens, Jira Automation rules). Out of scope
  here because it reshapes adoption rather than readying the sandbox for production; only the
  preflight, its verifying core, stays on this map.
- A network allow-list on the Claude Code adapter: the corporate runtime is `gh-aw`, whose
  firewall is the Blocker; the Claude Code adapter stays the sandbox's test bench.
