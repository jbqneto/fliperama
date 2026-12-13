# AGENTS.md

## Objetivo

Desenvolver um jogo de plataforma 2D curto, inspirado tecnicamente nos
jogos de ação 16-bit, mas com identidade, personagens, cenários e nomes
originais.

## Stack

- Phaser 4
- TypeScript estrito
- Vite
- Arcade Physics

## Regras obrigatórias

- Não usar React dentro do canvas do jogo.
- Não adicionar backend sem um requisito concreto.
- Não adicionar dependências sem justificar a necessidade.
- Não colocar toda a lógica dentro de `LevelScene`.
- Manter entrada, estado e apresentação do jogador separáveis.
- Preferir composição a hierarquias profundas de herança.
- Manter cada alteração pequena e executável.
- Executar `npm run typecheck` antes de concluir uma tarefa.
- Não usar nomes, sprites, músicas ou mapas protegidos de Castlevania.
- Tratar assets gerados por IA como rascunhos que exigem revisão visual.
- Nunca incluir `node_modules` em arquivos ZIP do projeto.

## Critério de conclusão

Uma tarefa só está concluída quando:

- o projeto compila;
- o jogo abre sem erro no navegador;
- o comportamento alterado pode ser testado manualmente;
- documentação relevante foi atualizada.
