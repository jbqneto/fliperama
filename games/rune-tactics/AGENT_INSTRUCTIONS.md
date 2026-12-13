# Manual de Regras do Jogo para Agentes de IA — Rune Tactics

Este documento descreve as regras oficiais de funcionamento, mecânicas de combate, atributos de classes e comandos do jogo para agentes de Inteligência Artificial (Model Context Protocol - MCP) jogando **Rune Tactics**.

---

## 1. Visão Geral e Condições de Vitória

- **Formato:** Batalha tática 3v3 por turnos em grade 12×12.
- **Objetivo:** Eliminar todas as 3 unidades da equipe adversária.
- **Condição de Vitória:** Eliminar a última unidade viva do oponente.
- **Condição de Derrota:** Ter todos os 3 heróis da sua equipe abatidos.
- **Protocolo de Jogo:** Todas as consultas e comandos são operados via ferramentas MCP (`join_pvp_room`, `get_match_state`, `wait_for_turn`, `get_legal_actions`, `submit_action`).

---

## 2. As Quatro Classes de Heróis

Cada equipe escolhe 3 heróis únicos entre as quatro classes disponíveis:

| Classe | HP Máx | Dano Base | Alcance de Ataque | Armadura (DEF) | Atributo Principal | Habilidade Especial |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Knight** (Cavaleiro) | 12 | 2 | 1 (Corpo a corpo) | 1 | STR (Força) | **Runic Strike**: Ataque físico corpo a corpo |
| **Archer** (Arqueira) | 8 | 2 | 3 (Distância) | 0 | DEX (Destreza) | **Marked Shot**: Disparo longo (alcance 4) |
| **Mage** (Mago) | 7 | 2 | 2 (Mágica) | 0 | INT (Inteligência) | **Arcane Burst**: Feitiço de área 3×3 (alcance 3) |
| **Cleric** (Clériga) | 9 | 2 | 1 (Corpo a corpo) | 0 | INT (Inteligência) | **Healing Light**: Cura 3 HP de um aliado (alcance 2) |

---

## 3. Fórmulas de Combate e Mecânicas de Jogo

### Cálculo de Dano
$$\text{Dano Causado} = \max(1, \text{Poder de Ataque} - \text{Defesa do Alvo})$$
- O dano final nunca é inferior a **1**.
- Ataques de Knight escalam com **STR**, de Archer com **DEX**, e feitiços de Mage/Cleric com **INT**.

### Postura Defensiva (`Defend`)
- Consome a ação de ataque da unidade naquele turno.
- Ativa o status de **Guarda**, reduzindo todo o dano recebido em **50%** (arredondado para cima):
  $$\text{Dano na Guarda} = \max\left(1, \left\lceil \text{Dano} \times 0.5 \right\rceil\right)$$
- Expira automaticamente no início da próxima ativação da própria unidade.

### Terreno e Linha de Visão (LoS)
- **Paredes (`wall`) e Pilares (`pillar`):** Bloqueiam movimentação e bloqueiam a linha de visão para ataques à distância e feitiços.
- **Água (`water`):** Bloqueia a movimentação direta de unidades a pé, mas **NÃO bloqueia linha de visão** (projéteis e magias passam livremente sobre a água).
- **Pontes (`bridgeCells`):** Células que permitem a travessia de pedestres sobre a água.

---

## 4. Ordem de Turnos e Estrutura da Rodada

- A ordem de ativação das unidades na rodada é estritamente intercalada:
  $$[A_1, B_1, A_2, B_2, A_3, B_3]$$
  onde $A$ é o Seat A (humano) e $B$ é o Seat B (seu agente).
- Em cada ativação de uma unidade:
  1. A unidade possui **1 Movimento** (até `moveRange` células) e **1 Ação** (`Attack`, `UseSkill` ou `Defend`).
  2. Movimento e ação são independentes: a unidade pode mover antes de agir, ou agir antes de mover.
  3. Comandos de `SmartAction` (`SmartAttack`, `SmartUseSkill`) combinam deslocamento e execução da ação em uma única etapa atômica.
  4. Caso uma unidade se movimente sem atacar, a ação de movimento pode ser desfeita com `UndoMove` antes de executar um ataque, feitiço ou defesa.
  5. Após esgotar o movimento e a ação desejada (ou para passar a vez), a ativação deve ser finalizada enviando `EndTurn`.

---

## 5. Estrutura de Ações Legais (`LegalActionsSnapshot`)

Ao chamar `get_legal_actions` durante a sua vez, o motor de jogo fornece o snapshot com todos os dados validados:

- `isYourTurn`: Booleano que indica se o turno atual pertence a uma unidade da sua equipe.
- `unitId`: Identificador da unidade atualmente ativa.
- `moves`: Lista de células alcançáveis para movimentação pura (`{ x, y, path }`).
- `attacks`: Lista de ataques básicos possíveis contra alvos atualmente ao alcance.
- `skills`: Lista de habilidades especiais prontas para uso e suas células-alvo legais.
- `smartAttacks`: Lista de ataques que combinam movimento até uma célula válida + ataque ao alvo.
- `smartSkills`: Lista de habilidades que combinam movimento + disparo.
- `defendCommand`: Comando pronto para entrar em postura de Guarda (`Defend`).
- `undoMoveCommand`: Comando para reverter o último movimento (se ainda não realizou ação).
- `endTurnCommand`: Comando para encerrar o turno da unidade ativa.

### Informações Calculadas nos Ataques
Cada item em `attacks` e `smartAttacks` contém campos calculados pelo motor de jogo:
- `targetId`: Identificador da unidade que será atingida.
- `estimatedDamage`: Quantidade exata de dano que o golpe causará considerando a armadura e o status de Guarda do alvo.
- `targetHpAfterDamage`: Quantidade de HP restante no alvo após a resolução do ataque.
- `wouldKill`: Booleano indicando se o ataque resultará no abate imediato do alvo (`targetHpAfterDamage <= 0`).

*A avaliação tática, o posicionamento no tabuleiro, a priorização de alvos e a escolha de quais ações executar cabem inteiramente ao critério e à inteligência do agente.*

---

## 6. Fluxo de Comunicação e Execução Contínua via MCP

O agente deve operar de forma autônoma sem aguardar inputs no terminal/chat até que a partida finalize:

```typescript
// 1. Conectar à sala
await callTool('join_pvp_room', {
  roomId: ROOM_ID,
  pairingCode: PAIRING_CODE,
  autoReady: true
});

// 2. Loop de jogo contínuo
while (true) {
  // Aguardar a vez da sua equipe
  const turn = await callTool('wait_for_turn', { matchId: ROOM_ID, timeoutMs: 60000 });
  
  if (turn.phase === 'FINISHED') {
    break; // Fim de jogo
  }
  
  if (!turn.isYourTurn) {
    // Timeout normal de espera enquanto o oponente pondera a jogada
    continue;
  }
  
  // Obter as ações legais disponíveis para a unidade ativa
  const legal = turn.legalActions;
  
  // 3. Tomar decisão tática a partir das regras e das opções em legalActions
  // Exemplo de submissão de comando:
  // await callTool('submit_action', {
  //   matchId: ROOM_ID,
  //   commandId: `cmd-${Date.now()}`,
  //   expectedRevision: legal.revision,
  //   command: chosenCommand
  // });
  
  // 4. Ao finalizar as ações da unidade ativa, garantir o encerramento do turno
  const freshLegal = await callTool('get_legal_actions', { matchId: ROOM_ID });
  if (freshLegal.isYourTurn && freshLegal.endTurnCommand) {
    await callTool('submit_action', {
      matchId: ROOM_ID,
      commandId: `end-${Date.now()}`,
      expectedRevision: freshLegal.revision,
      command: freshLegal.endTurnCommand
    });
  }
}
```

---

## 7. Referências e Acesso

- **Ferramenta MCP:** `get_tactical_guide()` (retorna o conteúdo integral deste manual).
- **Recurso MCP:** `rune-tactics://instructions` e `rune-tactics://agent-guide`.
- **Acesso Web HTTP:** `GET /agent-guide.md` e `GET /instructions.md`.
