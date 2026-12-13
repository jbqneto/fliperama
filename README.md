# Fliperama

Coleção de jogos web com uma tela inicial que lista todos eles. Publicado como site estático na Vercel.

## Estrutura

```
fliperama/
├── site/          # tela inicial (lista de jogos)
├── games.json     # título, descrição e tecnologias de cada jogo (alimenta a tela inicial)
├── games/<slug>/  # código-fonte de cada jogo (cópia, não é o original)
├── scripts/build.mjs
└── vercel.json
```

Cada jogo fica em `games/<slug>/` e é buildado em `dist/<slug>/`, servido em `/<slug>/`.

## Rodar localmente

```bash
npm run build
cd dist && python3 -m http.server 8080
```

Abra http://localhost:8080.

## Adicionar um jogo

1. Copie o projeto para `games/<slug>/` (sem `node_modules` nem `dist`).
2. Adicione uma entrada em `games.json` com `slug`, `title`, `description` e `tech`.
3. Rode `npm run build`. O script instala, compila com `--base=/<slug>/` e falha se o `index.html` não for gerado.

## Pontos de atenção

- **rune-tactics**: o PvP online precisa do servidor em `games/rune-tactics/server/`, que não roda na Vercel como site estático. A campanha e as partidas contra bots funcionam.
- **rpg-fantasy-medieval**: só tem `bun.lock`, então o build usa `npm install --legacy-peer-deps` por causa de um conflito de peer do esbuild.
- Recursos que dependem de backend ou de chave de API (por exemplo, `@google/genai` no rpg) não funcionam no site estático.

## Convenção de caminhos de recursos

Os jogos são servidos em subpastas (`/<slug>/`). Não escreva `'/assets/...'` no código. Use `import.meta.env.BASE_URL`, por exemplo `` `${import.meta.env.BASE_URL}assets/icons/x.png` ``, ou caminhos relativos em HTML. O `--base` do Vite não corrige strings escritas à mão.

Nota: `rpg-fantasy-medieval` lista em `AssetManifest.ts` alguns `.glb` opcionais (`adventurer_animations`, `medieval_tavern`, `medieval_house_a`, `dungeon_arch`, `fantasy_props_crate`) que não existem em `public/`. Eles só são carregados se estiverem em `installed-packs.json`, e hoje não estão.
