# Northwind AI-SDLC

Northwind AI-SDLC is an AI-driven software delivery lifecycle for Northwind Lending. Starting
from the functional specification of one Bounded context, Agents propose every delivery
Artifact (the Plan and its epics, architecture decisions and Contracts, stories with their
Tasks, design proposals and code), each as a pull request, and people in defined Roles approve
each one with an ordinary pull request review on GitHub, or decide from Jira. This repository
holds the Product, under `product/`, and the tooling used to build it.

- [Product documentation](docs/how-it-works/README.md): how the Product works, as built.
- [Adoption guide](docs/adoption/README.md): installing and using the Product at Northwind
  Lending.
- [Roadmap](docs/roadmap.md): what must happen before production, and what can wait.
- [Architecture decisions](docs/adr/)
- [Glossary](GLOSSARY.md)
