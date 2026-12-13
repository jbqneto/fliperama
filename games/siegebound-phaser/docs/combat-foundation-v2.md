# Combat Foundation V2

## Autoridade

O game-core é autoritativo. Phaser apresenta o estado, mas não determina
resultados de gameplay. A simulação usa timestep fixo de `1/120 s`, seed
explícita e comandos ordenados. O core não importa Phaser ou APIs de browser.

## Turnos e iniciativa

`TurnStateMachine` define as fases `TURN_START`, `AIMING`, `CHARGING`,
`PROJECTILE_FLYING`, `IMPACT_RESOLUTION`, `POST_IMPACT`, `TURN_END`,
`NEXT_TURN` e `MATCH_END`. O `GameModel` mantém aliases legados durante a
migração, mas os comandos são bloqueados pela fase V2.

O scheduler calcula a linha do tempo com:

```text
actionDelay = engineBaseDelay + weaponDelay + optionalActionDelay
              + elapsedTurnSeconds * TIME_DELAY_FACTOR
```

Empates usam `playerId`. Atores mortos são removidos da fila e a previsão usa
o delay da arma selecionada para o ator ativo.

## Armas e comportamentos

Cada máquina referencia três `weaponIds`: `primary`, `secondary` e `signature`.
Os comportamentos são políticas puras em `core/weapons.ts`:

- `standard`: um projétil;
- `multi-shot`: grupo determinístico de três projéteis;
- `split-at-apex`: dois filhos determinísticos quando o projétil alcança o ápice.

Novos comportamentos recebem configuração explícita e não devem testar
`machineId` dentro da física.

## Terrain V2

`HeightmapTerrain.occupancy` (`Uint8Array`) é a autoridade. `isSolidAt`,
`setSolid`, `findSurface`, `snapshot` e `subtractCircle` operam sobre a máscara.
`surface` e `getHeightAt()` são projeções de compatibilidade para a apresentação
e o suporte das máquinas. O renderer não é consultado pela colisão.

O suporte vertical também é determinístico: uma máquina sem ocupação abaixo
entra em queda, integra velocidade no timestep fixo e sofre bunge ao ultrapassar
o limite configurado do mundo.

## Commands, events e replay

`GameCommand` normaliza movimento, mira, potência, arma, charge, fogo, passe e
Crew Actions. `GameEvent` é somente saída da simulação para câmera, HUD e VFX;
listeners nunca devem modificar o core indiretamente.

`ReplayRecorder` registra timestamps de simulação, não wall-clock. Uma fita
contém `seed`, `stageId` e comandos; `ReplayPlayer` recria o modelo e reaplica
os comandos em ordem.

## Como estender

Para adicionar uma máquina, inclua uma `MachineDefinition`, seus três IDs de
arma e valores de delay/perfil no catálogo. Para adicionar uma arma, crie uma
`WeaponDefinition` e escolha uma política existente. Para um novo comportamento,
adicione uma estratégia pura em `core/weapons.ts`, cubra-a com testes de seed e
integre-a no fluxo de projéteis; nenhuma regra deve ser colocada em Phaser.
