#!/usr/bin/env bash
# PROTOTYPE, throwaway: creates the scratch repository of "Reviewer experience on GitHub".
# Run from the home repository root with the developer's gh login. Secret values never print.
set -euo pipefail
ORG=aidlc-sandbox R=aidlc-sandbox/proto-r-delivery
here=$(cd "$(dirname "$0")" && pwd)

gh repo create "$R" --public --description "PROTOTYPE, throwaway: reviewer experience on GitHub" >/dev/null
tmp=$(mktemp -d); cp -R "$here/repo/." "$tmp/"
git -C "$tmp" init -q -b main && git -C "$tmp" add -A && git -C "$tmp" commit -qm "Scratch repository for the reviewer experience prototype"
git -C "$tmp" push -q "https://github.com/$R.git" main
rm -rf "$tmp"

for t in product-manager functional-expert ui-ux tech-lead; do
  gh api -X PUT "orgs/$ORG/teams/$t/repos/$R" -f permission=push >/dev/null
done
pm=$(gh api "orgs/$ORG/teams/product-manager" --jq .id)
fe=$(gh api "orgs/$ORG/teams/functional-expert" --jq .id)

gh api -X POST "repos/$R/rulesets" --input - >/dev/null <<JSON
{"name":"main","target":"branch","enforcement":"active","bypass_actors":[{"actor_id":1,"actor_type":"OrganizationAdmin","bypass_mode":"always"}],
 "conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},
 "rules":[{"type":"deletion"},{"type":"non_fast_forward"},
  {"type":"pull_request","parameters":{"required_approving_review_count":1,
   "dismiss_stale_reviews_on_push":true,"require_code_owner_review":true,
   "require_last_push_approval":false,"required_review_thread_resolution":false,
   "allowed_merge_methods":["merge"],
   "required_reviewers":[
    {"file_patterns":["docs/plan.md","docs/epics/**"],"minimum_approvals":1,"reviewer":{"id":$pm,"type":"Team"}},
    {"file_patterns":["docs/plan.md","docs/epics/**"],"minimum_approvals":1,"reviewer":{"id":$fe,"type":"Team"}}]}}]}
JSON

gh api -X PUT "repos/$R/environments/agent" --input - >/dev/null <<<'{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
gh api -X POST "repos/$R/environments/agent/deployment-branch-policies" -f name=main -f type=branch >/dev/null
gh api apps/aidlc-sandbox-agent --jq .client_id | gh secret set AGENT_CLIENT_ID -R "$R" -e agent
echo "Created $R. Still missing: AGENT_PRIVATE_KEY in the agent environment, set by the developer."
