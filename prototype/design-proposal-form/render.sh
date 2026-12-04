#!/usr/bin/env bash
# PROTOTYPE: render every state of every mock of variant B to PNG for variant C.
# On an ubuntu-latest runner use google-chrome; here the macOS app.
set -euo pipefail
cd "$(dirname "$0")"
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
out=docs/designs/DEP-E03-c-images/screens
mkdir -p "$out"
for mock in docs/designs/DEP-E03-b-mock/*.html; do
  name=$(basename "$mock" .html)
  states=$(sed -n 's/.*name="mock-states" content="\([^"]*\)".*/\1/p' "$mock")
  for s in $states; do
    "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=1280,860 \
      --screenshot="$out/$name--$s.png" "file://$PWD/$mock?render#$s" 2>/dev/null
  done
done
ls "$out"
