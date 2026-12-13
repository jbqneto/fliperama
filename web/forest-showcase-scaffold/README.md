# Forest — Technical Showcase

Scaffold v0.1 para o experimento multiagente com Herdr, Gemini Hydrogen e Hermes. Three.js + TypeScript + Vite, sem backend, sem APIs pagas. O código inicial é um **blockout**, não uma demonstração de qualidade final. **Objetivo único:** fidelidade visual às referências, com Neon como executor visual principal. A execução fluida no navegador da máquina do usuário é condição obrigatória. `docs/PROJECT_SCOPE.md` é a fonte de verdade do escopo, prioridades e limites; `docs/BENCHMARK.md` avalia exclusivamente qualidade visual.

## Executar localmente

Requisitos: Node.js >= 22.13 e npm; navegador desktop com WebGL 2 e aceleração gráfica.

```bash
npm install
npm run dev -- --host 127.0.0.1
```

Abra a URL apresentada pelo Vite. Com a página em foco, use W/S para seguir o circuito nos dois sentidos, Shift para correr, P para caminhada automática e R para reiniciar. O percurso inicial tem cerca de 75,4 m (raio de 12 m). A posição e a tangente são periódicas; não há teletransporte ao completar uma volta.

```bash
npm test           # testes da matemática do loop, sem dependências externas
npm run typecheck
npm run build
npm run preview
```

## Estrutura

```text
src/
  core/ForestDemo.ts           # cena, renderer, ciclo de execução, HUD
  world/LoopPath.ts            # percurso fechado e cálculo de posição/tangente
  world/Forest.ts              # terreno, trilha e vegetação provisória
  character/Knight.ts          # contrato Character + modelo provisório
  camera/ThirdPersonCamera.ts  # câmera de perseguição suavizada
  input/Keyboard.ts            # controles da versão inicial
  main.ts                      # ponto de entrada
  style.css                    # interface mínima
public/assets/                 # assets reais de execução (a obter/produzir)
reference/                     # arte conceitual, não assets de runtime
  01-forest-loop.png
  02-gameplay-camera.png
  03-knight-character-sheet.png
  04-knight-transparent-poses.png
  05-knight-hero.png
  README.md
AGENTS.md                      # instruções comuns aos agentes
PROMPT.md                      # prompt de execução para Gemini Hydrogen
docs/                         # escopo visual, benchmark, plano e origem de assets
tests/                        # testes essenciais do circuito
```

## Estado da entrega

A base contém o loop de renderização, câmera, movimento ao longo da trilha, proxies geométricos, luz e sombras simples e HUD com métricas de renderização. Não contém modelo GLB de alta qualidade, áudio, colisões, navegação livre, câmera orbital, shaders avançados ou assets finais. Estes são deliberadamente responsabilidades dos agentes avaliados. O blockout circular pode ser expandido para um caminho orgânico fechado.

As cinco imagens são referências visuais conceituais; não são modelos 3D nem imagens de fundo para simular renderização. A referência 01 prevalece para topologia. Consulte `reference/README.md`.

## Entrega ao coordenador

Abra esta pasta no ambiente Herdr. Envie `HERMES_PROMPT.md` ao Hermes e `PROMPT.md` ao Gemini Hydrogen High. Hermes monitora a execução e o Hydrogen coordena tecnicamente. Peça ao Hydrogen e ao Neon que leiam `docs/PROJECT_SCOPE.md`, `docs/BENCHMARK.md`, `AGENTS.md` e as cinco imagens. O Neon é o executor visual principal. O projeto registra os agentes previstos, mas não pressupõe disponibilidade, IDs de terminal ou um comando específico do Herdr. O coordenador deve descobrir os agentes e suas ferramentas no ambiente real.

## Validação do scaffold

O teste matemático do circuito foi executado com Node.js v22.16.0. A instalação de dependências não pôde ser realizada neste ambiente por falha de resolução DNS do registry.npmjs.org; portanto o build, typecheck e a execução no navegador ainda devem ser verificados localmente. Não há package-lock.json: gere-o ao instalar as dependências e versione-o. As versões diretas foram fixadas em package.json para reduzir variação. Nenhuma métrica de FPS foi medida aqui.
