# 76: Adoption guide

**What to build:** `docs/adoption/`, the guide to installing and using the Product at Northwind Lending, describing the corporate target state only. Pages: README, prerequisites, github, jira, runtime, roles, operating a Run, writing the inputs. Numbered procedures with a "done when" check per step, each step marked Verified, Unverified or Corporate only. An acceptance checklist that absorbs step 4 of ADR-0013 and links the Roadmap's Wave 0. A table "What the sandbox did differently". For input authors, the rules of each kind of input (specification, Standard, Catalog entry, Devkit description) with its checking command and a worked example linking the Reference repository's copies. See the spec, section "Documents for people" (Adoption guide), "Further Notes" (Portability); user stories 129–130.

**Blocked by:** 73, 74

**Status:** ready-for-agent

- [ ] Every page listed exists; every step has a "done when" check and a mark
- [ ] Marks reflect the slice and the `gh-aw` proof loop (Verified only for what ran)
- [ ] The move to Copilot reads as a checklist of settings: the corporate environment file, one secret, the regenerated `gh-aw` workflows
- [ ] Nothing names the real company; nothing under `product/` names the guide
