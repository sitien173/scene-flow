#!/usr/bin/env bash
# Fail unless every manifest carries the same version as .release-please-manifest.json,
# and every Remotion package in the template package.json is pinned to the Remotion version.
set -euo pipefail
cd "$(dirname "$0")/.."
want="$(jq -r '."."' .release-please-manifest.json)"
fail=0
check() {
  got="$(jq -r "$2" "$1")"
  if [ "$got" = "$want" ]; then echo "OK  $1 $got"; else echo "BAD $1 $got, want $want"; fail=1; fi
}
check .claude-plugin/plugin.json .version
check .claude-plugin/marketplace.json '.plugins[0].version'
check .codex-plugin/plugin.json .version
check plugin.json .version
check package.json .version
remotion=4.0.549
bad="$(jq -r --arg v "$remotion" '(.dependencies + .devDependencies) | to_entries[]
  | select(.key == "remotion" or (.key | startswith("@remotion/"))) | select(.value != $v) | "\(.key) \(.value)"' \
  skills/scene-flow/template/package.json)"
if [ -z "$bad" ]; then echo "OK  skills/scene-flow/template/package.json Remotion packages $remotion"
else echo "BAD skills/scene-flow/template/package.json, want $remotion: $bad"; fail=1; fi
exit "$fail"
