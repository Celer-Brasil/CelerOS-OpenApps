# Venturi

Laboratório de voo 3D para a Guition S31 com tela de 1024 × 600. O piloto
automático segue a curva dos arcos. Arraste sobre a cena para pilotar, passe
o centro da nave pelos arcos e toque em **MANUAL** para retomar a rota.
**TELA** muda a resolução da área 3D. O seletor superior alterna os caminhos
de vídeo. **PAUSA** congela a cena para comparar perfis no mesmo instante.

O cenário é próprio. As referências são o
[relato da equipe sobre a economia de polígonos](https://www.nintendo.com/en-gb/News/2017/September/Nintendo-Classic-Mini-SNES-developer-interview-Volume-1-Star-Fox-Star-Fox-2-1273086.html)
e a [entrevista sobre o voo para a frente](https://shmuplations.com/starfox/).
A câmera segue a nave, as margens usam fatias em profundidade e a rolagem
gira os vértices da nave antes da projeção em perspectiva. O desenho usa
cores por face, neblina por profundidade e ordem do pintor, sem texturas nem
z-buffer. A ordem é específica para essa rota. Não há colisão com os penhascos.

## Instalação de bancada

O app ES5 em `projects/Venturi/app` funciona no firmware padrão.
Para o pacote acelerado, use o [perfil CLRN da Guition](https://github.com/Celer-Brasil/CelerOS/blob/main/boards/guition-s31/README.md#experimental-clrn-loader-from-microsd-or-littlefs)
apenas em bancada com apps e microSD confiáveis. Ele permite código
privilegiado na PSRAM. A OTA padrão desativa o carregador.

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

## Medição na Guition

CelerOS 1.22.0 (API 68), CPU a 320 MHz, PSRAM a 200 MHz e `rgb_hz=46`. O
painel leva cerca de 21,55 ms por varredura, então 46,4 FPS é o teto desse
perfil. O Venturi 0.5.0 mostra de 1544 a 1805 triângulos por quadro em
1 198 quadros do voo automático simulado. O contador inclui apenas os que
tocam a tela, mesmo se cobertos por outros.

Perfil SIMD em 2026-12-27, janelas de cerca de dois segundos após a
transição de tela. `work` é o tempo de desenho sem a espera pela troca.

| Área 3D | FPS | Desenho médio | Pico |
| --- | ---: | ---: | ---: |
| 512 × 288 | 46,4 | 7,3 a 7,7 ms | 9,1 ms |
| 704 × 396 | 46,4 | 10,0 a 11,3 ms | 12,5 ms |
| 1024 × 464 | 46,4 | 14,5 a 15,7 ms | 17,2 ms |

Em 1024 × 464, dois trechos seguidos de 1 000 VSYNC tiveram 997 e 1 000
trocas, sem underrun ou timeout. A mudança de tela ainda causa um intervalo de
até 43 ms. Acima de uns 18 ms de `work` começam a faltar quadros.

O delta escreve cerca de 65 800 pixels por quadro em 1024 × 464, em 377 KB de
linhas de cache. Um redesenho completo da área teria 475 136 pixels.

### Como o quadro é feito

1. **Projeção em dois núcleos.** Um projeta céu, montanhas e a metade distante
   do vale, o outro a metade próxima, a nave e os arcos. Cada triângulo é
   preparado uma vez. A malha e a luz por face vêm prontas de uma tabela.
2. **Faixas de 8 linhas.** Cada primitiva entra na lista das faixas que toca.
   O corte entre os núcleos segue o tempo de cada um no quadro anterior.
3. **Da frente para trás.** Uma máscara de bits por linha descarta pixels já
   cobertos. Outra, por faixa, descarta a primitiva inteira sem buscá-la na
   PSRAM. Um mapa de bits marca onde a cor muda.
4. **Delta exato.** Os trechos são comparados com o que aquele buffer mostrava
   duas trocas atrás. Só os pixels diferentes são escritos, e o histórico é
   atualizado no lugar. Linhas com mais de 126 trechos são redesenhadas.

### O que limita

A cache de dados de 64 KB é dividida pelos dois núcleos, e a falta de um atrasa
o outro. A pintura levou 21,2 ms em um núcleo e 14,6 ms em dois. Uma linha
buscada na PSRAM custa cerca de 180 ciclos. Por isso reduzir memória rende mais
que reduzir conta: histórico no lugar e cor em 8 bits tiraram 2 ms, enquanto
cortar 21% dos trechos pintados não mudou o tempo. Não ajudaram:

- escrever pelo endereço sem cache da PSRAM, que custa 64 ciclos por palavra e
  só compensa até 4 pixels;
- mover as fatias distantes a cada dois quadros, porque o delta compara com
  duas trocas atrás.

### Perfis e log

- **SIMD** é o padrão nas três áreas. **PPA** preenche a água e redesenha
  tudo. **DMA2D** usa um quadro intermediário. **1 CPU** e **2 CPU** pintam de
  trás para a frente, sem máscaras, e servem de referência de pixels. **JS**
  mantém a cena simples original e não serve para comparar tempos.
- O log cobre as seis primeiras janelas após iniciar, retomar ou mudar o
  modo. `flags` soma 1 para duas tarefas, 2 para PPA, 4 para DMA2D e 8 para
  painel direto. `simd` confirma stores vetoriais. `work` traz média e pico
  em ms, `max` o maior intervalo e `over25` os intervalos acima de 25 ms.
  `swap` e `reuse` confirmam a troca e o delta.

Capturas com o voo em movimento atravessam várias trocas de buffer e
mostram bordas serrilhadas que não existem no painel. Pause antes de capturar.

## Testes no host

```sh
node projects/Venturi/check.js
g++ -I"$(python3 tools/sdk.py c3d)" -std=c++17 -Wall -Wextra -O2 -fsanitize=address,undefined -fno-sanitize-recover=all \
    projects/Venturi/native/test.cpp -o /tmp/venturi-test
/tmp/venturi-test
```

O teste C++ simula o envio das faixas, o PPA e a cópia DMA. O código
XespV e as duas tarefas simultâneas são exercitados na placa. Para repetir
a comparação de pixels, pause em 1024 × 464, capture SIMD e 1 CPU com
`celerctl screencap` e compare o retângulo de origem (0, 66).
