# Jogos nativos da Guition S31

Os [pacotes instaláveis](../../apps) contêm o manifesto, o JavaScript e o binário de cada versão da Loja. Cada projeto abaixo lê os arquivos do próprio pacote. Os builds locais usam pastas `build-*` ignoradas pelo Git.

| Jogo | Pacote da Loja | Compilar a partir da raiz do OpenApps |
| --- | --- | --- |
| [Faísca](faisca) | [Faisca](../../apps/Faisca) | `bash tools/native/faisca/build.sh` |
| [Faróis](farois) | [Farois](../../apps/Farois) | `bash tools/native/farois/build.sh` |
| [FreeHeroes](freeheroes) | [FreeHeroes](../../apps/FreeHeroes) | `bash tools/native/freeheroes/build.sh` |
| [Freedoom](fps) | [Freedoom](../../apps/Freedoom) | `python3 tools/native/fps/build.py --zip /caminho/freedoom-0.13.0.zip --test --package` |
| [Hypersomnia S31](hypersomnia) | [Hypersomnia](../../apps/Hypersomnia) | `python3 tools/native/hypersomnia/build.py` |
| [Hypersomnia RV](hypersomnia/engine) | [HyperRV](../../apps/HyperRV) | `python3 tools/native/hypersomnia/engine/build.py` |

Use o [SDK do CelerOS](https://github.com/Celer-Brasil/CelerOS) com a C3D inicializada. Veja a [configuração do ambiente](../../README.pt-BR.md). Os builds usam o compilador RISC-V do ESP-IDF e os cabeçalhos de `tools/native` do SDK. Os testes de computador dispensam a placa. O carregador experimental CLRN executa código privilegiado. Use apenas módulos e cartões confiáveis.

Leia o guia do jogo antes de copiar os dados para o microSD. FreeHeroes, Freedoom e HyperRV têm arquivos adicionais fora da pasta do aplicativo. O [HyperCore](hypersomnia/original) é uma experiência separada, com firmware próprio de bancada.

## Créditos e distribuição

Mantenha os avisos, as licenças e os arquivos de créditos que acompanham cada projeto e pacote. Os guias indicam as revisões e os dados externos necessários. Os arquivos WAD e o checkout de terceiros usados na compilação ficam fora deste repositório.
