# Visor 3D na Guition S31

Aplicativo da Loja para a Guition S31 com CLRN para inspecionar arquivos glTF 2.0 binários
(`.glb`) em `/sd/modelos`. A geometria vem do próprio arquivo no cartão.
O [Celer 3D](https://github.com/Celer-Brasil/C3D) renderiza a cena com z-buffer, dois núcleos
e troca de buffers quando o firmware oferece SWP1.

## Usar

- Toque no contador entre as setas para abrir a galeria. As setas trocam
  o modelo. Arraste para orbitar, faça pinça para ampliar e toque no centro
  entre os botões de zoom para restaurar a câmera.
- **Material** alterna entre Estúdio, Cor base, Argila, Rasante e Foco.
  Rasante usa duas luzes direcionais de cores diferentes para destacar
  relevos. Foco usa um cone de luz apontado para o centro do modelo.
- **Tela** começa em Auto. Durante o giro ou arraste, quatro quadros
  acima de 18 ms ativam a escala 2× do C3D. Após 30 quadros abaixo de
  9 ms ou ao encerrar o movimento, o visor volta à resolução nativa.
  A escala automática funciona também em tela cheia e independe do PPA.
  Para comparar perfis fixos, selecione PPA 2x, 736 × 600, 640 × 520 ou
  512 × 416. O PPA fica disponível quando há memória e suporte no firmware.
- O botão ao lado do giro ocupa 1024 × 600. Um toque simples na cena
  traz os controles de volta. Para sair, deslize do centro da borda inferior e toque em Início. Em sistemas com a barra antiga, use o X.
- FPS mede quadros apresentados pelo app. O tempo em ms usa o contador
  de ciclos do C3D a **320 MHz** e exclui o tempo de espera pela troca.
  Faces conta os triângulos enviados para rasterização, inclusive os
  que depois ficam ocultos. Descartes indicam falta de espaço nos lotes.
  O log `VISOR` também informa se o segundo núcleo e o swap estão ativos.

## Instalação

Requer o perfil de bancada [CLRN da Guition](https://github.com/Celer-Brasil/CelerOS/blob/main/boards/guition-s31/README.md#experimental-clrn-loader-from-microsd-or-littlefs)
e o toolchain RISC-V do ESP-IDF. Na raiz do CelerOS-OpenApps, com PORT apontando
para a Guition confirmada e pareada, execute

```sh
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" devices -l
bash projects/Visor3D/build.sh
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" apps install --sd build-visor3d/Visor3D
```

Crie `/sd/modelos` se necessário e coloque os GLBs diretamente nessa
pasta. Reabra o visor para atualizar a lista. O catálogo e as miniaturas
são opcionais. Para recriar as oito amostras locais com Node, g++ e
libpng, use os comandos abaixo. O script lê `samples.json`, testa o mesmo
importador JS e o rasterizador C++ com sanitizadores, e gera as miniaturas
no PC. Os GLBs originais do VaelGo são opcionais e precisam ser fornecidos à parte. Os arquivos gerados são
locais e ficam fora do pacote do app.

```sh
bash projects/Visor3D/samples.sh ../VaelGo/assets/meshes/cenario
for f in build-visor3d/modelos/*; do
    python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" push "$f" "/sd/modelos/$(basename "$f")" || break
done
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" apps run Visor3D
python3 "$(python3 tools/sdk.py sdk)/tools/celerctl.py" -p "$PORT" logcat --dump | grep 'VISOR '
```

## Formato e orçamento

O JS percorre a cena padrão com matrizes locais ou TRS. O módulo nativo
confere os intervalos do BIN, centraliza o modelo e transforma Y para cima
em Z para cima. O visor pede 2604 KiB de scratch. Se o bloco não couber, tenta
2304 KiB e desativa apenas o modo PPA. Durante a leitura, o GLB ocupa
o espaço que será usado pelos lotes temporários de desenho. A opção
`C3D_VERTEX_RGB` acrescenta RGB linear depois dos vértices de cada lote
em memória. A iluminação ocupa 12 bytes por vértice na parte livre do
lote de dados. Quando falta espaço, os lotes restantes usam iluminação
dinâmica. O log mostra quantos lotes usam o cache e os indicadores
`sram`, `simd` e `ppa`. O formato padrão dos pacotes C3M1 permanece igual.

- Até 1 MiB por GLB, JSON de 64 KiB, um BIN embutido, 64 primitivas
  e 12.288 triângulos no total. Até 65.536 posições por primitiva.
- Triângulos com ou sem índices, posições FLOAT, normais FLOAT opcionais
  e COLOR_0 RGB ou RGBA em FLOAT ou inteiros de 8 ou 16 bits normalizados.
  Sem normais, usa a normal da face.
- Visualização estática com baseColorFactor, cor por vértice e doubleSided.
  Sem texturas, transparência, animações, deformação por ossos, morphs,
  compressão, accessors esparsos ou arquivos externos.
