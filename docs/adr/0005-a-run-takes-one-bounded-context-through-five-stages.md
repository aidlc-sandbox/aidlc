# A run takes one bounded context through five stages, contract first

The legacy system is decomposed upstream into bounded contexts that people approve, so the
product never decides where a context begins or ends: one run takes the functional
specification of one bounded context to approved code. The stages are Planning, Architecture,
Stories, Design and Code, in that order. Architecture comes before Stories, although the
brief's traceability chain lists architecture decisions after stories, because a story must
name the targets (microservices or frontend applications) its tasks change, and those do not
exist until Architecture decides them. Architecture also proposes the contract of every
microservice it creates or extends, so that work depending on that microservice (its frontend,
and other runs) can start before its code exists.

## Considered options

- **Stories before Architecture:** stories stay free of technology, but tasks cannot name a
  target and the Code stage does not know what to build or where.
- **One code pull request per story across all its targets:** fewer gates, but backend work
  waits on the Design gate, one agent loads the standards of two stacks, and one pull request
  holds two targets at once. Rejected for one code pull request per story and per target.
- **Contract written together with the code:** nothing is frozen early, but the frontend and
  other runs wait until backend code is approved.

## Consequences

- A contract is frozen before stories exist. A gap found downstream is reported, never fixed
  in place, and its correction passes the Architecture gate again.
- Every code pull request changes one target, so work is sequential only among pull requests
  on the same target. Everything else may run in parallel.
- Design applies only to epics with a user interface and is approved by a sixth role, UI/UX.
  Release 1 builds neither Design nor frontend code.
