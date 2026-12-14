#!/usr/bin/env bash
# Fail if a bundled third-party skill differs from tests/bundled.sha256.
# After a deliberate upstream update, regenerate with: bash tests/check-bundled.sh --update
set -euo pipefail
cd "$(dirname "$0")/.."
# Files git ignores, such as __pycache__, exist only on one machine, so they are not hashed.
sums() { git ls-files -z --cached --others --exclude-standard -- skills ':!skills/scene-flow' ':!skills/scene-flow-channel' ':!skills/style-sampling' | LC_ALL=C sort -zu | xargs -0 sha256sum; }
if [ "${1:-}" = "--update" ]; then sums > tests/bundled.sha256; exit 0; fi
diff <(sums) tests/bundled.sha256 && echo "OK  bundled skills unchanged"
