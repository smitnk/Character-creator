#!/bin/bash
set -euo pipefail
node_modules/.bin/esbuild tests/models.js --bundle --platform=node --outfile=build/test.cjs
node build/test.cjs
unzip -tq build/Character-Creator-1.1.apk
"$JAVA_HOME/bin/javac" -d build/check tests/VerifySave.java app/src/main/java/com/smitnk/creator/ExportIO.java
"$JAVA_HOME/bin/java" -cp build/check com.smitnk.creator.VerifySave build/test.glb build/test.blend build/test.fbx
