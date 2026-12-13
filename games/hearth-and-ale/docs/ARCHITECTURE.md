# Arquitetura técnica

## Escolha

Three.js direto + React 19 + TypeScript + Vite. HUD em DOM/CSS, não dentro do canvas. Three.js é renderer, não a engine econômica. Estado React local nesta fase; introduzir Zustand apenas se o acoplamento do HUD justificar. React Three Fiber é alternativa catalogada, não dependência obrigatória. Não usar Next.js/SSR para o jogo local. O WebGL2 é a baseline; não exigir WebGPU. A demo offline 2D valida as regras sem depender de bibliotecas externas.

```text
src/
  simulation/  config, grid, engine, persistence
  rendering/   TavernScene (Three.js, câmera e proxies visuais)
  ui/          App e CSS
  main.tsx
public/assets/ manifesto, atribuições, futuros GLB
preview/       HTML autocontido gerado; não editar diretamente
tools/         gerador e UI da prévia
tests/        invariantes determinísticos
```

## Estado e fluxo

`newGame(seed)` cria o estado. `hire`, `fire`, `place`, `sell`, `openDay` são comandos de domínio; retornam novo estado e mensagem. `step` transforma um snapshot de simulação em outro. `setInterval` só solicita passos; a simulação não usa relógio real. O renderer interpola posições e não altera as regras. Todos os valores econômicos são inteiros; os scores podem ter decimais. Uma fonte de verdade. IDs únicos e persistência versionada. A entrada de save tem validação estrutural mínima, não é uma fronteira de segurança robusta; endurecer antes de importar saves externos.

## Regras essenciais

- Sem sobreposição ou cadeiras inacessíveis. BFS e verificações de acessibilidade no domínio.
- Uma reserva por cadeira, um pedido por funcionário, pagamentos e salários sem duplicidade.
- Resultado operacional separado de fluxo de caixa de móveis. Não gastar caixa reservada à folha.
- A mesma seed + mesmas decisões gera a mesma sequência.
- Nenhum estado econômico deriva de FPS, escala de câmera ou geometria do asset.
- Fase de preparação versus atendimento explícita; sem mudanças espaciais no atendimento até nova especificação.

## Câmera e HUD

Câmera ortográfica elevada, enquadramento inicial de toda a taverna e corte/ocultação das paredes que prejudicam a visão. Ver `references.md` e o mockup 01. A UI deve deixar a área de jogo dominante. A geometria e câmera atuais são placeholders ajustáveis pelo 6.3; não considerar concept art como implementação.

## Assets

GLB local. Normalizar escala, origem, orientação, materiais, dimensões, rig/clip names e footprint lógico; exportar somente após inspeção. Modelo visual não determina sozinho a célula ocupada. Reutilizar geometrias e materiais. Preferir meshes low-poly e animações compartilháveis; sombras seletivas. Alvo provisório: 30 FPS mínimo, 60 FPS desejável em laptop desktop, com 20 NPCs na prova de conceito; medir, não afirmar. Instancing/Web Workers somente mediante profiling.

## Testes

`npm test` executa testes Node de TypeScript puro; `npm run test:core` inclui tsc do domínio. Teste browser real é gate para a próxima etapa: executar Vite, verificar console, compra/posicionamento (válido e inválido), contratação, abertura, 8×, fechamento, save/reload, câmera e WebGL. Use Playwright e screenshots; não considere screenshot prova de contabilidade. A prévia 2D e a versão 3D devem compartilhar engine; sem reimplementar economia no HUD.

## Atualização da versão jogável

A saída usa departures, opcional para saves v1 anteriores. Após liberar a reserva, o cliente percorre a rota inversa de acesso à cadeira. Apenas customers participa da ocupação e dos pedidos. A última saída encerra o dia após o período de chegadas, com limite rígido preservado.
O relógio do HUD converte cada ciclo em cinco minutos a partir de 12h. O agendador compensa atrasos em lotes limitados a 12 passos. A câmera controla o corte das paredes e as sombras estáticas. O renderer reutiliza geometrias e agrupa instâncias por grupo e geometria. A resolução adaptativa afeta somente o canvas.

## Tráfego e personagens

A cada ciclo, moveThroughHall calcula o orçamento de passos de cada personagem. Em cada subpasso, resolve as cadeias de ocupantes na ordem de saídas, chegadas e atendentes. Uma cadeia pode avançar até uma célula livre ou fechar um ciclo de trocas. Se um destino já foi ocupado naquele subpasso, a rota continua pendente. Um atraso suspende a contagem de entrega e retorno do atendente. A cadeira só fica disponível para nova reserva quando o ocupante anterior sai dela. O posto de serviço e a entrada são compartilhados.

O módulo character.ts cria uma SkinnedMesh com 11 ossos por personagem e pesos rígidos por vértice. As poses respondem à ação, à velocidade e à pausa. Na troca de células os personagens descrevem arcos opostos. A simulação garante exclusividade discreta nos corredores, sem teste físico de contato contínuo entre malhas.

Após seis quadros consecutivos acima de 65 ms durante o atendimento, o renderer usa pixel ratio 0,6 e guarda cor e profundidade do cenário em WebGLRenderTarget. A câmera, o tamanho do canvas e a disposição das mesas invalidam o cache. A preparação restaura a resolução original. O HUD permanece em HTML na resolução nativa.
