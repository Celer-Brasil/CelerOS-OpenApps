# CelerOS Open Apps

[English](README.md) · **Português**

Explore [46 pacotes da Loja](apps) e dois projetos 3D do [CelerOS](https://github.com/Celer-Brasil/CelerOS). Dez são jogos Godot compilados em APP1 nativo (`main.clrn`): Maré Alta, Pong, Snake Godot, Campo Minado Godot, Archipel, PinPal Bowling, 2048 Godot, Breakout Godot, Tic Tac Toe Godot e Neon Surfer. Os quatro últimos são ports Godot dos jogos ES5 2048, Breakout, Tic Tac Toe e 2D Runner, que continuam nesta pasta para as placas sem o perfil nativo. O [Cronômetro](apps/Cronometro) é um exemplo curto em ES5. O [Celer Remote](apps/Celer%20Remote) controla robôs e o [Croqui CAD](apps/Croqui) permite desenhar plantas e exportar arquivos DXF.

| [Venturi](projects/Venturi) | [Salmoura](https://github.com/Celer-Brasil/Salmoura) | [Visor 3D](projects/Visor3D) |
| --- | --- | --- |
| ![Reflexos do pôr do sol no rio](docs/s31-venturi.png) | ![Dalva no galpão](docs/s31-salmoura.png) | ![Águia no visualizador de GLB](docs/s31-aguia.png) |
| Simulador de voo com renderização ordenada | Aventura com câmeras fixas · repositório independente | Inspeção de modelos GLB do microSD |

As capturas são da Guition S31. Venturi, Salmoura e Visor 3D usam a [C3D](https://github.com/Celer-Brasil/C3D). Veja as [medições e condições de teste](https://github.com/Celer-Brasil/CelerOS/wiki/Renderizacao-3D).

## Um desafio de geometria no Croqui CAD

<img src="docs/croqui.png" width="640" alt="Planta com cotas vinculadas no emulador do Croqui CAD">

Desenhe um triângulo com dois lados de 5 m e base de 6 m. Trave as medidas e mude a base para 8 m. A altura cai de 4 m para 3 m. Tente 10,50 m e a prévia recusa a alteração porque os lados já não se encontram. [Siga o passo a passo](apps/Croqui#teste-de-um-triângulo-com-três-medidas-travadas) ou execute `node tools/test_croqui.js "$PWD/../CelerOS"` após preparar o ambiente.

## Jogos e exemplos

Abra os [quatro jogos do Studio](studio_games) e os [exemplos Painel e Assistente](studio_apps) no Celer Studio. Para compilar os seis jogos nativos da Guition S31, consulte o [guia dos projetos e licenças](tools/native).

## Testar no computador

Com Git, Node 22 e Python 3, clone os dois projetos lado a lado. Pule a primeira linha se já tiver o CelerOS.

```sh
git clone https://github.com/Celer-Brasil/CelerOS.git
git -C CelerOS submodule update --init tools/native/c3d
git clone https://github.com/Celer-Brasil/CelerOS-OpenApps.git
cd CelerOS-OpenApps
node ../CelerOS/tools/sdk/celer.js test "$PWD/apps/Cronometro" --ms 600
node ../CelerOS/tools/sdk/celer.js emu "$PWD/apps/Croqui" --out /tmp/croqui.png
```

O Venturi requer C3D com `ordered.h`. Se o SDK ainda não incluir esse arquivo, indique um checkout atualizado em `C3D_DIR`. Para conferir o conjunto, instale g++, os cabeçalhos de desenvolvimento da libpng e os pacotes Python de `requirements.txt` da C3D. Rode `bash tools/check.sh`. Os scripts também funcionam dentro do submódulo `open_apps` do CelerOS. Use `CELEROS_DIR` ou `C3D_DIR` para indicar outros caminhos.

## Instalar e contribuir

Use a Loja para instalar apps publicados. Com a placa conectada, instale uma cópia local com `python3 ../CelerOS/tools/celerctl.py apps install apps/Cronometro`. Os pacotes nativos em [projects](projects) usam o compilador RISC-V do ESP-IDF e o perfil experimental CLRN da Guition S31. Use apenas código e cartões confiáveis. A troca sincronizada de quadros requer suporte a SWP1 no SDK e no firmware.

Envie aqui as mudanças nos apps independentes. Os apps de fábrica, as adaptações por placa e os emuladores e o teste do carregador nativo ficam no CelerOS. Após publicar e testar um commit, atualize o submódulo `open_apps` no CelerOS para fixar a revisão. Cada atualização na Loja tem versão e histórico próprios em `app.json`.

[GPL-3.0](LICENSE) · [Guia de desenvolvimento de apps](https://github.com/Celer-Brasil/CelerOS/blob/main/Documentation/App_Development_Guide.pt-BR.md)
