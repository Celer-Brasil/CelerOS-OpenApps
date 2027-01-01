#!/usr/bin/env bash
set -eu
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../.."
sdk=$(realpath "${1:-..}")
engine=$(realpath "${C3D_DIR:-$sdk/../C3D}")
out=build-venturi/VenturiLP
mkdir -p "$out"
cp "$here/app.json" "$out/"
python3 "$sdk/tools/native/build_core.py" --target esp32s31 --compact core_app --app \
    --include "$sdk/tools/native/common" --include "$engine" \
    --src "$here/main.cpp" --out "$out/main.clrn"
python3 - "$out/main.clrn" <<'PY'
import sys
with open(sys.argv[1], 'r+b') as f:
    f.seek(124)
    assert f.read(4) == bytes(4)
    f.seek(124)
    f.write(b'JOB1')
PY
