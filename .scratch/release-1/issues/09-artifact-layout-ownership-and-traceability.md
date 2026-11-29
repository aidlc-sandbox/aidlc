# Artifact layout, ownership and traceability

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03

## Question

Where does each artifact live in the repository, which role owns each path, and what
identifiers make the chain from spec to code checkable?

Decide: the directory layout for the product and for the pilot's artifacts in the monorepo,
including where generated microservices go; the file format of each artifact, including the
ADR format; the mapping from the approval matrix to CODEOWNERS paths and teams, and how a gate
that needs three roles (architecture decisions) is expressed when one person holds every role
in the sandbox; and the identifier scheme and link mechanism that make spec, epic, story or
task, architecture decision and code traceable by a script.
