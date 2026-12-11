#!/usr/bin/env bash
# Windows: npm run build
# Linux/macOS: ./build.sh [optional-output-path]
set -euo pipefail
cd "$(dirname "$0")"
npm run build -- "${1:-dist/vnand_explainer.html}"
