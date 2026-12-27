#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
if [[ -f tools/native/build_core.py ]]; then
    sdk=$PWD  # pacote de fontes autonomo
else
    sdk=$(python3 tools/sdk.py sdk)
fi
d=tools/native/farois
b=build-aoe
mkdir -p "$b/Farois"
export TMPDIR="$PWD/$b"
python3 "$d/art.py"
g++ -I"$sdk/tools/native" -std=c++17 -Wall -Wextra -Werror -I"$b" -DHOST -O2 "$d/check.cpp" -o "$b/check"
(cd "$b"; ulimit -c 0; ./check)
cp apps/Farois/{app.json,main.js} "$b/Farois/"
python3 "$sdk/tools/native/build_core.py" --include "$sdk/tools/native" --target esp32s31 --src "$d/game.cpp" --include "$b" --out "$b/Farois/farois.bin" --keep-elf "$b/farois.elf"
if [[ -f "$sdk/tools/app_lint/lint.js" ]]; then
    node "$sdk/tools/app_lint/lint.js" "$PWD/$b/Farois"
fi
python3 "$d/package.py"
