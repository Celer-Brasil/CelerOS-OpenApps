"""Localiza o SDK no checkout do CelerOS ou ao lado deste repositorio."""
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
parent = ROOT.parent
default = parent if (parent / "tools/native/build_core.py").is_file() else parent / "CelerOS"
SDK = Path(os.environ.get("CELEROS_DIR", default)).resolve()
C3D = Path(os.environ.get("C3D_DIR", SDK / "tools/native/c3d")).resolve()
builder = SDK / "tools/native/build_core.py"


def build(*args):
    cmd = [sys.executable, builder]
    help_text = subprocess.check_output(cmd + ["--help"], text=True)
    cmd.extend(["--target", "esp32s31", "--io", "--video", "--include", C3D])
    if "--swap" in help_text:
        cmd.append("--swap")
    else:
        print("SDK sem SWP1, gerando pacote com video convencional.", file=sys.stderr)
    subprocess.run([*cmd, *args], check=True)


if __name__ == "__main__":
    if not builder.is_file() or not (C3D / "engine.cpp").is_file():
        sys.exit("Confira CELEROS_DIR e inicialize tools/native/c3d no CelerOS.")
    if sys.argv[1:] == ["sdk"]:
        print(SDK)
    elif sys.argv[1:] == ["c3d"]:
        print(C3D)
    else:
        build(*sys.argv[1:])
