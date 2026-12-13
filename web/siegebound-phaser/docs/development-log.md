# Development Log

## 2026-08-18 — Item 1, fatia 1: leitura do impacto

### Alterações

- `ImpactEvent` agora informa o dano efetivamente aplicado a cada jogador em
  `damageByPlayer`.
- O feedback de impacto ganhou uma onda adicional, preenchimento de craterização
  e uma etiqueta flutuante com dano por jogador ou `MISS`.
- A etiqueta também mostra o raio da cratera e desaparece após a janela de
  leitura do impacto.
- A troca de turno agora repete o resultado em um banner global (`HIT`, dano
  total, `MISS` ou `WINS`), mantendo a leitura mesmo quando a câmera retorna ao
  próximo jogador.
- O disparo agora tem um clarão/anel de lançamento na boca da máquina, antes do
  rastro do projétil assumir a leitura do voo.
- Foi preservada a pausa/tremor de câmera existente; nenhuma regra física foi
  alterada.

### Validação

- `npm test -- --reporter=dot`: 23 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Mobile, fatia 2: readout de mira e movimento

### Alterações

- O HUD touch agora exibe acima dos controles a arma selecionada, o ângulo atual
  e o movimento restante (`MOVE N m`).
- O readout foi elevado para `BattleDepth.Hud`; antes o terreno cobria quase todo
  o texto em telas compactas.
- A tipografia e a posição foram ajustadas para preservar legibilidade sem
  interceptar os botões de movimento, mira, armas, passe e disparo.

### Validação QA

- Viewport 800×450 confirmou visualmente `HEAVY BOLT · ANGLE 34° · MOVE 95m`
  completo e separado dos controles.
- 25 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Determinismo, replay foundation e debug overlay

### Alterações

- O `GameModel` aceita seed explícita e expõe uma `ReplayTape` com estágio,
  timestamps e comandos ordenados.
- A fita registra movimento, ângulo, potência, arma, charge, disparo, passe e
  Crew Actions; o registro é separado do rendering.
- O HUD ganhou overlay opcional `?debug=1` com FPS, delta, timestep fixo,
  posição da máquina, vento, trajetória e posição/velocidade do projétil.

### Validação

- 33 testes passaram em 9 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.
- A reprodução automática de uma fita ainda é a próxima etapa desta fatia;
  atualmente o sistema já captura e serializa os comandos determinísticos.

## 2026-08-18 — Mobile, fatia 1: guia compacto e orientação

### Alterações

- O demo de carga do guia recebeu espaçamento responsivo adicional em telas
  compactas, evitando colisão com `RELEASE TO FIRE`.

### Validação QA

- Viewport 800×450: guia corrigido, HUD e controles touch visíveis dentro da
  área útil, com `PASS`, `HOLD TO FIRE`, armas, movimento e mira acessíveis.
- Viewport 450×800: guard de orientação confirmou `Rotate your device to play`.
- 25 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Combate local, fatia 3: confirmação de máquina, era e fase

### Alterações

- Trocar de máquina (`M`) agora mostra `P# · MACHINE READY` no banner de HUD.
- Trocar de era (`T`) confirma a era e o roster ativo, por exemplo `Age of
  Transition · Onager / Traction Trebuchet`.
- Avançar de fase (`N`) confirma o novo mapa e a era correspondente.
- Os banners são apenas apresentação; as transições continuam usando o modelo
  e o catálogo data-driven existentes.

### Validação QA

- Browser desktop confirmou visualmente os três estados: `P1 · ONAGER READY`,
  `Age of Transition · Onager / Traction Trebuchet` e `Long Ridge · Age of
  Transition`.
- 25 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

### Validação adicional

- `npm test -- --reporter=dot`: 24 testes passando após os contratos de
  `RESOLVE` observável e `MATCH_END` letal.
- `npm run build`: passando.
- `git diff --check`: passando.

### Validação final desta fatia

- `npm test -- --reporter=dot`: 23 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Combate local, fatia 2: reinício touch

### Alterações

- O touch ganhou um botão `RESET` que só aparece quando `GameModel.winner` deixa
  de ser `null`.
- O botão usa o mesmo comando compartilhado `resetCurrentStage()` do teclado,
  sem duplicar regra de reinício na apresentação.

## 2026-08-18 — Feedback de impacto, fatia 2: toast de resolução

### Alterações

- A HUD agora mantém por 1,8 s um toast de resolução com `MISS`, dano por jogador
  e raio da cratera.
- O toast usa o `ImpactEvent` do modelo e não altera a física nem cria uma
  segunda fonte de resultado.
- A formatação do resultado foi extraída para `summarizeImpact`, compartilhada
  por HUD, efeito world-space e banner, com teste de contrato para hit e MISS.
- O estado `RESOLVE` agora permanece observável por 350 ms antes da iniciativa
  avançar, sincronizando pausa de impacto, câmera, toast e troca de turno.
- Em caso de destruição, a mesma resolução vai diretamente para `MATCH_END`,
  preservando o impacto e evitando que o vencedor fique preso em `RESOLVE`.
- A exploração determinística encontrou configurações reproduzíveis de impacto
  (`Ballista`, ângulo baixo, potência entre 0.15 e 0.5), confirmadas pelo core;
  a sessão isolada seguinte do browser terminou em `about:blank`, portanto não
  foi contabilizada como aprovação visual do toast.

### Validação

- `npm test -- --reporter=dot`: 22 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

### Validação

- `npm test -- --reporter=dot`: 22 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

### QA visual

- A partida local foi iniciada no browser isolado sem erros de console.
- O HUD revelou que o novo texto de vento ultrapassava a borda direita; o texto
  foi corrigido para alinhamento pela direita e precisa de nova captura.
- O QA touch encontrou os controles invisíveis apesar de `visible=true`; a causa
  era `depth 30`, atrás do terreno (`depth 100`). Os controles foram movidos para
  `BattleDepth.Hud + 10`.
- Nova captura touch confirmou os controles de movimento, ângulo, armas, `PASS`
  e `HOLD TO FIRE` visíveis sobre o terreno.
- O estado `CHARGING 25%` e `RELEASE TO FIRE 25%` foi confirmado visualmente,
  sem erros de console.
- Aviso existente do bundle Phaser acima de 500 KB permanece sem alteração
  funcional.
- A primeira captura automatizada do canvas respondeu, mas apareceu preta após
  uma sessão instável do browser; isso permanece como pendência de QA visual e
  não é tratado como aprovação.
- Após o banner e o lançamento, a suíte foi repetida: 22 testes passando,
  build passando e `git diff --check` passando.
- A verificação visual encontrou e corrigiu um loop de `RESIZE`: o refresh de
  viewport chamava `scale.refresh()` dentro do próprio callback de resize. A
  chamada foi removida; o renderer `AUTO` foi preservado.
- O stack trace do Vite confirmou a recursão em `HowToPlay.layout →
  BattleScene.refreshViewport → ScaleManager.refresh → RESIZE`.
- Uma nova instância do servidor foi iniciada após a correção; o processo não
  emitiu erros, mas o browser automatizado não expôs um DOM/canvas nessa última
  sessão. A captura visual final continua pendente de execução em um browser QA
  funcional.
- Foi adicionada uma trava de reentrância no layout de viewport para proteger
  também chamadas futuras de fullscreen/orientação.

## 2026-08-18 — Item 2, fatia 1: vento efetivo no HUD

### Alterações

- O número e a direção exibidos no HUD agora usam `effectiveWind`, o mesmo valor
  aplicado pela simulação do projétil.
- O mostrador deixa de ocultar os efeitos de `Strong Gust`, `Wind Shift` e
  outras condições de campo.

### Validação

- `npm test -- --reporter=dot`: 22 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Item 2, fatia 2: estado de carga no HUD

### Alterações

- O indicador agora diferencia `POWER` em espera de `CHARGING` durante a carga.
- A barra usa destaque visual adicional enquanto o jogador segura o disparo.

### Validação

- `npm test -- --reporter=dot`: 22 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

### QA

- Aguardando validação visual/manual desta fatia: confirmar que o clarão de
  lançamento, `P# -N HP`, `MISS`, `CRATER N m` e o banner global são legíveis em
  desktop e mobile e que o feedback não encobre permanentemente a HUD.
- Parcialmente aprovado: guia, HUD desktop, HUD touch, vento efetivo, controles
  touch e estado de carga foram confirmados. Ainda falta capturar um impacto
  com etiqueta de dano/cratera para fechar o item 1 visualmente.
- A janela de leitura da etiqueta foi ampliada para 1,8 s, com fade gradual,
  para acompanhar a pausa de impacto e permitir validação visual consistente.
- Após essa alteração: `npm test -- --reporter=dot` passou com 22 testes,
  `npm run build` passou e `git diff --check` passou.
- A execução controlada de baixo ângulo confirmou visualmente o clarão de
  lançamento e a alteração persistente do heightmap (cratera). A etiqueta
  textual ainda não foi capturada em um frame estável de impacto.
- O banner global de resolução foi ampliado para permanecer 1,8 s na tela e
  usar destaque dourado em `HIT`/`WINS`, criando uma segunda leitura estável do
  resultado.

## 2026-08-18 — Combate local, fatia 1: resultado persistente

### Alterações

- Ao terminar a partida, a HUD agora mantém `PLAYER N WINS` e `PRESS R TO
  REMATCH` visíveis até o reinício.
- O overlay usa `BattleDepth` e permanece somente na apresentação; o estado do
  vencedor continua vindo do `GameModel`.

### Validação

- `npm test -- --reporter=dot`: 22 testes passando.
- `npm run build`: passando.
- `git diff --check`: passando.

### Histórico Git

- Não foi possível criar commit porque o ambiente bloqueia a escrita em
  `.git/index.lock`. O código e este log estão salvos no workspace.

## 2026-08-18 — QA do feedback de impacto e fechamento da fatia visual

### Alterações

- O resultado do impacto passou a ser apresentado por um único toast na HUD,
  removendo a etiqueta duplicada sobre o terreno.
- O resumo compartilhado continua sendo usado pelo toast e pelo banner de turno,
  mantendo dano, `MISS` e raio da cratera consistentes.
- O `RESOLVE` agora mantém uma pausa curta após a colisão e transita corretamente
  para `MATCH_END` quando o dano é letal.

### Validação QA

- Reprodução visual confirmou disparo, arco, impacto, craterização, dano e toast
  com `P2 -16 HP` e `CRATER 44m`; a captura anterior também revelou a duplicação
  que foi corrigida nesta fatia.
- A suíte final passou: 24 testes em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.
- A validação visual do overlay de vitória persistente e do botão `RESET` touch
  continua sendo o próximo gate do item 1; não foi marcada como aprovada sem uma
  partida letal reproduzida pelo QA.

### Refinamento encontrado pelo QA

- Durante a tentativa de eliminação em `Long Ridge`, o banner de turno e o toast
  de impacto foram observados sobrepostos na mesma faixa vertical.
- O toast foi reposicionado para uma faixa própria abaixo do banner, preservando
  as duas leituras sem colisão.
- Após o ajuste: 24 testes passaram, `npm run build` passou e `git diff --check`
  passou.
- A eliminação visual ainda não foi aprovada: os disparos controlados reproduzidos
  até aqui causaram impactos não letais ou autoimpactos antes do estado `MATCH_END`.
- O fluxo de vitória foi simplificado para manter somente o overlay persistente
  `PLAYER N WINS / PRESS R TO REMATCH`; o banner temporário de vitória foi removido
  para evitar uma segunda mensagem concorrente.
- O toast de dano/cratera permanece separado e temporário. Após essa alteração:
  24 testes passaram, o build passou e `git diff --check` passou.
- O QA executou um cenário determinístico temporário apenas em desenvolvimento e
  confirmou visualmente `PLAYER 1 WINS`, o toast `P2 -61 HP / CRATER 24m` e o
  botão `RESET` sem sobreposição, após o ajuste de seu posicionamento em relação
  às armas touch. O clique em `RESET` restaurou a partida para
  `P2 1000 / 1000` e removeu o overlay.
- O fixture temporário foi removido do código após a captura; a regra normal de
  jogo permanece inalterada. Com esse gate aprovado, o item 1 foi concluído.

## 2026-08-18 — Combate local, fatia 2: resolução entregue ao próximo turno

### Alterações

- O impacto de um frame agora é retido apenas na camada de apresentação até a
  iniciativa entregar o próximo turno.
- O banner passa a mostrar explicitamente `PLAYER N TURN · HIT -N HP` ou
  `PLAYER N TURN · MISS`, sem alterar o estado determinístico do jogo.
- A formatação foi extraída para `src/ui/turnSummary.ts` e coberta por teste
  puro, mantendo a regra fora do renderer Phaser.

### Validação QA

- QA touch reproduziu uma resolução e confirmou simultaneamente `PLAYER 2 TURN ·
  MISS`, `MISS / CRATER 24m`, craterização e controles disponíveis.
- 25 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Mobile, fatia 3: contrato de movimento

### Alterações

- O contrato do core agora tem cobertura explícita para consumir toda a mesada
  de movimento sem ultrapassar a borda do campo.
- O readout touch passa a ter uma regra verificável por teste: `MOVE N m` reflete
  o mesmo `movementLeft` usado pela simulação.

### Validação

- 26 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Auditoria final de identidade das máquinas

### Validação

- O catálogo agora tem contrato automatizado para quatro velocidades distintas,
  menor sensibilidade a vento e cratera na Ballista, maior mobilidade na Ballista
  e o perfil oposto no Counterweight Trebuchet.
- 27 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.
- Nenhum fixture de QA ou log temporário permanece em `src`.

## 2026-08-18 — Correções de enquadramento, trajetória e mobilidade

### Alterações

- A câmera passou a enquadrar os dois carrinhos no início e na troca de turno;
  o zoom só reduz quando a distância entre eles realmente excede a largura do
  viewport, evitando revelar espaço vazio do mapa.
- A visibilidade das máquinas agora considera o viewport atual, preservando os
  dois carrinhos quando estão dentro do ângulo de visão mesmo sem contato visual
  pela linha de terreno.
- A previsão balística usa pontos fixos durante o carregamento: pontos não
  preenchidos ficam com alpha 0.5 e os pontos preenchidos avançam conforme o
  percentual de charge.
- A movimentação por turno foi ampliada para `180 / 140 / 160 / 96` por máquina,
  mantendo diferenças entre os perfis, e o HUD ganhou uma barra de movimento
  restante em desktop e touch.

### Validação técnica

- 27 testes passaram em 7 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.
- O servidor local carregou a tela de partida no QA visual; a validação final
  da tela de combate permanece pendente de interação com o botão do canvas.

## 2026-08-18 — Camera Controller e Crew Actions

### Alterações

- O `CameraDirector` ganhou o estado explícito `TURN_START` e passou a respeitar
  a transição de zoom/pan antes de entrar em foco ou mira.
- O HUD passou a exibir `STATE` e `TURN`; vento, condição atual/próxima, timer,
  máquina, arma e fila de iniciativa permanecem disponíveis como placeholders.
- Foi criada a infraestrutura data-driven de Crew Actions com custo, delay,
  quantidade máxima, timing e efeito: Rapid Reload, Field Repair, Wind
  Correction e Demolition Charge.
- O `GameModel` agora valida e aplica essas ações sem dependência de Phaser;
  reparo, correção de vento, redução de delay e aumento de cratera têm cobertura
  automatizada.

### Validação

- 31 testes passaram em 8 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Replay determinístico executável

### Alterações

- `ReplayPlayer` recria um `GameModel` com a mesma seed e estágio e aplica os
  comandos da fita em ordem temporal.
- O replay permanece separado da camada Phaser e usa os mesmos métodos públicos
  do modelo para movimento, mira, arma, charge, fogo, passe e Crew Actions.

### Validação

- 34 testes passaram em 9 arquivos.
- `npm run build`: passando.
- `git diff --check`: passando.

## 2026-08-18 — Combat Foundation V2: core estrutural

### Alterações

- Bug fixes visuais aprovados em QA compacto: botão `START MATCH` funcional,
  mira intrusiva removida e minimapa elevado acima do terreno.
- Terreno migrado para `Uint8Array` de ocupação autoritativa, com `isSolidAt`,
  `setSolid`, `findSurface`, `snapshot` e `subtractCircle`.
- Máquinas ganharam suporte determinístico, queda vertical e eliminação por
  bunge fora do limite do mundo.
- Scheduler de iniciativa agora registra/remove atores elegíveis, preserva
  desempate estável e projeta delays usando a arma selecionada.
- Adicionadas estratégias puras `STANDARD`, `MULTI_SHOT` e `SPLIT_AT_APEX`,
  incluindo grupos determinísticos de projéteis e renderização múltipla.
- Criadas fronteiras de `GameCommand` e `GameEvent` sem dependência Phaser.
- Documentação atualizada para refletir occupancy mask, comandos, replay e a
  regra de autoridade do game-core.

### Validação

- 45 testes passaram antes dos testes adicionais de V2; após a integração de
  terreno, queda, turn state, armas e comandos: 45 testes verdes na última
  rodada consolidada.
- `npm run build`: passando.
- `git diff --check`: passando.
- QA visual confirmou startup compacto, HUD, minimapa acima do terreno e início
  de partida pelo botão.

### Débito técnico controlado

- A API legada `PREPARE/ACTIVE/PROJECTILE/RESOLVE` ainda é mantida como alias
  público durante a migração para as fases V2.
- Eventos já são emitidos pelo core, mas a cena ainda consome alguns snapshots
  diretamente; a próxima fatia deve conectar eventos ao VFX/câmera/HUD.

### Fechamento da fatia incremental

- A máquina V2 passou a bloquear comandos diretamente no `GameModel`, mantendo
  `PREPARE/ACTIVE/PROJECTILE/RESOLVE` somente como compatibilidade pública.
- Eventos de lançamento, split, impacto, terreno, dano, bunge, turnos e mudança
  de iniciativa são consumíveis pela apresentação.
- O HUD exibe a estimativa de delay calculada pelo core ao trocar de arma.
- A cena consome eventos de lançamento/terreno para acionar VFX e invalidação do
  renderer.
- 46 testes passaram em 11 arquivos; build e `git diff --check` passaram.
