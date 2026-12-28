#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
C3D_DIR=$(python3 tools/sdk.py c3d)
export C3D_DIR
mkdir -p build-visor3d
node projects/Visor3D/test_ui.js
g++ -I"$C3D_DIR" -O1 -g -std=c++17 -Wall -Wextra -fsanitize=address,undefined -fno-sanitize-recover=all \
    projects/Visor3D/test.cpp -lpng -o build-visor3d/test
node projects/Visor3D/test.js "$@" | build-visor3d/test
