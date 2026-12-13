# Status operacional — Forest Technical Showcase
Supervisor: Hermes (sessao atual). Confirmado pelo Neto: o endereco t8 e reuso; este Hermes coordena o Forest, nao o Vale da Aurora.

## Agentes
- Hydrogen (Gemini 4 Hydrogen High) — t16 — coordenador técnico
- Neon (Gemini 4 Neon High) — t18 — executor visual principal
- Codex (GPT-6-Luna medium fast) — t19 — apoio técnico
- Claude Code (Claude Haiku 5.5) — t1c — apoio/auxiliares

## Tarefas
TASK_ID | AGENT | STATUS | EVIDENCE | NEXT_ACTION
T-01 | Neon (t18) | VERIFIED | Hydrogen 16:26 | - | aguardar REPORTED_DONE
T-02 | Codex (t19) | FAILED | reprovada pelo Hydrogen (espada mao errada, leao oculto, elipsoides) | substituida por T-02B
T-02B | Codex (t19) | VERIFIED | Hydrogen 16:18: typecheck, 6/6 testes, build PASS; aceite preliminar de codigo | revisao visual em T-04/T-05
T-03 | Claude Code (t1c) | VERIFIED | Hydrogen 16:18: aceite tecnico do modulo; 6/6 testes | integracao em T-04
T-04 | Hydrogen (t16) | VERIFIED | integracao + captura real 1920x1080 Vulkan, 0 erros console, emenda continua, 33.5-42.7 FPS preliminar (p95 ~33.4ms) | -
T-05A | Neon (t18) | VERIFIED | Hydrogen 16:39, captura conjunta 1920x1080 | -
T-05B | Codex (t19) | FAILED (rejeitada visualmente) | Hydrogen 16:39: armadura plastica, blocos planos, rosto de bolinhas, calombo na capa | substituida por T-05C
T-05C | Neon (t18) | VERIFIED | Hydrogen 17:03 | -
T-05D | Codex (t19) | VERIFIED | Hydrogen 17:03, com calibracao de presets no T-06 | -
T-06 | Hydrogen (t16) | VERIFIED | benchmark 1920x1080 headless Vulkan AMD Lucienne: recommended 26.1 FPS medio / 30.0 mediano / p95 50.1 ms; high 20.2 FPS; 0 erros; volta completa sem salto. Gate de desempenho PENDENTE (maquina do usuario) | avaliacao do usuario

## Fase P2 (referência abyssal-garden; aprovada pelo Neto)
P2-02 | Hydrogen (t16) | VERIFIED | static shadow bake + KnightShadow + AdaptiveQuality; fixo 32.9 FPS (p95 33.4 ms), adaptativo 37.4 FPS (pixScale 0.72); 0 erros | -
P2-01 | Neon (t18) | VERIFIED | 18:22; Knight.ts, KnightGeometry.ts, KnightTextures.ts (+972/-745) + KnightSdfPoc.ts (novo, ?knight=sdf, 87.9 ms em Node); typecheck/6/build PASS; sem captura | comparacao lado a lado em P2-05
P2-03 | Codex (t19) | VERIFIED | 18:20; Vegetation.ts, Trees.ts, Forest.ts (+123/-74); sombra so em troncos; celulas 24 m; setDetailScale 0.45-1.0; typecheck/6/build PASS; estimativa +29 draw calls em gameplay02 (teto +81), nao medido | medir em P2-05
P2-04 | Claude Code (t1c) | VERIFIED | 18:15; BenchmarkTool.ts (417 linhas, novo) + Keyboard.ts (+12/-2); typecheck/test/build PASS; sem navegador; cabecalho do relatorio fora da janela do hc read | aguardar wiring/revisao do Hydrogen
P2-05 | Hydrogen (t16) | VERIFIED | 1920x1080 fixo: parametrico 30-32.5 FPS, SDF PoC 27.1-28.3 FPS e rosto pior (mantido opcional); B: 1657 frames/55.2 s, avg 30.0 FPS, p95 50 ms, GPU avg 28 ms; adaptativo 40.2 FPS (pix 0.72); 0 erros. Neon nao participou (Hydrogen fez sozinho) | avaliacao do Neto

P2-06B | Hydrogen (t16) | VERIFIED | contact shadow reforcada (alpha 0.78) + sombra alongada (0.52), polygonOffset -8 em +0.052 m, passo sincronizado; PMREM aquecido (aco sem azul); typecheck/6/build OK | -
P2-06A | Codex (t19) | VERIFIED | 19:3x; Trees.ts+Vegetation.ts (+16/-21); copas cast on/receive off; arbustos externos escurecidos/desaturados; typecheck/6/build PASS; sem medicao | gate FPS no B (P2-06D)
P2-06C | Neon (t18) | VERIFIED | 19:36; Knight.ts, KnightGeometry.ts, KnightTextures.ts (+209/-150); olhos +28%, mechas sobre a fenda, bracos afastados com cotovelo flexionado, aco neutro-quente; typecheck/6/build PASS | QA visual na P2-06D
P2-06D | Hydrogen (t16) | VERIFIED | B antes/depois: 30.03 -> 31.25 FPS, GPU 27.99 -> 26.69 ms (copas com sombra sem custo; diferenca dentro do ruido); screenshots shots_p2_06; 0 erros | avaliacao do Neto

## Rodada P3 (parecer do Neon; aprovada pelo Neto)
P3-01A | Hydrogen (t16) | VERIFIED | renderer.compile na carga; typecheck/6/build OK | -
P3-01B | Codex (t19) | VERIFIED | 21:0x; Knight.ts, Landmarks.ts, Vegetation.ts, Trees.ts (+124/-62); capa no vertex shader, casa 35->18 meshes, grama em fitas opacas, alphaTest copas 0.42->0.48; typecheck/6/build PASS | B em P3-01C
P3-01C | Hydrogen (t16) | VERIFIED | B: 30.03 -> 35.86 FPS (+19%), p95 50->33.4, p99 50.1->50.0, max 116.7->66.6 ms, GPU 27.99->20.41 ms; -75 draw calls; grama ficou com laminas largas de 0.30 m (corrigir em P3-02) | -
P3-02 | Neon (t18) | VERIFIED | 21:18; 5 arquivos src/world (+540/-229); luz dourada, rochas FBM, casca, tremocos em alpha cards, cascata, grama 7 laminas finas opaca; typecheck/6/build PASS | B + QA na P3-03
P3-03 | Hydrogen (t16) | VERIFIED | B final: 34.36 FPS, p95 33.4, p99 50.0, max 66.7 ms, GPU 22.22 ms; shots_p3_03; 0 erros | decisao do Neto sobre item 3 (.glb x animacao procedural)

## Bloqueios
Nenhum operacional. Gate de desempenho pendente de medicao no navegador real do usuario.

## Próxima ação
Fluxo dos agentes encerrado pelo Hydrogen em 17:03. Aguardando avaliação visual e de desempenho do usuário (npm run dev).

## Versionamento (pedido do Neto)
- Git local, branch main, sem remote/push. Commit inicial c634b84 (snapshot com Onda 1 em andamento).
- Só o Hermes commita, uma vez por etapa concluída/aprovada. Agentes não usam git.
