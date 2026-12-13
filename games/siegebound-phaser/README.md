# Siegebound — Physics Prototype

Protótipo técnico de um artillery game 2D inspirado no loop de mira/potência/vento de Gunbound e na destruição de terreno de Worms, mas com máquinas de cerco atravessando diferentes eras.

## Objetivo desta versão

Validar **game feel** antes de construir multiplayer, contas, progressão, arte final ou backend:

- balística customizada com timestep fixo;
- vento por turno;
- diferenças reais entre máquinas;
- terreno com máscara de ocupação determinística e crateras circulares;
- crateras e dano por distância;
- movimentação limitada por turno;
- turnos com limite de 20 segundos e troca automática;
- iniciativa determinística por linha do tempo, com custo da máquina, arma e tempo gasto;
- três armas data-driven por máquina (Primary, Secondary e Signature);
- prévia dos próximos jogadores na fila de iniciativa;
- máquina de fases de turno explícita, além da compatibilidade com o fluxo legado;
- condições de campo, Crew Actions e comandos normalizados;
- eventos de jogo, seed configurável, fita de comandos e replay executável;
- renderização Phaser 4 inteiramente vetorial/procedural;
- eras como configuração de dados;
- trajetória de debug ativável;
- regras de jogo desacopladas do renderer.

## Requisitos

- Node.js 20.19+ (ou 22.12+)
- npm

## Rodar

```bash
npm install
npm run dev
```

Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

### Testar em um telefone na rede local

```bash
npm install
npm run dev:host
```

Conecte computador e telefone à mesma LAN/Wi-Fi e abra no telefone a URL
**Network** impressa pelo Vite (por exemplo, `http://192.168.x.x:5173`; não copie
esse exemplo literalmente). Se necessário, libere a porta do Vite no firewall
local. O jogo móvel funciona em paisagem. `?touchUi=1` habilita os controles de
toque para teste no desktop e `?viewportDebug=1` registra perfil e safe areas.

## Testes e build

```bash
npm test
npm run build
```

## Controles

| Tecla | Ação |
|---|---|
| `←` / `→` | mover a máquina ativa para frente/trás |
| `↑` / `↓` | alterar ângulo |
| `Space` (segurar) | carregar potência por até 7 segundos |
| `Space` (soltar) | disparar com a potência carregada |
| `1` / `2` / `3` | selecionar Primary / Secondary / Signature |
| `Q` | passar o turno, aplicando custo de iniciativa |
| `M` | trocar a máquina do jogador atual |
| `N` | carregar a próxima fase |
| `T` | trocar era, tema e roster de teste |
| `P` | ligar/desligar previsão de trajetória (debug) |
| `R` | reiniciar a fase atual (estado completo da partida) |

Para o overlay técnico, use `?debug=1`. Ele mostra FPS, delta, timestep fixo,
fase de turno, vento, máquina e velocidade/posição do projétil.

Cada turno dura 20 segundos. O contador fica no topo direito e fica vermelho nos últimos 5 segundos. O mostrador direcional de vento ao lado indica a direção e a intensidade aproximada. O disparo soma à linha do tempo o `baseDelay` da máquina, o `delay` da arma e o tempo gasto no turno; por isso uma ação barata pode colocar o mesmo jogador novamente na frente.

Se o tempo terminar durante o carregamento, a carga é cancelada e um Pass é confirmado antes de a iniciativa avançar. Empates exatos na linha do tempo favorecem o menor `playerId` (P0). `R` reconstrói terreno, máquinas, HP, posições, iniciativa, condições, projétil, vencedor, relógio, arma selecionada e movimento da fase atual; `N` avança para a próxima fase.

As condições atuais aparecem como `FIELD → NEXT FIELD` no topo. Elas são determinísticas por semente e alteram o disparo: Strong Gust, Wind Shift, Thermal Updraft, Heavy Rain e Supply Restriction.

## Máquinas do protótipo

- **Ballista** — trajetória baixa, rápida e precisa; Heavy Bolt, Split Bolt e Piercing Lance.
- **Onager** — perfil equilibrado; Stone, Stone Cluster e Siege Boulder.
- **Traction Trebuchet** — arco mais alto e maior influência do vento; Sling Stone, Double Sling e Fire Pot.
- **Counterweight Trebuchet** — pesado, destrutivo e com grande cratera; Heavy Stone, Demolition Shot e Great Boulder.

Os valores são **gameplay tuning**, não uma tentativa de simulação histórica fiel.

## Fases do protótipo

- **Open Field** — campo aberto, com contato visual direto.
- **Long Ridge** — mapa mais extenso, que pode exigir o radar.
- **Hidden Basin** — máquinas distantes e frequentemente ocultas pelo relevo.

Pressione `N` para alternar entre as fases. Quando o relevo ou a distância impedem o contato visual, o radar quadrado aparece no canto inferior esquerdo com a posição dos dois jogadores.

## Arquitetura

O detalhamento da Combat Foundation V2 está em
[`docs/combat-foundation-v2.md`](docs/combat-foundation-v2.md).

```text
src/
├── core/       # matemática, terrain, RNG, tipos; sem Phaser
├── data/       # catálogo de eras e máquinas
├── game/       # estado e regras da partida
├── render/     # desenho das máquinas
├── scenes/     # integração Phaser / input / rendering
└── ui/         # HUD
docs/           # direção de game design e decisões do protótipo
```

A regra principal é: **`core` não depende de Phaser**. Isso permite no futuro executar a mesma simulação no servidor autoritativo, em testes, replays e bots.

## Decisões intencionais

### 1. Não usamos Arcade Physics/Matter/Box2D para o projétil

O projétil usa integração própria com fixed timestep (`1/120 s`). Para um artillery game competitivo, a física principal precisa ser simples, previsível, testável e reproduzível.

### 2. Occupancy mask como autoridade

`HeightmapTerrain` mantém uma `Uint8Array` de ocupação como fonte única de
colisão e destruição. `surface`/`getHeightAt()` são uma projeção compatível para
renderização e posicionamento; o renderer nunca é consultado para decidir
colisão. `subtractCircle()` já suporta cavernas e overhangs futuros sem mudar a
API do core.

### 3. Limite core/presentation

O game-core é autoritativo. Phaser apresenta o estado, mas não determina
resultados de gameplay. O timestep permanece fixo em `1/120 s`; câmera, VFX,
HUD, partículas e animações não podem alterar a simulação.

### 4. Sem assets

Tudo é desenhado com `Phaser.GameObjects.Graphics`. O objetivo é provar física, leitura visual e game design. Arte 2D/3D pré-renderizada entra depois.

## Próximas milestones sugeridas

1. Migrar completamente a compatibilidade legada para as fases V2 da `TurnStateMachine`.
2. Expandir estratégias de armas com piercing, bouncing e delayed explosion.
3. Expor preview detalhado de `nextActionAt` no HUD e serializar initiative state.
4. Integrar eventos ao VFX/câmera em vez de depender de leituras de frame.
5. Otimizar dirty rectangles do renderer de terreno.
6. Extrair `game-core` para um package independente.
7. Só então adicionar Colyseus e transformar o servidor em autoridade da partida.
8. Criar assets no Blender e exportar sprites/atlases ortográficos para Phaser.

## Nota sobre as eras

Para não forçar todas as máquinas em um único período histórico, o projeto já trata `Era` e `Machine` como dados separados. Isso permite campanha/mapas por período e, em modos arcade, liberar cross-era matchups deliberadamente estilizados.

### Visual vertical slice architecture

Battle presentation is split into data-driven backdrop layers, revision-aware terrain, replaceable machine views, projectile presentation, cosmetic effects, an artillery-specific camera director and fixed HUD. The `hidden-basin` stage provides the procedural **High Medieval Forest Siege** preset. See [`docs/art-direction.md`](docs/art-direction.md) for layer order and the future asset pipeline.
## Mobile presentation policy

Mobile play is landscape-only. The application pauses its local match timer, simulation, and held inputs while the orientation guard or How To Play overlay is visible. The match is not reset when orientation changes. A future networked multiplayer mode will require a server-authoritative orientation and timer policy so rotating a device cannot be used to pause a competitive turn.
