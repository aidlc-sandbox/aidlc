#!/usr/bin/env bash
# PROTOTYPE, throwaway: creates the scratch repository of "Jira approval walking skeleton".
# Run from the home repository root with the developer's gh login. Secret values never print.
set -euo pipefail
ORG=aidlc-sandbox NAME=proto-j-delivery R=aidlc-sandbox/proto-j-delivery
here=$(cd "$(dirname "$0")" && pwd)

gh repo create "$R" --public --description "PROTOTYPE, throwaway: Jira approval walking skeleton" >/dev/null
tmp=$(mktemp -d); cp -R "$here/repo/." "$tmp/"
git -C "$tmp" init -q -b main && git -C "$tmp" add -A && git -C "$tmp" commit -qm "Scratch repository for the Jira approval walking skeleton"
git -C "$tmp" push -q "https://github.com/$R.git" main
rm -rf "$tmp"

for t in product-manager functional-expert; do
  gh api -X PUT "orgs/$ORG/teams/$t/repos/$R" -f permission=push >/dev/null
done
pm=$(gh api "orgs/$ORG/teams/product-manager" --jq .id)
fe=$(gh api "orgs/$ORG/teams/functional-expert" --jq .id)

gh api -X POST "repos/$R/rulesets" --input - >/dev/null <<EOF
{"name":"main","target":"branch","enforcement":"active","bypass_actors":[],
 "conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},
 "rules":[{"type":"deletion"},{"type":"non_fast_forward"},
  {"type":"pull_request","parameters":{"required_approving_review_count":1,
   "dismiss_stale_reviews_on_push":true,"require_code_owner_review":true,
   "require_last_push_approval":false,"required_review_thread_resolution":false,
   "allowed_merge_methods":["merge"],
   "required_reviewers":[
    {"file_patterns":["docs/epics/**"],"minimum_approvals":1,"reviewer":{"id":$pm,"type":"Team"}},
    {"file_patterns":["docs/epics/**"],"minimum_approvals":1,"reviewer":{"id":$fe,"type":"Team"}}]}}]}
EOF

for e in agent jira; do
  gh api -X PUT "repos/$R/environments/$e" --input - >/dev/null <<<'{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
  for b in main 'refs/pull/*/merge'; do
    gh api -X POST "repos/$R/environments/$e/deployment-branch-policies" -f name="$b" -f type=branch >/dev/null
  done
done

gh api apps/aidlc-sandbox-agent --jq .client_id | gh secret set AGENT_CLIENT_ID -R "$R" -e agent
( set -a; . ~/.config/aidlc-sandbox/jira.env
  printf '%s' "$JIRA_EMAIL" | gh secret set JIRA_EMAIL -R "$R" -e jira
  printf '%s' "$JIRA_API_TOKEN" | gh secret set JIRA_API_TOKEN -R "$R" -e jira
  printf '%s' "$JIRA_CLOUD_ID" | gh secret set JIRA_CLOUD_ID -R "$R" -e jira )
gh variable set FE_ACCOUNT_ID -R "$R" -e jira -b "712020:76c95afb-a9e6-43db-855e-3b27bcea318b"
echo "Created $R. Still missing: AGENT_PRIVATE_KEY (agent) and PROXY_REVIEWER_TOKEN (jira), set by the developer."
