#!/bin/bash
set -euo pipefail
node_modules/.bin/esbuild tests/models.js --bundle --platform=node --outfile=build/test.cjs
node build/test.cjs
unzip -tq build/Character-Creator-1.0.apk
