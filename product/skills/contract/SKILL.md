---
name: contract
description: Write a microservice's Contract, its operations as OpenAPI 3.1 and its events as AsyncAPI 3.0, so that other Targets build against it before its code exists.
---

# Contract

A **Contract** is the boundary of one `service`: every operation another Target or a user
calls, in `docs/contracts/<target>/openapi.yaml`, and every event it publishes or consumes, in
`docs/contracts/<target>/asyncapi.yaml`. Each file exists only when the service has operations
or events of its kind. Stories name an operation as `<target>#<operationId>`, and Code tests
against the Contract, so an operation is stable once approved: name it for what a consumer
does, never for how it is built.

In the commands below, `<product_scripts>` is `folders.product_scripts` of `work.json` and
`<reference>` is `folders.reference`, both absolute paths.

## Steps

1. **List the needs.** For the service, list each thing a consumer does with it: the user
   functions of the epics it serves, the calls of the Targets that consume it, and the events
   other Targets or reused Catalog entries react to. Done when every user function and every
   `consumes` edge that reaches this service has a line, with its consumer and the rules it
   enforces.
2. **Shape the operations.** Turn each line into one OpenAPI operation, from
   [templates/openapi.yaml](templates/openapi.yaml): a resource path in the business objects'
   words, the method that matches the action, a unique `operationId` in lowerCamelCase starting
   with a verb, request and response schemas whose fields carry the specification's names, and
   the error responses the integration Standards ask for. Its `description` cites the
   specification identifiers it serves.
3. **Shape the events.** Turn each published or consumed event into an AsyncAPI channel and
   operation, from [templates/asyncapi.yaml](templates/asyncapi.yaml), named as the integration
   Standards name topics, with a payload schema. The keys of `operations` are the events'
   operation identifiers, unique in the Target with those of the OpenAPI file.
4. **Apply the Standards.** Walk the integration and security Standards rule by rule against
   both files: versioning, naming, errors, pagination, authentication, the data that must not
   leave the service. Each rule that shaped the Contract goes into the `standards` of the
   decision that motivates the Target, and each rule it cannot follow into its
   `deviates-from`.
5. **Mark assumptions.** Where the specification does not say what a field holds or how an
   operation fails, choose, mark the assumption with a YAML comment on its line
   (`# Assumption Q4. <what and why>`) and keep it for the body's Open questions.

## Self-check

- `node <product_scripts>/architecture.ts manifest <reference>`, run as one command line from
  the working tree, reports nothing on the Contract files: each is OpenAPI 3.1 or AsyncAPI 3.0,
  each operation has an identifier, unique in the Target, and every Target that consumes this
  one finds a Contract.
- Every line of step 1 has its operation or event, and every operation and event has a line.
- Every schema field the specification names carries the specification's name.
- The Contract names no library, framework or class: it describes the boundary only.
