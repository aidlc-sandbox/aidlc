# Two real `gh-aw` runs

Files of the artifacts of two runs of the `planning` Agent on the `gh-aw` adapter, in
`aidlc-sandbox/aidlc`, copied unchanged on 2026-12-13 for the tests of
`product/scripts/core/gh-aw-record.ts`. GitHub deletes the artifacts themselves on 2027-03-09 and
2027-03-10. They live outside `product/`, whose scripts every Agent's view carries.

| Run | Started | Artifact prefix | Threat detection |
| --- | --- | --- | --- |
| [48430425404](https://github.com/aidlc-sandbox/aidlc/actions/runs/48430425404) | 2026-12-09 | `978716e9-` | did not run |
| [48502076608](https://github.com/aidlc-sandbox/aidlc/actions/runs/48502076608) | 2026-12-10 | `84d70929-` | ran, no threat found |

Each folder keeps its artifact's name and holds only some of its files:

- `<prefix>agent`: what the record reads (`agent-session.jsonl`, `agent_usage.json`,
  `sandbox/firewall/logs/audit.jsonl`), and `agent-stdio.log`, the engine's own transcript,
  against which the tests check what the record reads;
- `<prefix>detection`: its files at the top, without the detector's firewall logs;
- `<prefix>usage`: `activity/summary.json` alone, gh-aw's own count of what its firewall blocked,
  against which the tests check the firewall's denials.
