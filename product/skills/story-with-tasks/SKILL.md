---
name: story-with-tasks
description: Break one approved epic into stories, each with Given/When/Then acceptance criteria and one Task per Target, naming the Contract operations it touches.
---

# Stories with Tasks

A **story** is a slice of its epic that one actor of the specification can use or verify on
its own, through every Target it needs. It is never a layer ("the database", "the screen"). Its
**acceptance criteria** are Given/When/Then statements a tester can run, each naming the rules
and examples it proves. A **Task** is the part of the story that lands on one Target: what that
Target does once it is done, and which Contract operations it implements or calls. A story names
Targets and operations, never files, classes, libraries or frameworks: the Code Agent chooses
those from the Standards, and a path would go stale the day the code moves.

In the command below, `<product_scripts>` is `folders.product_scripts` of `work.json`, an
absolute path, and `<epic>` is its `subject`.

## Steps

1. **Read the index and the epic.** Read `docs/specification.index.md`, then the epic file
   under `docs/epics/` and its row in `docs/plan.md`. Done when you have the epic's `covers`
   and know what the epics before and after it deliver.
2. **Read the specification by its lines.** The specification is long; read only these parts,
   each by the lines its index row gives, with your read tool's offset and limit:
   - every section, rule, example and user function in the epic's `covers`;
   - one hop more: for each rule in `covers`, every identifier in its "Cited by" column, which
     is where the specification applies it. Do not follow the citations of those.
   Done when you can say, for each rule of the epic, who acts, on what, and what is observable
   afterwards.
3. **Read the Targets.** Read `docs/repositories.yaml`, then search the Contracts under
   `docs/contracts/` for the operations and events this epic's behaviour needs, and read the
   architecture decisions whose `covers` or `targets` concern it. Done when you know, for each
   behaviour, which Target owns it and which operations carry it.
4. **Slice.** Cut the epic into stories, each ending with something an actor can do or verify.
   Number them `<epic>-S01`, `<epic>-S02`, ... in the order they can be built: Code takes a
   Target's stories by number, so a story uses only what earlier stories deliver. Prefer a few
   stories an owner can approve and a developer can build in one pull request per Target. A rule
   that constrains several stories, such as an access rule, goes into each of them. Done when
   every rule of the epic's `covers` sits in at least one story.
5. **Write the acceptance criteria.** For each story, write numbered Given/When/Then criteria,
   each opening with the rules and examples it proves in bold. Every rule in the story's `covers`
   has at least one criterion; a worked example of the specification becomes a criterion with its
   values. Done when a tester could run each criterion without asking you.
6. **Write the Tasks.** One Task per Target the story changes, numbered `<story>-T1`, `-T2`,
   ... For each, `target` is a Target of the manifest, and `operations` lists every operation it
   touches as `<target>#<operationId>`: for a `service`, the operations and events of its own
   Contract it implements or publishes; for an `app`, the operations of the Contracts it consumes
   that its screens call. Describe what the Target does once the Task is done, in behaviour, on
   the screens and with the terms of the specification. When a story needs an operation that no
   Contract has, report a Gap on that Contract, leave the operation out of `operations` and say
   in the Task what it assumes.
7. **Name the decisions.** In each story's `decisions`, list the architecture decisions its code
   must follow, such as the one that sets the Contract conventions or the one about its actors'
   access.
8. **Mark assumptions.** Wherever the epic, the specification or a Contract is silent or
   ambiguous and a story depends on the answer, choose, mark the assumption in the story and
   keep it for the body's Open questions (Product instructions).
9. **Write.** Write one file per story from [templates/story.md](templates/story.md). The
   template's Clarifications section is written only by an Amendment that answers a gap in the
   specification (Product instructions, "Amendments").
10. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
    passes.
11. **Body.** Write the pull request body file from
    [templates/pull-request.md](templates/pull-request.md).

## Self-check

- The stories check passes. Run it as one command line, from the working tree:
  `node <product_scripts>/stories.ts <epic>`. It prints `ok` when every rule of the epic is in a
  story, the identifiers, `covers` and `decisions` exist, every Task names a Target of the
  manifest and operations of the Contracts that Target owns or consumes, and every body has its
  sections and names no file; it names each problem otherwise.
- Every story ends with something an actor can do or verify, and uses only what earlier stories
  deliver.
- Every rule in a story's `covers` has an acceptance criterion that names it, written as Given,
  when, then.
- Every Task says what its Target does, never how: no file, class, library, framework or
  technology.
- Every identifier you cite is in the specification index, qualified by the code.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- You changed only story files of this epic.
