# Create the Proxy reviewer account

Map: [Release 1 map](../map.md)
Type: task
Status: resolved
Blocked by: 30

## Question

Give the sandbox the Proxy reviewer of "Gate with Jira approvals" (ADR-0014): a machine
account on GitHub that records, as ordinary reviews, what the Functional Expert decides in
Jira. Human-in-the-loop: the developer creates the account, guided by a checklist; `wizard`
can write it.

1. Create a second GitHub account for automation, on an email address that no GitHub account
   uses. The Terms allow one free machine account per person, and the developer has none.
   Turn on two-factor authentication.
2. Check that the sign-up started no paid plan or trial and asked for no payment method.
3. Invite it to the organization `aidlc-sandbox` as a member, never as an owner.
4. Create the team `functional-expert` with the Proxy reviewer as its only member. The
   developer stays out of it, so that a merge really waits for the decision from Jira.
5. Create the token the workflow will use to submit reviews, with the least permission that
   allows it, and record its kind, permissions, repositories and expiry. Store it nowhere in
   the repository; where it finally lives is for "Jira approval path and trust".
6. Check on a scratch pull request that a review by the account counts as a code-owner
   review of `functional-expert`, or leave that check to "Jira approval walking skeleton" and
   say so.

The answer records the account's login, the team, what the token can do and where the
credentials are kept. No email address and no credential goes into the repository, which is
public.

## Comments

**2026-12-05, from "Gate with Jira approvals".**

- The account sits in exactly one Role's team: one approval satisfies every team its author
  is in ("Gate loop walking skeleton").
- If the path from Jira breaks, the developer adds themselves to `functional-expert` and
  approves on GitHub. That is the way out, not the normal setup.
- The role-to-team mapping of the sandbox environment file gains `functional-expert`
  ("Product configuration").

**2026-12-06, from the consistency review.**

- Corrected: the developer uses no password manager. Password, recovery codes and token are
  kept in `.env` (mode 600) at the root of the developer's clone of the home repository,
  which `.gitignore` keeps out of git. Simple rather than safe, chosen for the sandbox. The
  same holds wherever a ticket says "password manager".
- Superseded by [Jira approval path and trust](33-jira-approval-path-and-trust.md): the
  workflows read the token from the `gate` environment of the home repository (ADR-0015).

**2026-12-07, from the developer.** The token was regenerated, because its value had not been
kept. It now expires on 2027-12-07 (23:14 UTC), not on 2027-06-29. Repository access and
permissions are unchanged, and the owner's approval still holds: a pull request call on
`aidlc-sandbox/proto-r-delivery`, where `functional-expert` has write, was refused only for
its content (422), while the same call on `aidlc` got 403, because the team has no write
there. The value is in `.env`.

## Answer

Done on 2026-12-05 by the developer, guided by a throwaway wizard; the agent ran the
organization and team steps with the developer's `gh` and checked the result through the API.

**Account**

- Login `aidlc-proxy-reviewer`, a personal GitHub account on the Free plan, used only as the
  Proxy reviewer. Signed up on a new plus alias of the developer's mailbox, which is written
  nowhere in the repository. Two-factor authentication is on.
- The developer checked billing as that account: Free plan, no payment method, no Copilot
  trial.
- Member of `aidlc-sandbox` with the role `member`, not owner; invitation accepted.

**Team**

- `functional-expert`, closed, description "Functional Expert role" like the other six.
  `aidlc-proxy-reviewer` is its only member. GitHub makes the creator of a team its maintainer,
  so the developer was removed after creating it.
- The team has access to no repository yet. Code owners need explicit write access to the
  repository, so whatever creates a repository whose CODEOWNERS names `functional-expert`
  (provisioning for a delivery repository, the walking skeleton for its scratch repository)
  must grant the team write.

**Token**

- A fine-grained personal access token of `aidlc-proxy-reviewer`, named
  `proxy-reviewer-sandbox`. Resource owner `aidlc-sandbox`, all repositories (delivery
  repositories are created during a run), repository permission Pull requests read and write
  (which "Create a review for a pull request" requires), plus the Metadata read that GitHub
  adds. No account or organization permission.
- Expires 2027-06-29 22:00 UTC, as reported by the API. The organization's default policy
  allows at most 366 days.
- The organization keeps GitHub's default "Require administrator approval" for fine-grained
  tokens: the token stayed pending until the developer approved the request as owner. A
  token's write access is also bounded by the account's own access, so in practice it can
  review only where `functional-expert` has write.
- Checked by the wizard: the token authenticates as `aidlc-proxy-reviewer`.

**Where the credentials are**

- Password, recovery codes and token are in the developer's password manager only. Nothing is
  in the repository, in a `.env` file or in a GitHub secret. Where the workflow will read the
  token is for "Jira approval path and trust".

**Not checked here**

- That a review by `aidlc-proxy-reviewer` counts as a code-owner review of `functional-expert`
  and satisfies its `required_reviewers` rule is left to "Jira approval walking skeleton",
  which already lists it.

**Portability:** the company needs one machine account per Role decided from Jira, a paid
seat each, and under Enterprise Managed Users the account comes from the identity provider
(unverified). The company's personal access token policy may forbid fine-grained tokens or
shorten their lifetime, and other people approve the request; if machine accounts or their
tokens are refused, the fallback is the gate App's required check (ADR-0014).
