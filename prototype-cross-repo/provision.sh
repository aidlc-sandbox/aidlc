#!/usr/bin/env bash
# PROTOTYPE provisioning for "Cross-repository gate loop". Delete me.
#
# Usage: provision.sh <delivery|target> <repository name> [<delivery owner/name>]
#
# Creates one repository from overlay/<kind>/ and applies the baseline. Every API call is made
# with an installation token minted for that call alone, narrowest permissions first, and every
# attempt is logged to the run summary, so the log answers "which permissions were needed".
set -euo pipefail

KIND=$1 NAME=$2 DELIVERY=${3:-}
ORG=${ORG:-aidlc-sandbox}
HERE=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
REPORT=${GITHUB_STEP_SUMMARY:-/dev/stdout}
AGENT_INSTALLATION=187487806
TEAMS=(architect devops security tech-lead)
DEVOPS_TEAM_ID=20935164 SECURITY_TEAM_ID=20935163
ACTIONS_APP_ID=15368

: "${PROV_CLIENT_ID:?}" "${PROV_PRIVATE_KEY:?}" "${AGENT_CLIENT_ID:?}" "${AGENT_PRIVATE_KEY:?}"
: "${CLAUDE_CODE_OAUTH_TOKEN:?}" "${ANTHROPIC_API_KEY:?}"

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

app_jwt() { # client-id private-key
  local now h p u
  now=$(date +%s)
  h=$(printf '{"alg":"RS256","typ":"JWT"}' | b64url)
  p=$(printf '{"iat":%d,"exp":%d,"iss":"%s"}' $((now - 60)) $((now + 540)) "$1" | b64url)
  u="$h.$p"
  printf '%s.%s' "$u" "$(printf '%s' "$u" | openssl dgst -sha256 -sign <(printf '%s\n' "$2") | b64url)"
}

api() { # token method path [json] -> HTTP status on stdout, body in $TMP/body.json
  local args=(-sS -o "$TMP/body.json" -w '%{http_code}' -X "$2"
    -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28")
  [ -n "$1" ] && args+=(-H "Authorization: Bearer $1")
  [ -n "${4:-}" ] && args+=(--data "$4")
  curl "${args[@]}" "https://api.github.com$3"
}

msg() { jq -r '.message // empty' "$TMP/body.json" 2>/dev/null | head -c 160 | tr '|\n' '/ '; }

row() { echo "| $KIND \`$NAME\` | $1 | \`$2\` | $3 | $4 |" | tee -a "$REPORT" >&2; }

PROV_JWT=$(app_jwt "$PROV_CLIENT_ID" "$PROV_PRIVATE_KEY")
[ "$(api "$PROV_JWT" GET "/orgs/$ORG/installation")" = 200 ] || { cat "$TMP/body.json"; exit 1; }
PROV_INSTALLATION=$(jq -r .id "$TMP/body.json")
PROV_SLUG=$(api "$PROV_JWT" GET /app >/dev/null; jq -r .slug "$TMP/body.json")

mint() { # permissions-json [repository] -> token on stdout, or nothing
  local body status
  if [ -n "${2:-}" ]; then body=$(jq -nc --argjson p "$1" --arg r "$2" '{permissions:$p, repositories:[$r]}')
  else body=$(jq -nc --argjson p "$1" '{permissions:$p}'); fi
  status=$(api "$PROV_JWT" POST "/app/installations/$PROV_INSTALLATION/access_tokens" "$body")
  if [ "$status" = 201 ]; then jq -r .token "$TMP/body.json"; else echo "mint $status: $(msg)" > "$TMP/mint-error"; fi
}

# try LABEL "perms1;perms2;..." METHOD PATH [JSON] [REPO-SCOPE] -> 0 on 2xx, sets WON to the perms
try() {
  local label=$1 list=$2 method=$3 path=$4 data=${5:-} scope=${6:-} perms tok status
  WON=""
  IFS=';' read -ra sets <<<"$list"
  for perms in "${sets[@]}"; do
    rm -f "$TMP/mint-error"; tok=$(mint "$perms" "$scope")
    if [ -z "$tok" ]; then row "$label" "$perms" "no token" "$(cat "$TMP/mint-error")"; continue; fi
    status=$(api "$tok" "$method" "$path" "$data")
    if [[ "$status" == 2* ]]; then row "$label" "$perms" "$status" "ok"; WON=$perms; return 0; fi
    row "$label" "$perms" "$status" "$(msg)"
  done
  return 1
}

echo >> "$REPORT"
echo "### Provisioning $KIND \`$NAME\`" >> "$REPORT"
echo >> "$REPORT"
echo "| Repository | Step | Permissions | HTTP | Note |" >> "$REPORT"
echo "|---|---|---|---|---|" >> "$REPORT"

# 1. Create the repository.
create=$(jq -nc --arg n "$NAME" '{name:$n, visibility:"public", auto_init:false,
  description:"PROTOTYPE for Cross-repository gate loop. Throwaway; delete me.",
  has_wiki:false, has_projects:false, allow_merge_commit:true, allow_squash_merge:false,
  allow_rebase_merge:false, delete_branch_on_merge:true}')
try "create repository" '{"repository_creation":"write"};{"administration":"write"}' \
  POST "/orgs/$ORG/repos" "$create" || exit 1
REPO_ID=$(jq -r .id "$TMP/body.json")
created_at=$(date +%s)

# 2. Push the first commit, workflow files included.
work="$TMP/first-commit"; mkdir -p "$work"
cp -R "$HERE/overlay/$KIND/." "$work/"
find "$work" -type f -exec sed -i "s#__DELIVERY__#$DELIVERY#g; s#__REPO__#$ORG/$NAME#g" {} +
bot_id=$(curl -sS "https://api.github.com/users/${PROV_SLUG}%5Bbot%5D" | jq -r .id)
git -C "$work" init -q -b main
git -C "$work" add -A
git -C "$work" -c user.name="${PROV_SLUG}[bot]" -c user.email="${bot_id}+${PROV_SLUG}[bot]@users.noreply.github.com" \
  commit -q -m "First commit from provisioning"
pushed=""
for perms in '{"contents":"write"}' '{"contents":"write","workflows":"write"}'; do
  tok=$(mint "$perms" "$NAME")
  if out=$(git -C "$work" push -q "https://x-access-token:${tok}@github.com/$ORG/$NAME.git" main 2>&1); then
    row "push first commit with .github/workflows" "$perms" "ok" ""; pushed=1; break
  fi
  row "push first commit with .github/workflows" "$perms" "rejected" "$(tr '|\n' '/ ' <<<"$out" | head -c 200)"
done
[ -n "$pushed" ] || exit 1

# 3. Team access.
team_sets='{"members":"read"};{"administration":"write"};{"administration":"write","members":"read"}'
for t in "${TEAMS[@]}"; do
  try "team $t: push" "$team_sets" PUT "/orgs/$ORG/teams/$t/repos/$ORG/$NAME" '{"permission":"push"}' "$NAME" || exit 1
  team_sets=$WON
done

# 4. Ruleset: code owners, a required_reviewers rule, the required check, merge commits only.
if [ "$KIND" = delivery ]; then rr_pattern="docs/repositories.yaml" rr_team=$DEVOPS_TEAM_ID
else rr_pattern="src/**" rr_team=$SECURITY_TEAM_ID; fi
ruleset=$(jq -nc --arg pat "$rr_pattern" --argjson team "$rr_team" --argjson actions "$ACTIONS_APP_ID" '{
  name:"main", target:"branch", enforcement:"active", bypass_actors:[],
  conditions:{ref_name:{include:["~DEFAULT_BRANCH"], exclude:[]}},
  rules:[
    {type:"deletion"}, {type:"non_fast_forward"},
    {type:"pull_request", parameters:{required_approving_review_count:1,
      dismiss_stale_reviews_on_push:false, require_code_owner_review:true,
      require_last_push_approval:false, required_review_thread_resolution:false,
      allowed_merge_methods:["merge"],
      required_reviewers:[{file_patterns:[$pat], minimum_approvals:1,
        reviewer:{id:$team, type:"Team"}}]}},
    {type:"required_status_checks", parameters:{strict_required_status_checks_policy:false,
      do_not_enforce_on_create:true,
      required_status_checks:[{context:"check", integration_id:$actions}]}}]}')
try "ruleset" '{"administration":"write"}' POST "/repos/$ORG/$NAME/rulesets" "$ruleset" "$NAME" || exit 1

# 5. The agent environment, admitting main and pull request merge refs.
env_body='{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
try "create environment agent" '{"environments":"write"};{"administration":"write"}' \
  PUT "/repos/$ORG/$NAME/environments/agent" "$env_body" "$NAME" || exit 1
for b in main 'refs/pull/*/merge'; do
  try "branch policy $b" "$WON" POST "/repos/$ORG/$NAME/environments/agent/deployment-branch-policies" \
    "$(jq -nc --arg b "$b" '{name:$b, type:"branch"}')" "$NAME" || exit 1
done

# 6. Environment secrets and a variable naming the repository.
secret_sets='{"environments":"write"};{"secrets":"write"};{"environments":"write","secrets":"write"}'
IFS=';' read -ra sets <<<"$secret_sets"
for perms in "${sets[@]}"; do
  tok=$(mint "$perms" "$NAME")
  if [ -n "$tok" ] && out=$(printf '%s' "$AGENT_CLIENT_ID" | GH_TOKEN=$tok gh secret set AGENT_CLIENT_ID -R "$ORG/$NAME" -e agent 2>&1); then
    row "environment secret" "$perms" "ok" ""; secret_sets=$perms; break
  fi
  row "environment secret" "$perms" "failed" "$(tr '|\n' '/ ' <<<"${out:-no token}" | head -c 200)"
done
tok=$(mint "$secret_sets" "$NAME")
printf '%s' "$AGENT_PRIVATE_KEY" | GH_TOKEN=$tok gh secret set AGENT_PRIVATE_KEY -R "$ORG/$NAME" -e agent
printf '%s' "$CLAUDE_CODE_OAUTH_TOKEN" | GH_TOKEN=$tok gh secret set CLAUDE_CODE_OAUTH_TOKEN -R "$ORG/$NAME" -e agent
printf '%s' "$ANTHROPIC_API_KEY" | GH_TOKEN=$tok gh secret set ANTHROPIC_API_KEY -R "$ORG/$NAME" -e agent
row "the other three secrets" "$secret_sets" "ok" ""
try "environment variable" '{"environments":"write"};{"administration":"write"}' \
  POST "/repos/$ORG/$NAME/environments/agent/variables" \
  "$(jq -nc --arg v "$NAME" '{name:"PROTO_ENV_OWNER", value:$v}')" "$NAME" || true

# 7. Can the provisioning App add the repository to the agent App's installation?
try "add to agent installation" '{"administration":"write","contents":"write","environments":"write","workflows":"write"}' \
  PUT "/user/installations/$AGENT_INSTALLATION/repositories/$REPO_ID" "" || true

# 8. Does the agent App reach the new repository?
AGENT_JWT=$(app_jwt "$AGENT_CLIENT_ID" "$AGENT_PRIVATE_KEY")
status=$(api "$AGENT_JWT" POST "/app/installations/$AGENT_INSTALLATION/access_tokens" \
  "$(jq -nc --arg r "$NAME" '{repositories:[$r], permissions:{contents:"read"}}')")
row "agent App token for the new repository" '{"contents":"read"}' "$status" \
  "$(( $(date +%s) - created_at )) s after creation $( [ "$status" = 201 ] || msg)"
