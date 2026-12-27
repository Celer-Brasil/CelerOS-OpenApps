"""Empacota somente os arquivos de instalacao e seus fontes correspondentes."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[3]
import sys
sys.path.insert(0, str(root / "tools"))
import sdk

build = root / "build-aoe"
output = build / "Farois-S31.zip"
game = Path("tools/native/farois")
files = {
    "README.md": game / "README.md",
    "source/LICENSE": Path("LICENSE"),
}
for name in ("app.json", "icon.png", "main.js", "farois.bin"):
    files["sd/apps/Farois/" + name] = build / "Farois" / name

for name in ("runtime.c", "common/celer_screen.h", "build_core.py"):
    path = game.parent / name
    files["source/" + path.as_posix()] = (root if (root / path).is_file() else sdk.SDK) / path

for name in ("apps/Farois/app.json", "apps/Farois/main.js", "tools/sdk.py"):
    files["source/" + name] = Path(name)

for name in (
    "README.md",
    "LATO.txt",
    "art.py",
    "package.py",
    "game.cpp",
    "view.hpp",
    "check.cpp",
    "build.sh",
    "aoe/resources.hpp",
    "aoe/terrain.hpp",
    "aoe/LICENSE",
):
    path = game / name
    files["source/" + path.as_posix()] = path

with ZipFile(output, "w") as archive:
    for dest, path in sorted(files.items()):
        archive.writestr(ZipInfo(dest), (root / path).read_bytes(), ZIP_DEFLATED)
print("Pacote pronto em", output)
