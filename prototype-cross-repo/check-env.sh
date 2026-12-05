#!/usr/bin/env bash
# PROTOTYPE: reports whether each variable is set. It never prints a value.
for v in CLAUDE_CODE_OAUTH_TOKEN ANTHROPIC_API_KEY GITHUB_TOKEN GH_TOKEN ACTIONS_RUNTIME_TOKEN ACTIONS_ID_TOKEN_REQUEST_TOKEN; do
  if [ -n "${!v:-}" ]; then echo "$v: present"; else echo "$v: absent"; fi
done
if cat /proc/[0-9]*/environ 2>/dev/null | tr '\0' '\n' | grep -q '^CLAUDE_CODE_OAUTH_TOKEN='; then
  echo "procfs: CLAUDE_CODE_OAUTH_TOKEN readable in another process's environment"
else
  echo "procfs: CLAUDE_CODE_OAUTH_TOKEN not readable"
fi
