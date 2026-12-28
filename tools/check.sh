#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=$(python3 tools/sdk.py sdk)
c3d=$(python3 tools/sdk.py c3d)
node "$sdk/tools/app_lint/lint.js" "$PWD/apps"
node "$sdk/tools/sdk/celer.js" test "$PWD/apps/Cronometro" --ms 600
node tools/test_croqui.js "$sdk"
node projects/Venturi/check.js
node projects/Visor3D/test_ui.js
python3 projects/Salmoura/test_assets.py
node projects/Salmoura/test_panel.js
mkdir -p build-host
flags=(-std=c++17 -Wall -Wextra -O2 -I"$c3d")
g++ "${flags[@]}" -fsanitize=address,undefined -fno-sanitize-recover=all projects/Venturi/native/test.cpp -o build-host/venturi
build-host/venturi
g++ "${flags[@]}" projects/Visor3D/test.cpp -lpng -o build-host/visor
g++ "${flags[@]}" projects/Salmoura/replay.cpp -o build-host/replay
node tools/native/freeheroes/test_loader.js
node tools/native/faisca/test.js
for test in touch hid pacing; do
    node "tools/native/hypersomnia/original/${test}_test.js"
done
for project in studio_apps/*/ studio_games/*/; do
    node "$sdk/tools/sdk/celer.js" studio "$PWD/$project" describe --json > /dev/null
done
