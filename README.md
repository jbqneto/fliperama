# Fliperama

Coleção de jogos web em um único projeto Vite multipágina. A tela inicial fica em `/` e cada jogo em `/<slug>/`.

## Estrutura

- `web/index.html`: tela inicial.
- `web/public/games.json`: lista de jogos.
- `web/<slug>/`: HTML, código e `public/` de cada jogo.
- `vite.config.ts`: configuração comum, entradas e assets por jogo.
- `tsconfig.json` e `vitest.config.ts`: verificações comuns.
- `dist/`: saída estática para a Vercel.

## Desenvolvimento

```bash
npm ci
npm run dev
npm run typecheck
CI=1 npm test
npm run build
npm run preview
```

A Vercel executa `npm run build` e publica `dist/`. O build executa o Vite uma vez para todas as páginas. O servidor PvP do Rune permanece em `web/rune-tactics/server/`, com dependências e instalação próprias; o modo PvP depende desse servidor separado.

## Adicionar um jogo

1. Adicione a pasta `web/<slug>/`, com `index.html` e entrada de script relativa, por exemplo `./src/main.ts`.
2. Acrescente o jogo a `web/public/games.json`. O `vite.config.ts` monta automaticamente a entrada multipágina a partir dessa lista.
3. Coloque arquivos públicos em `web/<slug>/public/`. O build os copia para `dist/<slug>/`, e o dev os serve no mesmo caminho.
4. Use `import.meta.env.BASE_URL` para formar URLs de assets no código do jogo; a configuração o substitui por `/<slug>/` nos arquivos desse jogo. Caminhos relativos no HTML e no Phaser pressupõem que a página termina em `/`.

O RPG inclui modelos opcionais não presentes em `installed-packs.json`; eles usam fallback até serem instalados. Não coloque segredos em variáveis do navegador.
