# Venturi

Laboratório de voo 3D para a Guition S31 com tela de 1024 × 600. O piloto
automático segue a curva dos arcos. Arraste sobre a cena para pilotar, passe
o centro da nave pelos arcos e toque em **MANUAL** para retomar a rota.
**TELA** muda a resolução da área 3D. O seletor superior alterna os caminhos
de vídeo. **PAUSA** congela a cena para comparar perfis no mesmo instante.

A versão da Loja requer a Guition S31 com CLRN. Para sair, deslize do centro da borda inferior e toque em Início.

A versão nativa usa o [C3D](https://github.com/Celer-Brasil/C3D) em modo
ordenado. O motor projeta a nave, monta as listas por faixa e entrega as
imagens ao painel. A rota, os modelos, o piloto e o HUD ficam no Venturi.
O cenário é próprio. As referências são o
[relato da equipe sobre a economia de polígonos](https://www.nintendo.com/en-gb/News/2017/September/Nintendo-Classic-Mini-SNES-developer-interview-Volume-1-Star-Fox-Star-Fox-2-1273086.html)
e a [entrevista sobre o voo para a frente](https://shmuplations.com/starfox/).
A câmera segue a nave, as margens usam fatias em profundidade e a rolagem
gira os vértices da nave antes da projeção em perspectiva. O desenho usa
cores por face, neblina por profundidade e ordem do pintor, sem texturas nem
z-buffer. A ordem é específica para essa rota. Não há colisão com os penhascos.

O [ensaio VenturiLP](bench/README.md) usa um pacote APP1 separado para medir
mais de 20 mil faces com simulação de aves no núcleo LP da Guition S31.

## Instalação de bancada

O app ES5 em `projects/Venturi/app` funciona no firmware padrão.
Para o pacote acelerado, use o [perfil CLRN da Guition](https://github.com/Celer-Brasil/CelerOS/blob/main/boards/guition-s31/README.md#experimental-clrn-loader-from-microsd-or-littlefs)
apenas em bancada com apps e microSD confiáveis. Ele permite código
privilegiado na PSRAM. A OTA padrão desativa o carregador.

Use uma versão do C3D com `Geometry::PreparedRibbon` e `core/water.h`.
Se o submódulo do SDK ainda for anterior a essa API, exporte `C3D_DIR`
com o caminho do checkout atualizado.

Na raiz do CelerOS-OpenApps, com o toolchain do ESP-IDF 6.2-beta1 e PORT apontando
para a porta ou IP pareado da Guition, execute

```sh
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" devices -l
bash projects/Venturi/build.sh
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" apps install --sd --run build-venturi/Venturi
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" logcat --dump | grep 'VENTURI '
```

O diretório gerado leva o manifesto nativo, o JS e `flight.bin`. O app
reserva 1152 KiB de scratch para CIO1, o maior quadro intermediário DMA2D e as
listas de primitivas.
A troca sincronizada requer o firmware CLRN com SWP1.
O build do app não altera o firmware. Em firmware anterior, confira o log.
Com `swap=0`, a escrita direta pode atingir o buffer que está em varredura.

## Medição na Guition com a versão 0.9.0

CelerOS 1.22.0 (API 68), CPU a 320 MHz, PSRAM a 200 MHz e `rgb_hz=46`. O
painel leva cerca de 21,55 ms por varredura. A versão 0.9.0 abre em 1024 × 464.
O perfil padrão é SIMD com troca sincronizada e dois núcleos.

Medições em voo automático na placa. Cada série inclui cinco janelas de
aproximadamente dois segundos após a primeira janela de abertura ou transição.
A linha de 1024 × 464 reúne duas séries iniciadas ao abrir o app e ao voltar
da área menor. O tempo de desenho exclui a espera pela troca.

| Área 3D | Triângulos por quadro | FPS por janela | Desenho médio por janela | Pico |
| --- | ---: | ---: | ---: | ---: |
| 512 × 288 | 10.270 a 10.499 | 45,4 a 46,4 | 8,7 a 9,2 ms | 13,5 ms |
| 704 × 396 | 10.504 a 10.725 | 46,4 | 11,5 a 12,3 ms | 14,0 ms |
| 1024 × 464 | 10.546 a 10.818 | 44,9 a 46,4 | 16,3 a 17,6 ms | 19,1 ms |

A primeira janela de 1024 × 464 marcou 44,4 FPS na abertura e 45,1 FPS ao
voltar da área menor. Nas dez janelas seguintes das duas séries houve cinco
intervalos acima de 25 ms. O maior chegou a 43 ms.

No voo contínuo em 1024 × 464, o contador RGB passou de 163.789 para 167.767
trocas entre as varreduras 208.000 e 212.000. Foram 3.978 trocas em
86,215 segundos, **46,14 FPS** de média, sem underrun nem timeout.
Na pausa, os 475.136 pixels da área 3D foram idênticos em SIMD e 1 CPU.

O contador de 14 bits informa as faces submetidas antes da oclusão.
Ele exclui faces de área projetada zero e caixas fora da tela. A superfície
do rio usa 55 faixas de 26 painéis, o sol usa 30 de 30 e cada turbina usa
12 de 10. Cada painel tem duas faces com cores independentes. A medição
inclui as faixas pré-projetadas e é específica para uma cena ordenada.
Um modelo GLB arbitrário com z-buffer tem um custo diferente.

### Água e luz

Na versão nativa 0.10.0, arraste para a parte inferior da tela e faça
uma curva. A nave projeta a sombra no rio abaixo de 26 unidades de altura.
Ao se aproximar da água, cada asa levanta uma faixa de espuma que acompanha
a inclinação. O próximo arco também aparece refletido na água. A versão
ES5 continua disponível para placas sem o módulo nativo.

O Venturi e o shader Water do C3D usam as funções de `core/water.h`.
O rio distante recebe duas ondas, suas normais, o reflexo do céu pelo
efeito Fresnel e o brilho especular de Blinn. O jogo calcula as cores por
painel quando a resolução muda. A cada quadro, recalcula as cristas perto da
nave, os reflexos das velas e a faixa de luz sob o sol. A fase depende da
distância percorrida e congela durante a pausa. O voo usa reflexos locais,
sem uma segunda renderização de toda a cena.

A luz direcional também ilumina as encostas e o vidro da cabine. O vale
guarda os tons por face e a cabine muda de brilho com a inclinação da nave.

### Como o quadro é feito

1. A cena entrega duas listas ao C3D. Um núcleo projeta a parte distante
   e o outro projeta a parte próxima e a nave. O corte fica na fatia 13.
   Ao mudar de resolução, o Venturi prepara as faixas das nuvens, dos
   reflexos na água, do sol e dos bocais da nave. `ribbonRef` desloca as
   faixas sem copiar as colunas. O motor reconta as faces quando a faixa
   ultrapassa as laterais da tela.
2. O C3D distribui as faces por faixas de oito linhas. Cada núcleo trabalha
   com uma faixa própria. A reserva de 36 KiB de SRAM é opcional.
3. A pintura percorre a cena da frente para trás. Máscaras de cobertura
   descartam pixels já resolvidos. Nas faixas livres
   o C3D marca a cobertura de uma vez e registra só as mudanças de cor.
4. O motor compara os trechos com o mesmo buffer de duas trocas atrás.
   O início igual de cada linha dispensa gravação. Acima de 222 trechos o motor refaz a linha.

### Perfis e log

- **SIMD** é o padrão nas três áreas. **PPA** preenche a água e redesenha
  tudo. **DMA2D** usa um quadro intermediário. **1 CPU** e **2 CPU** pintam de
  trás para a frente, sem máscaras, e servem de referência de pixels. **JS**
  mantém a cena simples original e não serve para comparar tempos.
- O log cobre as seis primeiras janelas após iniciar, retomar ou mudar o
  modo. `flags` soma 1 para duas tarefas, 2 para PPA, 4 para DMA2D e 8 para
  painel direto. `simd` confirma stores vetoriais. `work` traz média e pico
  em ms, `max` o maior intervalo e `over25` os intervalos acima de 25 ms.
  `tris` traz mínimo e máximo. `swap` e `reuse` confirmam a troca e o delta.

Capturas com o voo em movimento atravessam várias trocas de buffer e
mostram bordas serrilhadas que não existem no painel. Pause antes de capturar.

## Testes no host

```sh
node projects/Venturi/check.js
g++ -I"$(python3 tools/sdk.py c3d)" -std=c++17 -Wall -Wextra -O2 -fsanitize=address,undefined -fno-sanitize-recover=all \
    projects/Venturi/native/test.cpp -o /tmp/venturi-test
/tmp/venturi-test
```

O teste C++ reconta os triângulos de cada faixa pelas coordenadas em
12.000 posições por resolução. Os mínimos foram 10.227, 10.447 e 10.534
triângulos em ordem crescente de largura. O teste também compara 2.007
quadros em cinco caminhos. Ele simula o envio das faixas, o PPA e a cópia DMA. O código
XespV e as duas tarefas simultâneas são exercitados na placa. Para repetir
a comparação de pixels, pause em 1024 × 464, capture SIMD e 1 CPU com
`celerctl screencap` e compare o retângulo de origem (0, 66).
