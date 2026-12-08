# 60: Design proposes screens with rendered states

**What to build:** when an epic's stories are on `main` and a Task names an `app` Target, the Design Agent proposes the epic's design under `docs/designs/<epic-id>/`: `design.md` (screens table; per screen its data by Contract operation, component tree, states table and interactions table, each with rendered images; badge mapping; Open questions), one HTML mock per screen in `mocks/` using only `ds-` tags with states declared in a meta tag and `data-when`, and no script or `style` attribute. After the Agent, the adapter renders every declared state of every mock to PNG in `screens/` with headless Chrome and the Devkit's static kit; the render fails on a script, a `style` attribute or an unused state. The body shows the first rendered state inline; a Revision shows as image diffs. A missing design-system component is an Open question naming the Standard and the use case. The Gate is UI/UX's. See the spec, user stories 15, 39, 77–79; sections "Artifacts, identifiers and formats" (Design proposal), "The Claude Code adapter" (After the Agent). Prior art: `prototype/design-proposal-form`.

**Blocked by:** 56, 59

**Status:** resolved

- [x] `design` definition (`sonnet`, `medium`) and the `design-proposal` Skill; it reads the design system, its static kit and the frontend Standards
- [x] Epics with no `app` Task skip Design
- [x] The renderer produces one PNG per screen and state, and refuses each of the three violations with a message
- [x] A Revision that changes a mock shows changed PNGs in the pull request diff

## Comments

**2026-12-08, from ticket 59.** `depreciation#4` (the stories of DEP-E01) is merged as
`87135e6`. Its push run claimed `aidlc/design/DEP-E01` at `87135e6`, and the adapter's `guard`
failed with "the Stage "design" has no Work item in the adapter yet". Once the Design Work item
exists, delete that branch and dispatch the `aidlc` stub of `depreciation` with no inputs. A
dispatch also claims again `aidlc/code/DEP-E01-S01` in `depreciation-service` if that branch was
deleted. Tasks on `depreciation-app` exist in DEP-E01-S02 to S06.

**2026-12-08, resolved (PR #33, merged as `63937e3`).** Verified live on
`aidlc-sandbox/depreciation`, with every gesture made as `fabio-vitali` and the developer's
go-ahead (dialog) before each action on `depreciation`.

- **`test` was green on PR #33:** typecheck, 402 tests (9 new in `core/design.test.ts`, one each
  in the adapter, link and revision tests), actionlint and all seven static checks.
- **The ruleset of `depreciation` now requires `checks / designs`** as a seventh check, added
  through the rulesets API.
- **The claim, deleted and claimed again** (run 48131737991, a stub dispatch with no inputs):
  `DELETE aidlc/design/DEP-E01`, then the dispatch. `advance` claimed the branch again at
  `87135e6`, and `guard`, `read`, `agent` and `publish` of the Design Work item all passed.
  `aidlc/code/DEP-E01-S01` in `depreciation-service` was left as it was (ticket 62).
- **The Agent ran** from 18:35 UTC: `claude-sonnet-5-5` at effort `medium`, 5 min 40 s, 35 of 100
  turns, ended `success`; 2.42 M tokens in (2.29 M from cache) and 57 k out; five-hour window at
  35 %. Four denials, all compound command lines (`cd …; …`). Its inputs list the six Reference
  files it read at `v0.6.0`: `devkit/index.yaml`, the design-system folder, the standards index
  and the three frontend Standards.
- **`publish`:** path check on 6 changed files (`design.md` and five mocks); the render drew
  **59 images** of 5 screens with the static kit at `v0.6.0` in 67 s; then it opened
  `depreciation#5`, "DEP-E01 Design: 5 screens, 59 states":
  - one commit, `bce202b`, by `aidlc-sandbox-agent[bot]`; 65 files, all under
    `docs/designs/DEP-E01/`; review requested from the team `ui-ux`, the only owner;
  - front matter `stories` S02 to S06 (S01 has no `app` Task, so its fiscal periods appear as a
    helper table on the two list screens), `targets: [depreciation-app]`;
  - screens: Category parameters (12 states), Category parameters version (14), Account mapping
    (13), Account mapping version (14), Audit trail (6);
  - 9 Open questions. Two are missing components named under FDS-006 (Q4, a before-and-after
    comparison for the audit trail; Q9, a column chooser for 15-column tables); none invents a
    tag;
  - the body's "What is proposed" shows each screen's first state inline. The image link
    resolves to `…/blob/bce202b/…png?raw=true`, which GitHub serves as `image/png`, and the
    rendered body holds the `<img>` tags.
  - Images are 1280 pixels wide at the drawn page's height (720 to 1951 here). They show dialogs
    over the page, badges, skeletons and messages as the kit draws them.
- **The checks on `depreciation#5`:** all seven required checks passed, the new
  `checks / designs` among them. Locally, `design.ts DEP-E01 --rendered` gives "ok the design
  proposal of DEP-E01 is well formed, with 5 screens and every state rendered".
- **A Revision with image diffs** (run 48134264109). A "Request changes" review as UI/UX carried
  one line comment on Q5's marked line: `primary` on the approval confirmation, `danger` kept on
  the rejection. Revision 1 of 5 ran in 29 s and 21 turns. Its commit `1ded5ba` changed
  `design.md`, the two version mocks and **exactly four images**: `confirm-approve` and
  `approving` of both version screens. The other 55 images were rendered again byte for byte, so
  they do not appear in the diff. The new image shows the blue confirm button. The reply
  turned Q5 into a decision; the checks stayed green.
- **The renderer's refusals**, besides the unit tests: locally, the kit's example mock drew its
  8 states, and the same mock with a `<ds-card>` failed with "unknown tag ds-card" for every
  state.

**Decisions taken here:**

- **Design reuses the Stories plumbing.** Its subject is the epic (`isEpicItem` in
  `core/agent-work.ts`), and its inputs are the index, the specification by lines, the epics,
  the stories, the decisions, the Contracts and the manifest. It `reads`
  `standards.frontend` and `devkit.design-system`.
- **The adapter renders in `publish`,** after the path check and before the App token, from the
  mocks as published. It checks out the Reference repository's `devkit/` at the pinned tag and
  finds the kit as the Devkit index's only `static-kit` entry, with `ds-kit.css` and
  `ds-kit.js` (`design-render.ts`, `KIT_FILES`). `writes` includes `screens/*.png` so the
  rendered images pass the path check. The renderer empties `screens/` first, so an image the
  Agent wrote never survives.
- **The mock is refused before Chrome opens it:**
  - for a script, an `on…` attribute, a `style` attribute or element, a URL with a scheme, or a
    meta `http-equiv`;
  - for an element that is neither a `ds-` tag nor plain HTML for text;
  - for an undeclared, unused or non-kebab state.
  Chrome also resolves no host name. Which `ds-` tags exist is left to the kit, so an unknown
  tag fails only in the render, never in the Agent's self-check.
- **Images are captured at the page's height.** The renderer adds, after the kit, a one-line
  script that writes `scrollHeight` on `<html>`. A first `--dump-dom` pass at 1280×720 reads
  it with the kit's verdict, and the screenshot pass uses it (720 to 6000 pixels).
- **`design.ts`** has `<epic>` (self-check, before images), `<epic> --rendered` (Design pull
  request) and `all` (every pull request, images included). It is the required check
  `checks / designs`. The check of cited operations counts only `<target>#<op>` with a real
  Target as the prefix, so `design.md#L3` is not an operation.
- **Image links in a body:** `![…](blob:<path>)` resolves to the raw file, and
  `unresolveLinks` strips `?raw=true` again for a Revision.

**Known limits:**

- **`depreciation#5` is open, with changes requested** and eight Open questions left. Code on
  `depreciation-app` (ticket 63) waits for it to be approved and merged; the backend of S01 does
  not.
- **The rendered images are not proved to come from the mocks.** `checks / designs` checks that
  the set of images matches the declared states, not their pixels. A person who pushes a mock by
  hand without rendering leaves stale images.
- **The Agent cannot see the kit's verdict.** Its self-check is static, and a `ds-` tag outside
  the description fails the Work item only after the Agent has finished. The Skill tells it to
  use only the listed components. That held here: 59 states, no unknown tag.
- **The kit is drawn by hand** (ticket 56), so the images show the kit's reading of the
  components, not the Angular ones.
- **Several 15-column tables overflow 1280 pixels** in the images. The Agent raised it itself
  (Q9).
