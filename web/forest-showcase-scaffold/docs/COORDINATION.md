# Coordenação Técnica — Forest Technical Showcase

**Coordenador técnico:** Gemini Hydrogen High (`t16` em `HERDR Learning / 1`)  
**Supervisor operacional:** Hermes (`t8`)  
**Fonte de verdade:** [docs/PROJECT_SCOPE.md](./PROJECT_SCOPE.md) (prevalece sobre instruções anteriores)  
**Última atualização:** 2026-12-05

---

## 1. Diagnóstico do Scaffold e Ambiente (Baseline)

### 1.1 Estado Técnico e Build
- **Stack:** Three.js `0.180.0`, `@types/three` `0.180.0`, TypeScript `5.9.2`, Vite `7.1.2`, Node.js `v26.8.2` / npm `12.2.0`. `node_modules` já está instalado.
- **Baseline executada em 2026-12-05:**
  - `npm run typecheck`: **PASS** (`tsc --noEmit`).
  - `npm test`: **PASS** (5/5 testes em `tests/loop.test.mjs`, 120 ms).
  - `npm run build`: **PASS** (`vite build` em 1.07 s; bundle `dist/assets/index-B2ruL3Td.js` 486.56 kB).
- **Ferramentas locais verificadas:** `/usr/bin/google-chrome`, `playwright`, `python3` disponíveis. **Blender não está instalado** no ambiente.
- **Hardware local observado:** 16 CPUs, 14 GiB RAM, GPU integrada `AMD/ATI Lucienne`. (A aceitação final de desempenho depende da execução no navegador da máquina do usuário, conforme `docs/PROJECT_SCOPE.md`.)

### 1.2 Lacunas Visuais do Blockout Atual vs. Referências (`01` a `05`)
- **Ambiente (`src/world/Forest.ts`, `src/world/LoopPath.ts`):**
  - Plano verde chapado (`PlaneGeometry(90, 90)`) sem relevo/variação orgânica nem clareira detalhada.
  - Trilha atual é um anel liso marrom (`LOOP_RADIUS = 12`, `TRAIL_WIDTH = 2.8`), sem pedras/flagstones irregulares, rejunte terroso ou folhas secas (`01-forest-loop.png`).
  - Árvores são apenas 32 cones/cilindros + icosaedros genéricos; faltam a **árvore monumental central** com raízes musgosas e copa ampla retroiluminada, bem como a floresta densa em camadas.
  - Faltam **todos os marcos de `01-forest-loop.png`**: casa medieval com telhado azul, janela/lanterna iluminada e cerca de madeira à direita; riacho/pequena cascata em degraus à direita da clareira; poste de lanterna à esquerda; rochas com musgo; cogumelos vermelhos; samambaias, margaridas, flores amarelas e tremoços roxos (*lupines*).
- **Personagem (`src/character/Knight.ts`):**
  - Proxy atual feito de caixas (`BoxGeometry`), esfera (`SphereGeometry`) e plano retangular rígido para a capa, sem rosto/cabelo/barba, sem espada, sem ornamentação dourada e sem articulação anatômica (`03`–`05`).
- **Iluminação, Renderização e Atmosfera (`src/core/ForestDemo.ts`):**
  - Céu/fog simples (`#a6c5cc`), uma `HemisphereLight` e uma `DirectionalLight` com shadow map `2048x2048` cobrindo `-24..24`. Faltam luz solar dourada filtrada pela copa (*dappled light*), aproximação de feixes volumétricos (*god rays*), reflexão/movimento de água e ajuste fino de pós-processamento/tone mapping para a atmosfera quente e viva de `01`/`02`.
- **Câmera, Áudio e UI (`src/camera/ThirdPersonCamera.ts`, `src/input/Keyboard.ts`, `index.html`, `src/style.css`):**
  - Câmera traseira funcional, porém ainda não calibrada exatamente com a composição de `02-gameplay-camera.png` e sem ajuste opcional de inspeção/ocultação de HUD.
  - Sem áudio espacial/ambiental discreto (pássaros, vento, água, passos).
  - HUD atual permanece sempre visível com texto de placeholder (`Scaffold · 0.1`).

### 1.3 Disponibilidade Real de Agentes Observada (`herdr-floor`)
Terminais listados no workspace `HERDR Learning / 1`:
- `t8`: `hermes` (live / working) — Supervisor operacional.
- `t16`: `antigravity` (live / working) — Coordenador técnico (Hydrogen).
- `t18`: `antigravity` (live / done) — Provável executor visual principal (Neon; Hermes deve confirmar vínculo/modelo em `docs/AGENT_STATUS.md`).
- `t19`: `codex` (live / idle) — Executor de apoio (Codex).
- `t1c`: `claude-code` (live / done) — Executor de apoio (Claude Code / Haiku).
- `t1b`: `bash` (live).
*(Demais terminais pertencem a `darkmanager-os`, `cristina-confeitaria` e `Documentos`; fora de escopo.)*

---

## 2. Contratos de Integração (Obrigatórios para Todos os Módulos)

1. **Sistema de Coordenadas e Escala:**
   - Metros reais; **+Y para cima**; **+Z como frente local** do personagem e props direcionais.
   - Qualquer asset `.glb`/`.gltf` importado deve ser normalizado dentro de um grupo interno de adaptação (`scale`, `rotation`, pés exatamente em `y = 0`).
   - **Proibição estrita:** Nunca utilizar imagens de `reference/*.png` como fundo, skybox, billboard ou textura substituta da geometria 3D.

2. **Contrato de Percurso (`src/world/LoopPath.ts`):**
   - Sem dependência de Three.js (para manter `npm test` em Node puro).
   - Assinaturas públicas obrigatórias:
     - `export const LOOP_RADIUS: number` (ou se substituído por spline orgânica, adaptar `tests/loop.test.mjs` apenas na Onda 2 sob revisão do Hydrogen; preferir manter `LOOP_LENGTH`, `TRAIL_WIDTH`, `wrapDistance(distance, length?)`, `sampleLoop(distance): { x: number; z: number; dx: number; dz: number; y?: number }`).
     - Invariante geométrico: posição (`x, z` e `y` se houver) e tangente unitária (`dx, dz`) contínuas na emenda (`0` ≡ `LOOP_LENGTH`), sem salto nem teleporte visual.
   - Opcional recomendado para terreno ondulado: `export function sampleTerrainHeight(x: number, z: number): number` (retornando `0` sobre a trilha plana ou elevação contínua em `y`).

3. **Contrato de Ambiente e Atmosfera (`src/world/Forest.ts` e `src/world/*`):**
   - `export function createForest(options?: ForestOptions): ForestSceneHandle | THREE.Group`
   - Deve manter compatibilidade de criação síncrona ou devolver um grupo raiz já montável na cena, além de poder expor opcionalmente:
     - `applyQualityPreset(preset: 'recommended' | 'high'): void`
     - `update(dt: number, elapsed: number): void` (para animar água da cascata/riacho, brilho sutil de lanternas, balanço leve de folhagem e poeira/feixes de luz sem custo alto de CPU).
     - `getAtmosphereSpec()` ou criação da iluminação/céu/fog compatível com `ForestDemo.ts` (evitando duplicar luzes globais se `ForestDemo` gerenciar o `DirectionalLight` principal de sombras).
     - Coordenadas da cascata/riacho (`streamPosition?: THREE.Vector3`) para posicionamento do áudio espacial da água.

4. **Contrato do Personagem (`src/character/Knight.ts`):**
   - Manter interface exportada:
     ```ts
     export interface Character {
       root: THREE.Group;
       update(dt: number, speed: number): void;
       setQualityPreset?(preset: 'recommended' | 'high'): void;
       dispose?(): void;
     }
     export function createKnight(): Character;
     ```
   - `root` posicionado com pés em `y = 0`, altura total ~`1.80 m` (compatível com escala da trilha `TRAIL_WIDTH ~ 2.8 m` e da casa), frente local `+Z`.
   - `update(dt, speed)` deve transicionar suavemente entre `idle` (`|speed| < 0.1`), `walk` (`~2.0 m/s`) e `run` (`~4.2 m/s`), funcionando também para `speed < 0` (caminhada reversa ao segurar `S`), sem reset abrupto de fase na emenda da volta.
   - Se carregar `.glb` assíncrono, o `root` deve permanecer válido desde o frame 0 (pode exibir malha base/loading invisível ou imediata enquanto carrega, sem crash, ou construir geometria/texturas sincronamente / pré-carregadas de `public/assets/character/`).

5. **Contrato de Câmera e Controles (`src/camera/ThirdPersonCamera.ts`, `src/input/Keyboard.ts`):**
   - `ThirdPersonCamera.update(dt: number, position: THREE.Vector3, forward: THREE.Vector3, snap?: boolean): void` mantido.
   - Câmera padrão deve replicar o enquadramento da ref `02-gameplay-camera.png`: cavaleiro de **corpo inteiro visível** (pés à cabeça com folga), ligeiramente à esquerda/centro, mostrando trilha à frente e casa/clareira ao fundo.
   - Inspeção livre opcional (orbit/zoom) não pode quebrar `snap = true` no `R` (reset) e deve ceder suavemente quando o jogador retomar caminhada ou pressionar reset.
   - `Keyboard`: manter `W`/`S`, `Shift`, `P` (auto-walk), `R` (reset); atalhos adicionais opcionais: `H` (toggle HUD), `M` (toggle mute), `Q` (toggle preset qualidade).

6. **Contrato de Áudio (`src/audio/ForestAudio.ts`):**
   - `export class ForestAudio`: `unlock(): void`, `update(dt: number, listenerPos: THREE.Vector3, speed: number, streamPos?: THREE.Vector3): void`, `setMuted(muted: boolean): void`, `dispose(): void`.
   - Somente Web Audio API / assets gratuitos locais em `public/assets/audio/` (sem API paga, sem música), ativado após primeiro gesto do usuário, sem corte/reinício na emenda da volta.

7. **Protocolo de Entrega dos Agentes:**
   - Toda resposta de conclusão deve informar: `TASK_ID`, `STATUS` (`REPORTED_DONE` ou `BLOCKED`), lista exata de arquivos criados/alterados, verificações efetivamente executadas (`npm run typecheck`, `npm test`, `npm run build`, etc.), evidências/decisões e quaisquer assets externos para registro em `docs/ASSET_MANIFEST.md`.
   - **Proibição de escopo:** Sem combate, inimigos, NPCs, missões, inventário, progressão, multiplayer, backend, login, banco de dados, menus complexos ou serviços pagos.

---

## 3. Divisão de Tarefas

### Onda 1 — Paralela Imediata (**AUTORIZADA para envio pelo Hermes, 1x por ID**)

| TASK_ID | Proprietário | Estado | Arquivos Autorizados | Escopo Resumido | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T-01** | **Neon** (Gemini Neon High) | `VERIFIED` *(Código/build OK; inspeção visual em T-04/T-05)* | `src/world/LoopPath.ts`, `src/world/Forest.ts`, `src/world/*`, `public/assets/environment/*` | Direção artística + reconstrução 3D da floresta (`01`): trilha fechada de pedras, árvore monumental central, casa medieval com telhado azul/luzes/cerca, riacho/cascata, poste com lanterna, rochas com musgo, cogumelos, samambaias, margaridas, flores amarelas/roxas, instancing, iluminação dourada, dappled light, god rays, névoa e recomendação de câmera/iluminação p/ `02`. | `npm run typecheck`, `npm test` (6/6) e `npm run build` OK (verificados em 2026-12-05). Exports `ForestSceneHandle` e `FOREST_ATMOSPHERE_SPEC` prontos p/ `T-04`. |
| **T-02** | **Codex** (Medium Fast) | `REPORTED_DONE` *(Reprovada na revisão técnica -> substituída por T-02B)* | `src/character/Knight.ts`, `src/character/*`, `public/assets/character/*` | Entrega inicial gerou proxy de elipsoides/esferas com espada na mão errada (`+X` esquerda) e leão oculto na face interna (`+Z`) da capa. | — |
| **T-02B** | **Codex** (Medium Fast) | `VERIFIED` *(Código/build OK; revisão visual no navegador em T-04/T-05)* | `src/character/Knight.ts`, `src/character/*`, `public/assets/character/*` | Correção e elevação de fidelidade (`02`–`05`): espada em `-X` no antebraço direito, capa trapezoidal com borda dourada e leão na face `-Z`, placas com `ExtrudeGeometry`, estrela 3D, pivôs de joelho/cotovelo e `dispose()`. | `npm run typecheck`, `npm test` e `npm run build` OK (verificado pelo Hydrogen em 2026-12-05). Ajustes visuais finos eventuais ficam para `T-05`. |
| **T-03** | **Claude Code** (Haiku 5.5) | `VERIFIED` *(Integração em ForestDemo fica p/ T-04)* | `src/camera/ThirdPersonCamera.ts`, `src/input/Keyboard.ts`, `src/audio/ForestAudio.ts`, `tests/loop.test.mjs` | Câmera 3ª pessoa calibrada p/ enquadramento de corpo inteiro (`02`), controles discretos (`W/S/Shift/P/R` + `H` HUD, `M` áudio, `Q` preset), áudio ambiental natural Web Audio sem música (pássaros, vento, riacho, passos) ativado pós-gesto, preservação dos testes essenciais. | `npm run typecheck`, `npm test` (6/6) e `npm run build` OK (verificados pelo Hydrogen em 2026-12-05). |

### Onda 2 — Integração, Refinamento Visual e Benchmark

| TASK_ID | Proprietário | Estado | Arquivos Autorizados | Escopo Resumido | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T-04** | **Hydrogen** | `VERIFIED` | `src/core/ForestDemo.ts`, `src/camera/ThirdPersonCamera.ts`, `index.html`, `src/style.css`, `tests/loop.test.mjs` | Integração completa (`Forest`, `Knight`, `ThirdPersonCamera`, `Keyboard`, `ForestAudio`, `PMREM` neutro/dourado, presets `recommended`/`high`, HUD ocultável `H`), 0 erros de console e 1ª bateria de screenshots em `1920x1080` (Vulkan). | `npm run typecheck`, `npm test` (6/6) e `npm run build` OK; 0 erros de console; emenda de volta contínua (`SEAM_TEST` `laps: 1`). |
| **T-05A** | **Neon** (Gemini Neon High) | `VERIFIED` *(Rodada 1 aprovada)* | `src/world/*`, `public/assets/environment/*` | Refinamento visual Rodada 1 da floresta: horizonte fechado em `gameplay02`, vegetação removida do riacho, espuma animada da cascata, UV de casca corrigida, lanterna âmbar com halo e luz dourada da copa. | `npm run typecheck`, `npm test` (6/6), `npm run build` OK; verificado em `1920x1080` com 0 erros de console. |
| **T-05B** | **Codex** (Medium Fast) | `REPORTED_DONE` *(Não aprovada visualmente -> substituída por T-05C)* | `src/character/Knight.ts` | Patch conservador manteve placas retas, aspecto plástico/Michelin, rosto de bolinhas, calombo saindo da capa e espada escondida. | — |
| **T-05C** | **Neon** (Gemini Neon High) | `VERIFIED` *(Rodada 2 aprovada em 1920x1080)* | `src/character/Knight.ts`, `src/character/*` | **Reconstrução visual heroica do Cavaleiro (`02`–`05`):** couraça anatômica fechada em aço prateado PBR escovado, estrela 3D de 8 pontas, ombreiras curvas laminadas, rosto/barba texturizados + cabelo ondulado na nuca, capa escarlate plissada com borda barroca e leão rampante dourado (`-Z`), espada diamantada com rubis na mão direita (`-X`), `idle`/`walk`/`run` e `dispose()`. | `npm run typecheck`, `npm test` (6/6), `npm run build` OK; fidelidade confirmada em `1920x1080` (`shot-02`, `shot-02-walk`, `shot-03`) sem erros de console. |
| **T-05D** | **Codex** (Medium Fast) | `VERIFIED` *(Com ajuste de equilíbrio visual/sombra em T-06)* | `src/world/Vegetation.ts`, `src/world/Trees.ts` | Otimização de polígonos em flores e controle de sombras por preset (`recommended` vs `high`), elevando `recommended` de ~26.5 FPS para `29.6 FPS` médios (`33.3 ms` mediano) em `1920x1080`. | `npm run typecheck`, `npm test` (6/6), `npm run build` OK. |
| **T-06** | **Hydrogen** | `VERIFIED` | `src/core/ForestDemo.ts`, `src/world/Vegetation.ts`, `docs/BENCHMARK.md`, `docs/ASSET_MANIFEST.md` | Ajuste de presets (`recommended`: shadow map 1024 + DPR 1.25 + grama 62%; `high`: shadow map 2048 + DPR 1.75 + sombras completas), volta completa de benchmark (>35s + 10s high) em `1920x1080` Vulkan e preenchimento de `docs/BENCHMARK.md` e `docs/ASSET_MANIFEST.md`. | `npm run typecheck`, `npm test` (6/6), `npm run build` OK; 0 erros de console; volta completa (`laps: 1`); gate marcado como `PENDENTE` de execução na máquina-alvo do usuário. |

---

## 4. Decisões Arquiteturais Iniciais
- **Sem novas dependências npm na Onda 1:** `three@0.180.0` já inclui `OrbitControls`, `BufferGeometryUtils`, `GLTFLoader`, `EffectComposer`/`UnrealBloomPass` (se usados com moderação). Qualquer pacote adicional exige autorização prévia do Hydrogen.
- **Uso de Blender ausente:** Como não há Blender instalado, Codex pode construir malha articulada/rigada detalhada em Three.js (`SkinnedMesh` ou hierarquia anatômica esculpida com texturas PBR geradas por script/canvas/SVG ou assets livres verificados baixados em `public/assets/character/`). Assets externos gratuitos devem ter licença verificada e zero hotlinking.
- **Proteção contra conflito de edição:** Nenhum agente fora do proprietário listado edita `src/core/ForestDemo.ts` durante a Onda 1. Ajustes de interface necessários para integração são comunicados no relatório de conclusão para o Hydrogen aplicar em `T-04`.

---

## 5. Fase P2 — Evolução Visual do Cavaleiro, Sombra Baked Seletiva, Qualidade Adaptativa e Benchmark Próprio (Aprovada pelo Neto em 2026-12-05)

**Limite de concorrência:** no máximo **3 agentes pesados simultâneos**.  
**Regra de dono único do shadow bake:** somente `Hydrogen` (`ForestDemo.ts`) controla `renderer.shadowMap.autoUpdate = false` e `shadowMap.needsUpdate = true` (apenas na carga inicial, troca de preset/luz/casters ou restauração de contexto WebGL; **nunca** no `resize`).

### Contratos Adicionais da Fase P2
- **`ForestSceneHandle` (`src/world/Forest.ts`):** adicionar métodos opcionais consumidos por `ForestDemo.ts`:
  - `setDetailScale?(det: number): void` (`det` em `[0.45..1.0]` para escalar densidade/distância de vegetação adaptativamente sem recriar buffers).
  - `getShadowCalibration?(): { bias?: number; normalBias?: number }` (opcional para calibração fina sem tocar no `renderer`).
- **`Character` (`src/character/Knight.ts`):**
  - Manter `root` com `castShadow = false` nas malhas do cavaleiro (ou `ForestDemo` garante `castShadow = false` antes do bake estático para não congelar sombra no ponto inicial, mantendo `receiveShadow = true` para receber sombras da copa).
  - Flag opcional `?knight=sdf` seleciona `KnightSdfPoc.ts` **apenas para cabeça/cabelo/barba** em teste isolado; **proibido** usar SDF em capa/tabardo e proibido substituir o padrão sem comparação visual `1920x1080` aprovada.
- **`BenchmarkTool` (`P2-04`):** `F` alterna tour roteirizado (~45–60s); `B` executa percurso determinístico com resolução adaptativa travada, coleta `avg/median/p95/p99/max ms`, FPS e GPU timer (`EXT_disjoint_timer_query_webgl2` com fallback honesto se indisponível), exibindo relatório copiável no HUD.

### Tarefas da Fase P2

| TASK_ID | Onda | Proprietário | Estado | Arquivos Autorizados | Escopo & Entregáveis | Critério de Aceite |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **P2-02** | 1 (Imediata) | **Hydrogen** | `VERIFIED` | `src/core/ForestDemo.ts`, `src/core/AdaptiveQuality.ts`, `src/character/KnightShadow.ts` | Bake estático único (`autoUpdate=false`, `2048`/`3072` cap, recalculo só em carga/preset/casters/restore; nunca no resize); decalque/contact shadow direcional do cavaleiro; qualidade adaptativa (`pix` + `det`) com `localStorage` e fallback anti-crash; `webglcontextlost`/`restored`; hooks p/ `?adaptive=0` e benchmark. | `typecheck`, `test` (6/6), `build` OK; 0 erros console; `FIXED 1920x1080` subiu para `32.9 FPS` (`p95 33.4 ms`); contact shadow ativo nos pés. |
| **P2-01** | 1B (Paralela) | **Neon** | `VERIFIED` *(Paramétrico aprovado em 1920x1080; PoC `?knight=sdf` testada e mantida isolada)* | `src/character/Knight.ts`, `src/character/KnightGeometry.ts`, `src/character/KnightTextures.ts`, `src/character/KnightSdfPoc.ts` *(opcional)* | Evolução paramétrica sobre `af0926d`: maior definição de malha nas junções, `metalnessMap` e `roughnessMap` separando aço e ouro, rosto esculpido com pálpebras/nariz/lábios 3D, cabelo em camadas (NUNCA SDF em capa/tabardo). Opcional isolado: `KnightSdfPoc.ts` atrás de `?knight=sdf` só para cabeça/cabelo/barba. | `typecheck` e `build` OK; silhueta/rosto/materiais superiores em `1920x1080`; PoC `?knight=sdf` comparada (`27.1–28.3` vs `30.5–30.8 FPS`, rosto inferior ao paramétrico -> padrão mantido). |
| **P2-03** | 1B (Paralela) | **Codex** | `VERIFIED` | `src/world/Vegetation.ts`, `src/world/Trees.ts`, `src/world/Forest.ts` | Versão **seletiva**: `castShadow` só em troncos/árvores estáticas; grama/flores/copas animadas sem `castShadow`/`receiveShadow` no `recommended`; culling `24 m` p/ árvores de fundo e arbustos; `setDetailScale(det)` funcional. | `typecheck`, `test` e `build` OK; draw calls medidos (`167–306`, sem picos); zero bake duplicado. |
| **P2-04** | 1B/2 | **Claude Code** + **Hydrogen** | `VERIFIED` *(Integrado no ForestDemo + HUD copiável)* | `src/core/BenchmarkTool.ts`, `src/input/Keyboard.ts`, `src/core/ForestDemo.ts`, `index.html`, `src/style.css` | `F` (tour roteirizado) e `B` (benchmark com resolução travada, `Float32Array`, `avg/median/p95/p99/max`, GPU timer `EXT_disjoint_timer_query_webgl2`, relatório copiável no HUD), sincronizado com caminhada do cavaleiro no segmento `lap`. | `typecheck`, `test` (6/6) e `build` OK; `B` completo em `1920x1080` (`55.2 s`, `1657` frames, GPU timer ativo) e `F`/`R` verificados. |
| **P2-05** | 3 *(final)* | **Hydrogen** *(+ revisão visual Neon)* | `VERIFIED` | `docs/BENCHMARK.md`, `docs/COORDINATION.md`, `src/character/KnightShadow.ts` | Capturas `1920x1080`, comparação `?knight=sdf`, `B` baseline (`30.03 FPS` / `GPU 27.99 ms`) e parecer visual read-only do Neon (`P2-06` aberto a partir dos 4 achados). | `typecheck`, `test`, `build` OK; 0 erros console; baseline `B` gravado. |

---

## 6. Etapa P2-06 — Polimento Final Guiado pelo Parecer do Neon (Aprovada pelo Neto em 2026-12-05)

**Limite de concorrência:** máximo **3 agentes pesados simultâneos**.

| TASK_ID | Proprietário | Estado | Arquivos Autorizados | Escopo & Entregáveis | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P2-06B** | **Hydrogen** | `VERIFIED` | `src/character/KnightShadow.ts`, `src/core/ForestDemo.ts` | (2) Sombra de contato reforçada sob os pés (`alpha 0.78`), sombra direcional alongada (`alpha 0.52`), `polygonOffset (-8,-8)` em `+0.052 m` e `strideFreq` sincronizado com `Knight.ts` (`2.9 + runBlend*2.4`) + (4b) `PMREM` aquecido para prata neutra/quente sem tom azulado. | `typecheck`, `test` (6/6), `build` OK (verificados em 2026-12-05). |
| **P2-06A** | **Codex** | `VERIFIED` *(Gate B aprovado: 31.25 vs 30.03 FPS)* | `src/world/Trees.ts`, `src/world/Vegetation.ts` | `castShadow = true` religado nas copas no bake estático mantendo `receiveShadow = false` em folhagem/grama; arbustos externos escurecidos (`L 0.29–0.37`); população de copas fixa no `setDetailScale`. | `typecheck`, `test` (6/6), `build` OK; *dappled light* restaurado com custo zero no Benchmark `B`. |
| **P2-06C** | **Neon** | `VERIFIED` *(Aprovado em 1920x1080)* | `src/character/Knight.ts`, `src/character/KnightGeometry.ts`, `src/character/KnightTextures.ts` | Olhos ~28% maiores sombreados pela pálpebra, cabelo frontal sem fenda central, postura dos braços relaxada com espada visível, e aço neutro-quente sem tom azulado. | `typecheck`, `test` (6/6), `build` OK; melhora visual comprovada em `p2_06_knight_hero.png` e `p2_06_gameplay02_idle.png`. |
| **P2-06D** | **Hydrogen** | `VERIFIED` | `docs/BENCHMARK.md`, `docs/COORDINATION.md` | Benchmark `B` antes/depois (`1920x1080`, `?adaptive=0`, `recommended`): `31.25 FPS` / `GPU 26.69 ms` (vs `30.03 FPS` / `27.99 ms` baseline); screenshots novos comparados a `01` e `02`; `ERRORS: 0 []`. | Gate de copas aprovado (`+1.22 FPS`); evidências completas gravadas em `docs/BENCHMARK.md`. |

---

## 7. Rodada P3 — Desempenho Primeiro + Vitórias Rápidas Visuais (Aprovada pelo Neto em 2026-12-05)

**Base:** commit `283b3c4` (`shots_p2_06`). **Limite de concorrência:** máximo **3 agentes pesados simultâneos**.  
**Proibições estritas:** NÃO fazer SDF no cavaleiro, NÃO fazer SSAO/bloom pesado, NÃO colocar sombra na grama, NÃO ampliar o mapa, e **NÃO iniciar item (3)** (decisão `.glb` vs polimento de animação) sem nova autorização do Neto.

| TASK_ID | Sub-onda | Proprietário | Estado | Arquivos Autorizados | Escopo & Entregáveis | Critério de Aceite |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **P3-01A** | 1 (Perf) | **Hydrogen** | `VERIFIED` | `src/core/ForestDemo.ts` | (1a) `this.renderer.compile(this.scene, this.camera)` na inicialização após montar cena/PMREM/shadow bake para eliminar picos tardios de compilação de shaders. | `typecheck`, `test` (6/6), `build` OK (verificados em 2026-12-05). |
| **P3-01B** | 1 (Perf) | **Codex** | `VERIFIED` *(Com ajuste de largura das fitas de grama delegado ao Neon em P3-02)* | `src/character/Knight.ts`, `src/world/Landmarks.ts`, `src/world/Vegetation.ts`, `src/world/Trees.ts` | Capa animada + normais no vertex shader (`onBeforeCompile`), casa mesclada (`18` meshes, `-75` draw calls na cena), `alphaTest` copas `0.48` e fitas opacas de grama. | `typecheck`, `test` (6/6), `build` OK; ganho medido em `P3-01C`. |
| **P3-01C** | 1 (Gate B) | **Hydrogen** | `VERIFIED` | `docs/BENCHMARK.md`, `docs/COORDINATION.md` | Benchmark `B` pós-desempenho (`?adaptive=0`, `1920x1080`, `recommended`): **`35.86 FPS`** (era `31.25`), `Frame avg 27.89 / p95 33.40 / max 66.60 ms`, `GPU avg 20.41 / p95 25.72 / max 32.94 ms`, `-75` draw calls, `0` erros. Inspeção visual apontou que as fitas opacas de grama ficaram largas demais (`0.30 m`). | `B` antes/depois validado; `P3-02` liberada. |
| **P3-02** | 2 (Visuais) | **Neon** | `VERIFIED` *(Aprovada em 1920x1080 e no Benchmark B)* | `src/world/Atmosphere.ts`, `src/world/Textures.ts`, `src/world/Landmarks.ts`, `src/world/Trees.ts`, `src/world/Vegetation.ts` | Contraste dourado (`hemi 1.15`, `sun 4.3`, `god rays 0.185`), rochas FBM + subdivisão `4`, tremoços *alpha cards*, casca suavizada c/ musgo na base, cascata `16×16` arredondada e grama opaca com 7 lâminas finas. | `typecheck`, `test` (6/6), `build` OK; salto visual nítido preservando `p95 33.40 ms`. |
| **P3-03** | 3 (QA Final) | **Hydrogen** | `VERIFIED` *(Parado antes do item 3 aguardando decisão do Neto)* | `docs/BENCHMARK.md`, `docs/COORDINATION.md` | Benchmark `B` final (`34.36 FPS`, `Frame avg 29.10 / p95 33.40 / max 66.70 ms`, `GPU avg 22.22 ms`, `232/176/72` calls), screenshots novos `1920x1080` comparados a `01`, `02`, `05` e `docs/BENCHMARK.md` atualizado. | Comparativo completo (`283b3c4` vs `P3-01` vs `P3-02`), 0 erros console; item (3) não iniciado. |
