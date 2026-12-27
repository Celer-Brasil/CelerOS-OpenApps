# CelerOS Open Apps

[English](README.md) · **Português**

Explore [36 pacotes da Loja](apps) e três projetos 3D do [CelerOS](https://github.com/Celer-Brasil/CelerOS). O [Cronômetro](apps/Cronometro) é um exemplo curto em ES5. O [Celer Remote](apps/Celer%20Remote) controla robôs e o [Croqui CAD](apps/Croqui) permite desenhar plantas e exportar arquivos DXF.

| [Venturi](projects/Venturi) | [Salmoura](projects/Salmoura) | [Visor 3D](projects/Visor3D) |
| --- | --- | --- |
| ![Voo sobre a ponte](docs/s31-venturi.png) | ![Dalva no galpão](docs/s31-salmoura.png) | ![Águia no visualizador de GLB](docs/s31-aguia.png) |
| Simulador de voo com rasterizador próprio | Aventura com personagens animados e câmeras fixas | Inspeção de modelos GLB do microSD |

As capturas são da Guition S31. Salmoura e Visor 3D usam a [C3D](https://github.com/Celer-Brasil/C3D). Veja as [medições e condições de teste](https://github.com/Celer-Brasil/CelerOS/wiki/Renderizacao-3D).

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

Para conferir o conjunto, instale g++, os cabeçalhos de desenvolvimento da libpng e os pacotes Python de `requirements.txt` da C3D. Rode `bash tools/check.sh`. Os scripts também funcionam dentro do submódulo `open_apps` do CelerOS. Use `CELEROS_DIR` ou `C3D_DIR` para indicar outros caminhos.

## Instalar e contribuir

Use a Loja para instalar apps publicados. Com a placa conectada, instale uma cópia local com `python3 ../CelerOS/tools/celerctl.py apps install apps/Cronometro`. Os pacotes nativos em [projects](projects) usam o compilador RISC-V do ESP-IDF e o perfil experimental CLRN da Guition S31. Use apenas código e cartões confiáveis. A troca sincronizada de quadros requer suporte a SWP1 no SDK e no firmware.

Envie aqui as mudanças nos apps independentes. Os apps de fábrica, as adaptações por placa e os emuladores e o teste do carregador nativo ficam no CelerOS. Após publicar e testar um commit, atualize o submódulo `open_apps` no CelerOS para fixar a revisão. Cada atualização na Loja tem versão e histórico próprios em `app.json`.

[GPL-3.0](LICENSE) · [Guia de desenvolvimento de apps](https://github.com/Celer-Brasil/CelerOS/blob/main/Documentation/App_Development_Guide.pt-BR.md)
