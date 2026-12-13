# Runtime asset manifest

Todos os assets de renderização e áudio em tempo real do **Forest Technical Showcase** são **100% procedurais** (gerados em TypeScript via `BufferGeometry` / `LatheGeometry` / `CanvasTexture` e Web Audio API). Nenhum modelo GLB, textura ou áudio externo foi baixado, e nenhuma imagem de `reference/*.png` é carregada ou renderizada no runtime.

| Arquivo local | Autor / origem (URL) | Licença | Modificações / atribuição |
| --- | --- | --- | --- |
| `src/world/Textures.ts` | Procedural — Gemini Neon High | Projeto local | Texturas PBR procedurais em `CanvasTexture` (casca, pedras, grama, madeira, pedra/enxaimel, telhado azul, água, flores). |
| `src/character/KnightTextures.ts` | Procedural — Gemini Neon High | Projeto local | Texturas PBR procedurais em `CanvasTexture` (aço escovado c/ filigranas, rosto/barba, capa vermelha c/ borda barroca e leão rampante, tabardo c/ árvore). |
| `src/audio/ForestAudio.ts` | Procedural — Claude Code (Haiku 5.5) | Projeto local | Síntese Web Audio API (vento, riacho espacializado HRTF, pássaros e passos sincronizados; sem música, sem arquivos externos). |
| `reference/01..05` | Arte conceitual do experimento | Uso apenas de referência | **Não entra em runtime** (proibido como backdrop/billboard conforme `docs/PROJECT_SCOPE.md`). |
