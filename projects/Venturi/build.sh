#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
out=build-venturi/Venturi
mkdir -p "$out"
python3 tools/sdk.py \
    --src projects/Venturi/native/flight.cpp --out "$out/flight.bin" \
    --keep-elf build-venturi/flight.elf
cp projects/Venturi/app/{app.json,main.js} "$out/"
python3 - "$out/app.json" <<'PY'
import json, pathlib, sys
p = pathlib.Path(sys.argv[1])
app = json.loads(p.read_text())
app["requires"].append("native")
app["version"] = "0.10.0"
app["changelog"] = "Voo rasante com sombra da nave, espuma sob as asas nas curvas e reflexo do próximo arco no rio."
p.write_text(json.dumps(app, indent=2, ensure_ascii=False) + "\n")
PY
node "$(python3 tools/sdk.py sdk)/tools/app_lint/lint.js" "$PWD/$out"
