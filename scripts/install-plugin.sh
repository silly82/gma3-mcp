#!/bin/sh
# Kept for existing instructions; the cross-platform installer is scripts/install-plugin.mjs (npm run install-plugin).
set -e
exec node "$(cd "$(dirname "$0")" && pwd)/install-plugin.mjs" "$@"
