# CelerOS Open Apps

**English** · [Português](README.pt-BR.md)

Explore [46 Store packages](apps) and two 3D projects for [CelerOS](https://github.com/Celer-Brasil/CelerOS). Ten of them are Godot games compiled to native APP1 (`main.clrn`): Maré Alta, Pong, Snake Godot, Campo Minado Godot, Archipel, PinPal Bowling, 2048 Godot, Breakout Godot, Tic Tac Toe Godot and Neon Surfer. The last four are Godot ports of the ES5 games 2048, Breakout, Tic Tac Toe and 2D Runner, which remain in this folder for boards without the native profile. Start with [Cronometro](apps/Cronometro) for a small ES5 app, [Celer Remote](apps/Celer%20Remote) for robot controls or [Croqui CAD](apps/Croqui) for floor plans and DXF export.

| [Venturi](projects/Venturi) | [Salmoura](https://github.com/Celer-Brasil/Salmoura) | [Visor 3D](projects/Visor3D) |
| --- | --- | --- |
| ![Sunset reflections on the river](docs/s31-venturi.png) | ![Dalva in the warehouse](docs/s31-salmoura.png) | ![Eagle model in the GLB viewer](docs/s31-aguia.png) |
| Flight simulator using ordered rendering | Adventure with fixed cameras · separate repository | Inspect GLB models on a microSD card |

These are Guition S31 captures. [C3D](https://github.com/Celer-Brasil/C3D) powers Venturi, Salmoura and Visor 3D. See [measurements and test conditions](https://github.com/Celer-Brasil/CelerOS/wiki/3D-Rendering).

## A geometry challenge in Croqui CAD

<img src="docs/croqui.png" width="640" alt="Floor plan with linked dimensions in the Croqui CAD emulator">

Draw a triangle with two 5 m sides and a 6 m base. Lock its dimensions and change the base to 8 m. The height falls from 4 m to 3 m. Try 10.50 m and the preview rejects the change because the two sides cannot meet. [Follow the steps](apps/Croqui#teste-de-um-triângulo-com-três-medidas-travadas) or run `node tools/test_croqui.js "$PWD/../CelerOS"` after setup.

## Games and samples

Open the [four Studio games](studio_games) and [sample programs](studio_apps) in Celer Studio. See the [native games guide](tools/native) for the six Guition S31 packages, build instructions and credits.

## Run on a computer

With Git, Node 22 and Python 3 installed, clone the two projects side by side. Skip the first line if you already have CelerOS.

```sh
git clone https://github.com/Celer-Brasil/CelerOS.git
git -C CelerOS submodule update --init tools/native/c3d
git clone https://github.com/Celer-Brasil/CelerOS-OpenApps.git
cd CelerOS-OpenApps
node ../CelerOS/tools/sdk/celer.js test "$PWD/apps/Cronometro" --ms 600
node ../CelerOS/tools/sdk/celer.js emu "$PWD/apps/Croqui" --out /tmp/croqui.png
```

Venturi requires C3D with `ordered.h`. If your SDK lacks it, set `C3D_DIR` to an updated checkout. For the full host checks, install g++, libpng development headers and the Python packages listed in C3D's `requirements.txt`. Run `bash tools/check.sh`. The scripts also work inside the CelerOS `open_apps` submodule. Set `CELEROS_DIR` or `C3D_DIR` to use custom checkouts.

## Install and contribute

Use the CelerOS Store for published apps. For a local package, run `python3 ../CelerOS/tools/celerctl.py apps install apps/Cronometro` with your board connected. Native builds under [projects](projects) use the ESP-IDF RISC-V toolchain and the experimental Guition S31 CLRN firmware profile. Use trusted code and storage only. The scripts request synchronized buffer swaps when the SDK supports SWP1. The firmware must support it too.

Submit independent app changes here. Keep factory apps, board overlays and emulators and the native loader benchmark in CelerOS. To pin a tested revision there, update the `open_apps` submodule after the app commit is public. Store releases have their own version and changelog in `app.json`.

[GPL-3.0](LICENSE) · [App development guide](https://github.com/Celer-Brasil/CelerOS/blob/main/Documentation/App_Development_Guide.md)
