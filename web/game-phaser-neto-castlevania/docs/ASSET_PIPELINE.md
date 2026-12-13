# Pipeline de assets

## Origem

A imagem-base foi criada por IA a partir de fotografias fornecidas pelo
próprio usuário.

## Processamento aplicado no scaffold

1. preservação da imagem original;
2. remoção do fundo verde por chroma key;
3. detecção do maior componente conectado em cada recorte;
4. redimensionamento com nearest-neighbor;
5. alinhamento em células de `224 × 160`;
6. montagem de uma spritesheet `4 × 4`;
7. criação de metadados com índices das animações.

## Limitação

Geração de imagem não garante continuidade perfeita entre frames. A
spritesheet é adequada para prototipação, não para arte final.

## Fluxo recomendado

1. abrir `player-spritesheet.png` no Aseprite;
2. importar como grade de `224 × 160`;
3. corrigir um frame por vez;
4. manter os pés na mesma linha;
5. usar onion skin;
6. limitar a paleta;
7. exportar novamente sem interpolação.
