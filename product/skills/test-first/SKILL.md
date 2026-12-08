---
name: test-first
description: Build behaviour one failing test at a time, at the seams the Contract and the story's acceptance criteria give, with each test named after the rule or example it proves.
---

# Test first

You build behaviour in vertical slices: one test that fails, then the least code that makes it
pass, then the next test. Each test is a slice of behaviour seen at a **seam**, the public
boundary where it can be observed without reaching inside. Here the seams are given and nobody
needs to confirm them:

- each **operation** of the Contract that a Task names: what a caller sends and receives, or the
  event a consumer receives or a producer sends;
- each **acceptance criterion** of the story, and each **rule** and worked **example** it
  proves: what the domain decides for given facts;
- on an application, each **state** and **interaction** of a screen the Design draws: what the
  user sees for given data, and what a user's action sends and shows.

A good test reads like the rule it proves and survives any refactoring that keeps the
behaviour. Its expected values come from an independent source: the figures of a worked example,
the values of an acceptance criterion, the Contract's schema. A test that recomputes its
expectation the way the code does passes by construction and proves nothing.

## Steps

1. **List the seams.** From the story's acceptance criteria and its Tasks' operations, write the
   list of slices to build, each with the seam it is tested at and the identifiers it proves.
   On a service, a rule decided by the domain is tested without the framework; an operation, a
   topic and a repository through the running application, as the Standards on tests say. On an
   application, a screen is rendered as the user meets it, found by role, label and text, with
   its calls answered at the HTTP boundary, as the Devkit's example does. Done when every rule
   and example in `covers`, every operation of the Tasks and, on an application, every state of
   the story's screens has a slice.
2. **Red.** Write one test for the next slice, named after what it proves, with the qualified
   identifiers in its name (template below). Run only that test, and
   see it fail for the reason you expect: a missing behaviour, not a compile error elsewhere.
3. **Green.** Write the least code that makes it pass, in the layer the Standards and the
   template put it. Run the test again until it passes, then the tests of its file.
4. **Next.** Take the next slice. Do not write tests ahead of the code or code ahead of a test.
5. **Whole build.** When every slice is green, run the whole build, which runs every test, the
   coverage gate and the formatter. Add a test only for behaviour the slices left untested, never
   to reach a coverage figure with assertions that prove nothing.

Write each test from [templates/test-names.md](templates/test-names.md).

## Rules on tests and doubles

- Test through the seam: never a private method, never an internal collaborator replaced by a
  double, never a check through a side door, such as reading a table instead of calling the
  operation.
- Replace only what the code does not own: another service, by a stub built from its
  integration specification and its payload examples; a broker or a database, by the
  containers or in-memory connectors the Standards name; on an application, the backend, by
  answering its calls at the HTTP boundary from the Contract's schema. The time of day comes
  from the injected clock, set by the test.
- One behaviour per test. A worked example of the specification is one test with its exact
  figures.
- Tests do not depend on each other's order, on the time of day or on a network outside the
  runner.

## Self-check

- On a service, every rule and example in the story's `covers` is named by at least one test,
  qualified by the code; on an application, every one that a screen decides or shows itself.
- Every operation of the Tasks has a test through the running application or, on an
  application, through the screen that calls it.
- Every expected value in a test comes from the specification, the story or the Contract, never
  from the code under test.
- No test replaces a class the Target owns.
- The whole build passes.
