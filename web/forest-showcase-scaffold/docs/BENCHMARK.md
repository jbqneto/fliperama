# Benchmark — avaliação exclusivamente visual

Leia `PROJECT_SCOPE.md`: objetivo único é fidelidade visual às referências, principalmente a capacidade do Neon. O usuário atribui a nota final. Desempenho em navegador é condição de aceitação separada, não parte da nota.

## Matriz proposta (0–10 por categoria)

| Critério | Peso |
| --- | ---: |
| Fidelidade da floresta à referência (composição, vegetação, marcos, percurso) | 35% |
| Fidelidade e qualidade do personagem (anatomia, armadura, capa, silhueta) | 25% |
| Iluminação, sombras e atmosfera | 15% |
| Materiais, texturas e detalhes (qualidade de superfície, sem dupla contagem de composição) | 10% |
| Animações e naturalidade visual em movimento | 10% |
| Câmera, composição do enquadramento e interface discreta | 5% |

Total = soma de (nota / 10 × peso percentual), de 0 a 100. Não pontuar arquitetura, quantidade de funcionalidades, áudio, coordenação ou desempenho. Registre evidências e desvios; não invente notas em nome do usuário.

---

## Relatório Final de Execução e Validação (Rodada P3 — Desempenho + Vitórias Rápidas Visuais)

### 1. Screenshots reais (`1920×1080` fixo, Vulkan, `?adaptive=0`) e comparação com referências
Evidências reais finais capturadas em `/home/jbqneto/.gemini/antigravity-cli/brain/b011f698-ba22-4394-81d0-21d08a4795de/scratch/shots_p3_03/`:
- `p3_establishing01.png` vs `reference/01-forest-loop.png`: maior contraste dourado (`hemiIntensity 1.15`, `hemiGroundColor 0x2e4a1f`, `sunIntensity 4.3`), base das copas/sub-bosque mais escura, *god rays* reforçados (`0.185`), rochas herói mais subdivididas (`IcosahedronGeometry(1,4)`) com ruído FBM suave, tremoços como *alpha cards* pintados, casca menos zebrada com musgo na base e grama opaca com 7 lâminas finas arqueadas sem *overdraw* de `alphaTest`. *(Observação transparente: o shader de musgo na base cobre as raízes inferiores com um verde um pouco liso.)*
- `p3_gameplay02_idle.png` e `p3_gameplay02_walk.png` vs `reference/02-gameplay-camera.png`: cavaleiro ancorado pela sombra de contato/direcional (`KnightShadow`), capa escarlate animada inteiramente no vertex shader (`onBeforeCompile`) sem atualização de vértices na CPU, casa mesclada por material (`18` meshes), trilha com *dappled light* vivo e fundo profundo em camadas.
- `p3_knight_hero.png` vs `reference/05-knight-hero.png`: aço neutro-quente com contraste metálico e rosto 3D/cabelo frontal refinados na etapa anterior (`P2-06C`).
- `p3_cottage.png` e `p3_stream.png`: casa preservando exatamente o visual com metade dos draw calls (`146 → 72`) e cascata arredondada (`16×16`) com espuma/reflexo melhorados.

### 2. Contribuição efetiva dos agentes (Rodada P3)
- **Gemini Hydrogen High (`t16`):** `renderer.compile(scene, camera)` na carga (`P3-01A`), auditoria visual intermediária `P3-01C` (detectou triângulos largos de grama antes de `P3-02`), Benchmark `B` comparativo e QA final (`P3-03`).
- **Codex (`t19`):** capa do cavaleiro no vertex shader em `Knight.ts`, mesclagem da casa por material em `Landmarks.ts`, grama opaca e `alphaTest` `0.48` das copas em `Vegetation.ts`/`Trees.ts` (`P3-01B`).
- **Gemini Neon High (`t18`):** ajustes visuais `P3-02` em `Atmosphere.ts`, `Textures.ts`, `Landmarks.ts`, `Trees.ts` e `Vegetation.ts` (luz/contraste dourado, FBM nas rochas, tremoços em *alpha cards*, casca c/ musgo na base, cascata arredondada e 7 lâminas finas na grama opaca).
- **Hermes (`t8`):** supervisão operacional, commits por etapa e `docs/AGENT_STATUS.md`.

### 3. Testes e comandos executados (após os últimos edits)
- `npm run typecheck`: **PASS** (`tsc --noEmit`).
- `npm test`: **PASS** (`6/6` em `tests/loop.test.mjs`).
- `npm run build`: **PASS** (`vite build`, `dist/assets/index-CUEF2XEJ.js` 690.18 kB).
- **Navegador real (`HeadlessChrome/158.0.0.0`, ANGLE/Vulkan `AMD Radeon Graphics (RADV RENOIR)` / `AMD Lucienne`):**
  - `ERRORS: 0 []` em todas as capturas e no Benchmark `B`.

### 4. Evolução de Desempenho — Benchmark `B` (`?adaptive=0`, `1920×1080 @ 1.00×`, `recommended`)
- **Hardware local observado:** 16 CPUs, 14 GiB RAM, GPU integrada `AMD/ATI Lucienne` (`ANGLE (AMD, Vulkan 1.4.318 (AMD Radeon Graphics (RADV RENOIR) (0x0000164C)), radv)`).

| Etapa | Frames / Duração | FPS médio | Frame avg / med / p95 / p99 / max (ms) | GPU avg / med / p95 / p99 / max (ms) | Draw calls (`01`/`02`/`casa`) |
| --- | --- | ---: | --- | --- | --- |
| **Baseline `283b3c4` (`P2-06`)** | `1657` / `55.2 s` | `30.03 FPS` | `33.30 / 33.30 / 50.00 / 50.10 / 116.70` | `27.99 / 28.12 / 36.37 / 39.23 / 52.33` | `306 / 250 / 146` |
| **Após `P3-01` (Perf pura)** | `1978` / `55.2 s` | **`35.86 FPS`** | `27.89 / 33.30 / 33.40 / 50.00 / 66.60` | `20.41 / 20.84 / 25.72 / 28.73 / 32.94` | `231 / 175 / 71` |
| **Final `P3-02/P3-03` (Perf + Visuais)** | `1895` / `55.1 s` | **`34.36 FPS`** | **`29.10 / 33.30 / 33.40 / 50.00 / 66.70`** | **`22.22 / 22.08 / 29.88 / 32.88 / 38.21`** | **`232 / 176 / 72`** |

### 5. Gate de aceitação e próximo passo
- **Status do Gate:** **PENDENTE (validação obrigatória no navegador desktop real da máquina do usuário).**
- **Resumo:** Na GPU integrada local em `1920×1080` fixo (`recommended`), a rodada `P3` elevou o FPS médio de `30.03` para **`34.36 FPS`**, reduziu o `p95` de `50.00 ms` para **`33.40 ms`**, reduziu o pico máximo de `116.70 ms` para **`66.70 ms`**, baixou a GPU média de `27.99 ms` para **`22.22 ms`** (`-20.6%`) e cortou `-74` draw calls. Execução parada antes do item `(3)` aguardando decisão do usuário entre cavaleiro `.glb` externo licenciado ou polimento da animação procedural.

### 6. Licenças e Nota Final
- **Licenças:** ver [docs/ASSET_MANIFEST.md](./ASSET_MANIFEST.md) (100% procedural; zero assets externos ou pagos).
- **Nota visual final:** *a preencher pelo usuário após inspeção no navegador.*
