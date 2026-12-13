# Validação 3D · 12 de dezembro de 2026

Node 26.8.2, npm 12.2.0, Vite 6.4.6 e Chromium 156.0.8078.4 headless com WebGL2. Dependências e lockfile já estavam presentes. Ambiente sem histórico Git. O diretório dist é regenerável.

- `npm run test:core` passou nos 15 casos, incluindo saída após pagamento e fechamento simultâneo por limite e salão vazio. `npm run typecheck`, `npm run preview:offline` e `npm run build` passaram. Vite advertiu sobre o JS de 788 kB minificado (217 kB gzip).
- Rodei `npm run dev` e `npm run preview -- --host 127.0.0.1 --port 4217`. O fluxo final no build em 127.0.0.1:4217 terminou sem erros de console ou página. Para repetir, com Playwright disponível ao Node e Chromium instalado, execute `HEARTH_AND_ALE_GAME_URL=http://127.0.0.1:4217 HEARTH_AND_ALE_VULKAN=1 node tools/smoke.cjs`. Omita HEARTH_AND_ALE_VULKAN para o backend padrão. HEARTH_AND_ALE_CHROMIUM permite indicar o executável. Playwright é ferramenta externa de teste, sem dependência no jogo.
- Em contexto isolado, contratei um atendente, tentei sobreposição no piso com caixa intacto, comprei, movi e vendi pela grade. Caixa de 500 para 455 e 477. Pausei, acelerei a 8× e encerrei o dia com 17 atendidos, zero perdidos, satisfação 57%, receita 204, ingredientes 51 e salários 35. Lucro 118, caixa 595 e estado idêntico após recarga. Comprei outra mesa no piso 3D, girei e apliquei zoom.
- [Início](evidence/inicio.png), [grade](evidence/grade.png) e [atendimento](evidence/partida.png) em 1280×720. [Salão](evidence/sala-1080.png) e [rotação](evidence/rotacao.png) em 1920×1080. A elevação próxima de 57° e o corte das paredes mantêm a visão do interior das referências 01 e 03–05. A arte procedural tem menos detalhe de materiais e de personagens que o conceito 01. O painel fica à direita.
- [Carga sintética](evidence/carga.png) com 17 trajetórias de saída em vaivém e 3 funcionários, injetada apenas no contexto de teste. Ryzen 7 5700U, AMD Radeon integrada RADV RENOIR via ANGLE Vulkan, janela 1280×720, canvas 943×563, velocidade 2×. Contagem de limpezas do buffer de cor principal, uma por renderização, 301 em 5007,8 ms (60,1 FPS). No SwiftShader, 124 em 5021,3 ms (24,7 FPS) a 2×, com canvas interno 565×337. Mesmo teste, janela e máquina. Não mede a apresentação física do monitor. A meta de 30 FPS continua pendente no modo por software.
- [Detalhe dos personagens](evidence/personagens.png) em pausa e zoom. Esqueleto com 11 ossos, poses de preparo, caminhada, transporte, assento e alimentação. Luz de lanternas e velas, sombras de contato e revestimento de pedra na cozinha. Orçamento de assets consumido de €0.

## Circulação e economia

Execute `node --experimental-strip-types tools/balance.ts` na raiz. Cinco sementes (2026, 1, 42, 12345 e 999), seis estratégias e sete dias por cenário. Nenhuma das 210 jornadas chegou ao limite de 240 passos. O caixa conferiu após cada fechamento. Cada célula dos corredores foi checada a cada ciclo. A entrada e o posto de serviço aceitam várias pessoas e ficam fora da contagem. Com duas mesas e dois atendentes aprendizes, as ocorrências caíram de 347 para zero nas mesmas 35 jornadas. O primeiro dia da semente 2026 passou de 17 conflitos a zero, com lucro de 118 em ambas as versões.

As três colunas centrais mostram a semente 2026. A última coluna cobre as cinco sementes. O investimento de 45 moedas na mesa adicional afeta o caixa separadamente.

| Equipe e disposição | Atendidos | Lucro | Reputação | Faixa de lucro em sete dias |
|---|---:|---:|---:|---:|
| Inicial | 24 | -217 | 31 | -241 a -181 |
| Segundo atendente aprendiz | 106 | 658 | 53 | 643 a 682 |
| Dois atendentes aprendizes e mesa extra em (3,7) | 67 | 211 | 39 | 211 a 295 |
| Dois atendentes aprendizes e mesa extra em (8,2) | 130 | 925 | 58 | 874 a 925 |
| Um mestre e um especialista, duas mesas | 69 | -279 | 55 | -303 a -258 |
| Cozinheiro experiente e dois atendentes aprendizes | 95 | 409 | 56 | 403 a 436 |

Com o tráfego e o retorno após abandono, o lucro da dupla em duas mesas caiu de 748 para 658 na semente 2026. Os parâmetros de preços, salários e paciência foram mantidos. A equipe inicial perde dinheiro nas cinco sementes. A próxima sessão humana deve verificar se o jogador percebe a fila e consegue se recuperar ao contratar ou mudar o salão. Não houve playtest humano. A colisão é discreta e as malhas podem se cruzar visualmente em curvas ou alta velocidade. A prévia 2D foi regenerada, sem repetir o teste de navegador 2D.

## Registro histórico do scaffold

Ambiente de criação: Node 22.16.0, TypeScript global 5.8.3, Chromium headless. Nenhuma instalação de dependências externas feita.

| Verificação | Resultado |
|---|---|
| `tsc --noEmit -p tsconfig.core.json` | aprovado |
| `npm test` | 11/11 aprovados |
| Transpilação sintática TSX de App, TavernScene, main e vite.config | sem diagnósticos de sintaxe; não é typecheck completo |
| Preview offline | gerada a partir de TypeScript compartilhado; Chromium/Playwright smoke aprovado |
| `npm view three version` | bloqueado por DNS EAI_AGAIN no registry.npmjs.org |
| npm install, lockfile, build Vite, WebGL runtime e FPS | não executados/validados |

Smoke 2D: Chromium recebeu o conteúdo de preview/index.html via `page.set_content`, pois `file://` retornou ERR_BLOCKED_BY_ADMINISTRATOR neste ambiente. Contratou segundo atendente aprendiz, comprou mesa na célula (3,7), verificou 12 lugares, abriu taverna, acelerou 8× e aguardou Dia 2. Relatório observado: 13 atendidos, lucro operacional 70 moedas, reputação 49%; zero eventos pageerror. Não implica que a versão 3D foi testada.

Exemplo determinístico sem nova mesa (seed 2026): 1 atendente aprendiz → 5 atendidos, −16 de lucro; 2 atendentes aprendizes → 17 atendidos, +118; 3 aprendizes → 17 atendidos, +108. Esses são resultados de uma seed, não balanceamento global. O teste de contratações verifica que uma estratégia mais cara não é automaticamente melhor.

Lacunas: cena usa proxies e interpolação simples, sem rig, animação de saída ou collision avoidance; relógio para ao fechar; grade não implementa piso multiandar; preview não salva; persistência 3D precisa de teste em browser e validação mais profunda de esquema; UI completa ainda requer verificação visual. O código de renderização foi inspecionado e transpilado, mas não executado com Three.js. Nenhuma integração com Hermes foi realizada.

## Revision for 6.3

Only documentation, generated visual references and optional SVG source assets were added/updated. No gameplay or Three.js source was changed. Previous test results remain historical, not rerun in this revision. Browser 3D validation remains pending.
