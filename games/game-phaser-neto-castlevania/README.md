# Neto: Caçador das Sombras

Scaffold inicial de um jogo de plataforma 2D em **Phaser 4 + TypeScript + Vite**.

O projeto já abre uma cena jogável com:

- tela inicial, créditos e navegação por botões;
- personagem baseado na imagem criada nesta conversa;
- spritesheet transparente processada para células de `224 × 160`;
- movimento lateral;
- caminhada e corrida;
- pulo;
- agachamento;
- animação inicial de ataque;
- inimigos que patrulham o terreno;
- ataque com alcance, recuo e efeito visual de impacto;
- contato com inimigos causa recuo e invulnerabilidade visual temporária;
- câmera lateral;
- terreno, plataformas e objetos sólidos configuráveis;
- buracos com reinício do jogador após a queda;
- uma segunda fase, carregada ao alcançar o portão no fim da primeira;
- estrutura separada por configuração, cenas e entidade do jogador.

## Requisitos

- Node.js 22.12 ou superior
- npm

## Executar

```bash
npm install
npm run dev
```

Acesse o endereço exibido pelo Vite, normalmente:

```text
http://localhost:5173
```

## Comandos

### Menu

| Ação | Tecla |
|---|---|
| Iniciar | `Enter` ou botão `INICIAR` |
| Abrir créditos | `C` ou botão `CRÉDITOS` |
| Voltar dos créditos | `Esc` ou botão `VOLTAR` |

### Durante o jogo

| Ação | Tecla |
|---|---|
| Mover | Setas esquerda / direita |
| Correr | `Shift` |
| Pular | `Espaço` ou seta para cima |
| Agachar | `S` ou seta para baixo |
| Atacar | `A` |

Um inimigo dentro do alcance à frente do herói é empurrado para trás ao ser
atingido. Sem um ataque ativo, o contato empurra o herói para trás e ambos os
impactos piscam entre alpha `1` e `0.5`.

## Build

```bash
npm run build
npm run preview
```

## Testes

```bash
npm test
```

Os testes verificam as definições das fases, a ligação da saída da primeira
fase à segunda, os assets da Fase 2 e erros de configuração como sólidos com
ids duplicados. Use `npm run test:watch` durante o desenvolvimento.

## Assets do personagem

```text
public/assets/characters/player/
├── player-reference-green.png
├── player-spritesheet.png
└── player-spritesheet.meta.json
```

`player-reference-green.png` é a imagem original criada por IA.

`player-spritesheet.png` é uma versão derivada, com fundo transparente,
frames regularizados e pronta para carregamento por `load.spritesheet()`.

## Assets de inimigos

```text
public/assets/characters/enemies/
├── enemy-zoombie-sprite-reference-green.png
├── enemy-zoombie-spritesheet.png
└── enemy-zoombie-spritesheet.meta.json
```

`enemy-zoombie-spritesheet.png` preserva as poses da referência, remove o
fundo verde e fica pronta para carregamento por `load.spritesheet()`.

## Montagem do nível

O arquivo `src/game/levels/level-one.ts` concentra o conteúdo do nível:

- `backgroundLayers`: cor, formas parallax ou imagens já carregadas;
- `solids`: terreno, plataformas e objetos com colisão;
- `enemySpawns`: posição e área de patrulha dos inimigos;
- `fallLimit`: altura em que a queda reinicia o jogador.

Para inserir um fundo de imagem, carregue seu asset em `PreloadScene` e adicione
uma layer do tipo `image`. Para criar um buraco, divida o terreno em dois
blocos e mantenha o espaço entre eles sem um item em `solids`.

As fases disponíveis estão em `src/game/levels/`. A primeira (`level-one.ts`)
define `nextLevelId: 'level-two'` e um `exit`; tocar no portão inicia a segunda
fase com seu próprio fundo e terreno. A arte de `public/assets/backgrounds/`
e `public/assets/terrain/` foi gerada por IA como material de protótipo e deve
passar por revisão antes de uma versão final.

A spritesheet ainda é um **asset de protótipo**. As poses vieram de uma
geração por IA e precisam de revisão manual no Aseprite antes de serem
consideradas animações finais. Em particular, revise:

- alinhamento dos pés;
- volume da capa entre frames;
- posição das mãos;
- continuidade do chicote;
- iluminação e paleta;
- hitbox visual do ataque.

## Estrutura

```text
src/
├── main.ts
├── style.css
└── game/
    ├── config/
    │   ├── asset-keys.ts
    │   ├── game-config.ts
    │   └── player-animations.ts
    ├── entities/
    │   ├── enemy/
    │   └── player/
    │       ├── Player.ts
    │       ├── PlayerController.ts
    │       └── PlayerState.ts
    ├── levels/
    │   └── level-one.ts
    ├── scenes/
    │   ├── BootScene.ts
    │   ├── CreditsScene.ts
    │   ├── LevelScene.ts
    │   ├── MenuScene.ts
    │   └── PreloadScene.ts
    ├── ui/
    │   ├── MenuBackdrop.ts
    │   └── MenuButton.ts
    └── world/
        └── LevelBuilder.ts
```

## Próxima entrega recomendada

Não adicione inventário, progressão ou múltiplas fases ainda. Primeiro:

1. revisar e estabilizar a animação de caminhada;
2. ajustar aceleração, desaceleração, gravidade e altura do pulo;
3. definir hitbox e hurtbox;
4. implementar dano e invulnerabilidade temporária;
5. criar uma animação de morte para o inimigo;
6. substituir os blocos provisórios por assets finais ou um mapa do Tiled.
