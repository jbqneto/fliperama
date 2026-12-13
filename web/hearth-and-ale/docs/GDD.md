# Game Design Document — V0.1

## Visão e restrições acordadas

Hearth & Ale (nome de trabalho) é um Tycoon medieval em 3D isométrico para navegador. O jogo começa pequeno e expande sistemas de forma incremental. A economia e o salão são o jogo; decoração e produção própria chegam depois. O jogador gerencia, não controla diretamente os NPCs. Câmera ortográfica elevada, com salão inteiro legível; referências visuais e orientação de câmera em `references.md`. Orçamento de aquisição de assets do MVP: €0. Não confundir custo de assets com custo dos modelos de IA ou infraestrutura.

## Core loop

Preparar equipe e salão → abrir → clientes entram → sentam → pedido → cozinheiro prepara → atendente entrega → cliente consome e paga → satisfação → fechamento → avaliar lucro e reputação → reinvestir. Repetir.

O jogador precisa observar o gargalo: fila de pedidos, capacidade, cozinha ou custo de pessoal. Um funcionário caro não é automaticamente vantajoso. Capacidade maior não garante lucro.

## Regras atuais (propostas de balanceamento, não decisões finais)

| Item | Valor inicial |
|---|---|
| Salão | 12 × 10 células; 1 célula = 1 m × 1 m em world units |
| Caixa | 500 moedas |
| Mesas | 2, com 4 lugares cada |
| Equipe | 1 cozinheiro e 1 atendente aprendizes |
| Mesa | 45 moedas, revenda 22 |
| Refeição fixa | 12 moedas, custo 3 por preparo |
| Dia | 120 ticks de chegadas, encerramento ao esvaziar ou tick 240 |
| Paciência | 42 ticks desde entrada (após sentar) |
| Reputação | 50/100 inicialmente |
| Progresso | 250 de lucro operacional acumulado + reputação 65: marco futuro de cardápio |

Funcionários:

| Papel | Nível | Salário/dia | Efeito |
|---|---|---:|---|
| Cozinheiro | Aprendiz | 15 | qualidade 40 |
| Cozinheiro | Experiente | 30 | qualidade 70 |
| Cozinheiro | Mestre | 60 | qualidade 95 |
| Atendente | Aprendiz | 10 | velocidade 1× |
| Atendente | Experiente | 25 | velocidade 1,5× |
| Atendente | Especialista | 45 | velocidade 2× |

Limites provisórios: 3 cozinheiros, 6 atendentes. Cada cozinheiro prepara um pedido por vez em 5 ticks, e cada atendente atende um pedido por vez, ida até a cadeira e retorno à cozinha. O preparo consome dinheiro mesmo se o cliente abandonar; não existe estoque explícito no MVP. A equipe recebe no fechamento. Contratação, demissão e mudanças de mesa só na fase de preparação; isso simplifica invariantes durante atendimento e é uma decisão inicial a validar com o usuário. Reservar caixa para folha. A primeira equipe pode ser insuficiente; contratar o segundo atendente é uma estratégia válida. Não há falência formal: se faltar caixa, o jogador precisa reorganizar a equipe ou vender móveis.

## Grid e circulação

Mesa no centro + quatro cadeiras nas células cardeais (cinco células). Coordenadas inteiras x,z, nenhuma medida em px: pixels dependem da câmera. Móveis fixos e pegadas bloqueiam caminho. As células da entrada e serviço são reservadas. A cadeira exige uma célula adjacente acessível a partir da cozinha e entrada. O BFS encontra caminho mínimo com custo unitário; A* é opção futura se a grade crescer. Colocação inválida não cobra dinheiro. A satisfação sofre penalidade local por acesso estreito e distância entre mesas; o atendimento demora mais em percursos longos e mesas apertadas. Os trajetos disputam células livres. A travessia em sentidos opostos usa lados distintos do corredor. Na disputa por uma mesma célula, quem não consegue avançar aguarda. A porta e o posto da cozinha permitem ocupação compartilhada. O atraso entra na espera usada pela satisfação. Ao perder um cliente, o atendente volta à cozinha pelo salão.

## Satisfação e economia

Cada serviço avalia: 40% qualidade da comida, 35% atendimento medido pelo tempo de espera, 25% conforto. Cliente perdido recebe 20 pontos. Uma refeição paga uma única vez ao fim do consumo. Reputação do próximo dia = 65% reputação anterior + 35% média das avaliações; demanda cresce com reputação. Lucro operacional = receita − ingredientes − salários. Compra/venda de móveis altera caixa, não lucro operacional. Preço fixo implica ausência de fator preço no score (adicionar quando liberar precificação).

Todos os números ficam em config.ts ou funções explícitas. Balanceamento não validado por playtest humano. A simulação deve fornecer sinais visíveis de espera/abandono e motivo do prejuízo; o HUD atual é funcional, mas ainda pode melhorar diagnóstico.

## Progressão

Nível inicial: equipe e mesas. Marcos futuros, a definir separadamente: precificação, cardápio, construção modular/decoração, expansão, fornecedores/estoque, hospedagem, produção e filiais. Usar lucro acumulado e reputação, não simples passagem de tempo. O scaffold só sinaliza o primeiro marco; nenhum recurso futuro é realmente desbloqueado ainda.

## Não objetivos da V0.1

Backend, multiplayer, autenticação, cidade explorável, física complexa, preços dinâmicos, estoque real, fornecedores, expansão do imóvel, menu de receitas, hospedagem, turnos de pessoal, diálogos generativos, mobile-first, arte final de produção (mas o vertical slice deve ser visualmente convincente). Sem compras automáticas ou chamadas de IA em runtime. Sem generalizar a engine para outros jogos até existir necessidade demonstrada.
