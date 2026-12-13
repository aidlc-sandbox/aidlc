---
name: code-service
description: Implement one story's Tasks on a service Target, test-first, inside the skeleton provisioning committed, then review the change against the Standards and the story before writing the pull request body.
---

# Code on a service

The story says **what** the service must do; the Standards and the Devkit say **how** code is
written here. You add the story's behaviour to a service that already builds: provisioning
created it from the Devkit's template, and earlier stories may have added to it. Its Contract
copies are already in line with the approved Contracts, and you never change them. A rule of a
Standard is never weakened to make the build pass: if the build fails, the code is wrong.

In the commands below, `<product_scripts>` is `folders.product_scripts` of `work.json`, an
absolute path, `<work.json>` is the absolute path of `work.json` itself (in `input/` of your
view), and `<delivery>` is `delivery.folder`. Every path under `docs/` below is in `<delivery>`.

## Steps

1. **Read the story.** Read `work.json`, then the story file under `docs/stories/` whose `id` is
   its `subject`. Note its `covers`, its `decisions`, its acceptance criteria and its Tasks
   listed in `tasks`, with the operations each one names. Done when you can list, for each
   Task, the operations of this Target it implements or publishes.
2. **Read the specification by its lines.** Read `docs/specification.index.md`, then only
   these parts of `docs/specification.md`, each by the lines its index row gives, with your
   read tool's offset and limit:
   - every section, rule, example and user function in the story's `covers`;
   - one hop more: for each rule in `covers`, every identifier in its "Cited by" column. Do not
     follow the citations of those.
   Done when you know, for each rule, what is observable when it holds and when it is broken,
   and the figures of each worked example.
3. **Read the decisions and the Standards.** Read the decisions the story names in `docs/adr/`,
   then `standards/index.yaml` and every backend Standard of your Reference material. Keep the
   rule identifiers the decisions cite. Done when you know which rules govern the layers,
   errors, events, persistence, tests and configuration you will touch.
4. **Read the Contract copies and the Devkit.** In the working tree, read the operations of the
   Tasks in `src/main/contracts/openapi.yaml` and `asyncapi.yaml`, with their schemas and
   response codes. Then read the Devkit: `devkit/index.yaml`, the service template's README and
   the example of each layer you will write, and the public types of the two libraries. Read the
   `integration.md` of a Catalog entry in your view only when the story needs it. Done when you
   know which classes of which layer each Task needs, following the template's example.
5. **Read the service.** Search the working tree for what earlier stories built that this story
   extends. Reuse it; change it only where this story's rules change its behaviour.
6. **Write test-first.** Follow your Skill `test-first`, one acceptance criterion or one
   operation at a time, until every Task's operations and every rule and example of `covers`
   are built and tested. Where the story needs another system:
   - a Catalog entry in your view: replace it in tests as its `integration.md` and the
     Standards on testing against other services say, from its payload examples;
   - a Catalog entry outside your view, or one the accepted decisions do not reuse for this
     Target: report a Gap on the decision that should reuse it, and build only what does not
     need it.
   Change `deploy/` only when the story changes the service's configuration, and `pom.xml` only
   to add what the Standards allow.
7. **Build.** Run `./mvnw -B -ntp verify` from the working tree, as one command line. Fix and run
   it again until it passes. When the formatter check fails, run `./mvnw -B -ntp spotless:apply`
   and build again. When the tests that need containers cannot start them, say so in the body
   under "What is proposed", with the error's first line, and keep every unit test green: the
   Target's checks build again on the pull request.
8. **Mark assumptions.** Wherever the story, the specification or a Contract is silent or
   ambiguous and the code depends on the answer, choose, mark the assumption in a comment on
   the line it concerns as `Assumption Q<n>: <what, and why>`, and keep it for the body's Open
   questions (Product instructions).
9. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
   passes.
10. **Self-review.** Read your whole change once more, on two axes, and fix what you find:
    - **Standards:** each rule of the backend Standards that your change touches holds, the
      ones no check runs above all: amounts and rounding, the injected clock, immutable domain
      objects, layer boundaries, error codes, idempotent consumers, logging and metrics,
      security of each operation, complexity, and a change under the size a Standard sets for
      a pull request;
    - **Spec:** every acceptance criterion of the story is met by code and proved by a test,
      every Task's operations are served or published as the Contract says, and nothing beyond
      the story was built.
    Keep what you could not fix as an Open question.
11. **Body.** Write the pull request body file from
    [templates/pull-request.md](templates/pull-request.md).

## Self-check

- `./mvnw -B -ntp verify` passes in your run, or the body says which tests could not start their
  containers and why.
- The Contract, rule-test and deployment checks pass. Run them as one command line, from the
  working tree: `node <product_scripts>/target-checks.ts self-check <work.json>`. It prints a line
  starting with `ok` for each check when the Contract copies equal the approved Contracts, every
  rule and example of the code stories has a test that names it, and every overlay under
  `deploy/overlays/` builds with `kustomize build`; it names each problem otherwise, a failing
  overlay with the first line of its error.
- Every rule in `covers`, and every example of a section in `covers`, has a test whose method
  name or display name carries its qualified identifier, such as `DEP-BR-036` or `DEP_BR_036`.
  A comment does not count.
- Every OpenAPI operation of the Tasks is served with its `operationId` as the Contract gives
  it, and every AsyncAPI operation is published or consumed on the Contract's channel.
- No REST client or topic calls a system that is not this service's own or an approved Catalog
  entry in your view.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- You changed only paths of `writes`: no Contract copy, no workflow and no agent configuration.
