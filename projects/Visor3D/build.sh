#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
out=build-visor3d/Visor3D
mkdir -p "$out"
cp projects/Visor3D/app/{app.json,icon.png,main.js,glb.js,painel.js} "$out/"
python3 tools/sdk.py \
    --src projects/Visor3D/core.cpp --out "$out/visor.bin" --keep-elf build-visor3d/visor.elf
node "$(python3 tools/sdk.py sdk)/tools/app_lint/lint.js" "$PWD/$out"
