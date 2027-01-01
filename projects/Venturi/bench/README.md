# VenturiLP na Guition S31

Ensaio APP1 com câmera automática, sem áudio, sem entrada manual e com saída automática.
Usa o voo, a nave, o vale, a água animada e a ordem de pintura de
[flight.cpp](../native/flight.cpp). Uma barra de progresso substitui os controles JS.
O pacote separado `VenturiLP` mantém intacta a instalação do Venturi da Loja.

## Resultado medido na placa

Área 3D de 1024 × 464 em painel de 1024 × 600. CelerOS experimental
1.23.0, API 71, 320 MHz, ESP-IDF 6.2-beta1. Dois núcleos HP para projetar e
pintar. A simulação distribui o bando entre os HP no controle e entrega
as 96 aves ao LP na outra passagem. O quadro desenha o estado atual
enquanto o LP calcula o próximo. Se o lote não chegar, o HP refaz
a parte pendente. O jogo não espera pelo LP.

| Ensaio | Quadros por modo | FPS HP | FPS HP + LP | Tempo HP na simulação, antes e depois | Lotes LP recebidos |
|---|---:|---:|---:|---:|---:|
| [Final](final.csv) | 1.000 | 45,98 | **46,21** | 0,196 → 0,031 ms | 1.000/1.000 |
| [Alternado HP, LP, LP, HP](abba.csv) | 960 | 46,39 | **46,30** | 0,191 → 0,030 ms | 960/960 |
| [Carga maior, 128 aves](full.csv) | 320 | 46,11 | 45,40 | 0,251 → 0,037 ms | 320/320 |

O ensaio final registrou **20.382 a 20.691 triângulos da cena mais 192 das aves**
em cada quadro. O modo LP teve 5 intervalos acima de 26 ms, o controle teve 9.
O log RGB da janela que atravessou os dois modos marcou 991 trocas em 1.000
varreduras e 21,554 s, sem timeout nem underrun. O painel limita o FPS perto de
46,4. A economia de tempo de simulação é consistente. A pequena diferença de
FPS muda de sinal entre rodadas. Com 128 aves há mais 256 faces, mas a média
com LP caiu abaixo de 46 FPS.

O binário final medido tem SHA-256
`bb622c1799dc2236bf93806c4f6a060bc48ad993dd58d63febd1ab8c1862e393`.
O ensaio alternado foi anterior ao último ajuste de rasterização do C3D.
Uma mudança posterior em `Raster::cached` para agrupar bits e recortar trechos
foi verificada no host. Refaça as medições ao mudar o motor.

## O que custa um quadro

- A malha do rio usa 104 faixas de 61 painéis em vez de 55 de 26. Os 12.688
  triângulos do rio têm cores por face. A malha recebe o shader de água no
  preparo. As cristas, os reflexos locais, a sombra e a espuma variam em voo.
- O cache do C3D interpola as diagonais uma vez e junta trechos RGB565 iguais
  no rio, nas nuvens e no sol. A translação, o recorte, as máscaras de cobertura
  e o histórico dos dois buffers continuam ativos. O teste curto [fast.csv](fast.csv)
  isolou o cache apenas do rio. Com 96 aves no LP, foram 45,39 FPS sem cache
  e 46,40 com ele em 225 quadros. A versão final também usa o cache no céu.
- A contagem vem de `Stats::triangles` antes da oclusão. Exclui faces de área
  zero e caixas externas segundo as regras do renderizador ordenado. Inclui
  faixas pré-projetadas. Um GLB arbitrário com z-buffer tem outro custo.
- O controle usa a mesma semente e o mesmo passo fixo. Cada série descarta
  30 quadros de aquecimento. FPS é a soma dos quadros dividida pelo tempo
  total entre entradas do app, incluindo a apresentação síncrona. O tempo
  de simulação soma envio, trabalho local e coleta no HP. O desenho inclui
  geometria, rasterização e barra. O hash cobre X, Y, Z e inclinação de cada
  ave ao longo da série. O relatório rejeita estados divergentes, contagens
  inválidas e rodadas LP sem trabalho concluído.

## Como reproduzir

Use o perfil de bancada descrito em `Documentation/LP_Game.pt-BR.md` do CelerOS,
com APP1, JOB1, SWM1 e CLRN. O carregador permite executar código privilegiado.
Use somente aplicativos e armazenamento confiáveis. Defina PORT para a S31 livre.
Execute na raiz do CelerOS com o checkout do C3D ao lado.

```bash
export C3D_DIR="$(realpath ../C3D)"
bench=open_apps/projects/Venturi/bench
bash "$bench/build.sh"
python3 tools/celerctl.py -p "$PORT" apps install open_apps/build-venturi/VenturiLP --run
# Apos a saida automatica, selecione o ultimo par da execucao.
python3 tools/celerctl.py -p "$PORT" logcat --dump --grep 'VL20 ' | tail -n 2 > /tmp/venturi.log
python3 "$bench/report.py" /tmp/venturi.log
python3 "$bench/report.py" "$bench/final.csv"
g++ -std=c++17 -O2 -Wall -Wextra -fsanitize=address,undefined -fno-sanitize-recover=all \
  -Itools/native/common -I"$C3D_DIR" "$bench/test.cpp" -o /tmp/venturi-lp
/tmp/venturi-lp
```

Se o ring de logs girar, procure as linhas `[CLRN] VL20` no log persistente
do kernel depois do flush. O modo 1 usa a malha densa direta e o 2 usa cache.
O lote zero escolhe os HP. O host reconta a geometria por 12.000 quadros e
compara os 475.136 pixels de cada quadro amostrado nos dois caminhos.
