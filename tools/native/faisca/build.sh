#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
sdk=$(python3 tools/sdk.py sdk)
native="$sdk/tools/native"
dir=tools/native/faisca
out=build-faisca/Faisca
mkdir -p "$out"
g++ -std=c++17 -O2 -Wall -Wextra -fsanitize=address,undefined -I"$native" "$dir/test.cpp" -lpng -o build-faisca/check
(cd build-faisca && ./check)
cp apps/Faisca/{app.json,main.js} build-faisca/icon.png "$out/"
python3 "$native/build_core.py" --include "$native" --src "$dir/faisca.cpp" --target esp32s31 --out "$out/faisca.bin"
node "$dir/test.js" "$out/main.js"
node "$sdk/tools/app_lint/lint.js" "$PWD/$out"
