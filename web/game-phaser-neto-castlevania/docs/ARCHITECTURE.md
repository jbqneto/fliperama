# Arquitetura

## Responsabilidades

### Scenes

Coordenam carregamento, composição do nível e ciclo de vida do Phaser.
Não devem concentrar regras detalhadas do jogador ou dos inimigos.

`MenuScene` e `CreditsScene` são responsáveis pela navegação fora da partida.
Os elementos visuais reutilizáveis do menu vivem em `ui/`, para que botões e
fundo não sejam duplicados entre cenas.

### Entities

Representam objetos do jogo com identidade e comportamento próprio.

O jogador e os inimigos mantêm suas regras de movimento fora da cena. A cena
somente conecta suas entidades aos grupos de colisão do nível.

### Controllers

Traduzem entrada do jogador em comandos e transições de estado.

### Config

Centraliza chaves de assets, animações e parâmetros globais.

### Levels e World

`levels/level-one.ts` descreve o conteúdo do estágio: fundos, sólidos, spawns
de inimigos e regra de queda. `world/LevelBuilder.ts` transforma essas
definições em objetos visuais e corpos estáticos do Arcade Physics.

O registro em `levels/levels.ts` permite que `LevelScene` seja reutilizada por
várias fases. Um `exit` com `nextLevelId` faz a transição com fade e reinicia a
cena usando a definição da próxima fase.

`levels/level-validation.ts` concentra as regras verificáveis das definições
de fase. A suíte Vitest impede que entradas como sólidos duplicados, spawns
fora do mundo ou transições sem saída cheguem ao navegador.

Para inserir terreno, plataformas ou objetos sólidos, adicione um item em
`solids`. Espaços entre itens de terreno são buracos físicos; o jogador e os
inimigos caem por eles. O jogador retorna ao spawn após ultrapassar
`fallLimit`.

## Estado atual

O protótipo ainda usa sólidos declarados em TypeScript. Quando a movimentação
estiver estabilizada, essas definições poderão ser substituídas por um mapa
Tiled em JSON sem mover a lógica de entidades para `LevelScene`.

Não adotar ECS, DDD completo ou arquitetura distribuída nesta fase.
