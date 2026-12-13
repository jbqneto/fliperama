# Roadmap — milestones

Cada etapa é uma entrega pequena e executável. O arquiteto e desenvolvedor principal (6.3) atualiza task_plan.md, findings.md e progress.md conforme o trabalho, com status e evidências. Não avançar por simples mensagem de “concluído”.

| Marco | Escopo | Gate de aceitação |
|---|---|---|
| M0 — scaffold (entregue parcialmente validado) | Domínio, UI inicial, placeholders, preview offline | testes core verdes; build 3D e smoke pendentes |
| M1 — primeira versão 3D verificável | Instalar deps, lockfile, typecheck, build, browser | Vite abre, WebGL renderiza, zero erros críticos, contratação/mesa/dia/save verificados |
| M2 — art pass | Selecionar assets, normalizar GLB, piso, paredes, cozinha, mesa e 2–4 personagens base | manifesto/licenças completos, mesma escala, câmera ortográfica elevada e interior legível como referências, HUD legível, FPS medido quando possível, sem regressões |
| M3 — gameplay pass | Feedback de filas, animações simples, congestionamento melhorado se necessário | 7 dias jogados; duas estratégias distintas; nenhum pedido travado; lucro e reputação coerentes |
| M4 — balanceamento e entrega | Ajustar constantes por simulação e playtest, tutorial curto | estratégias viáveis, funcionário premium não domina sempre, layout significativo, build final |
| Futuro | Preços/cardápio, decoração, expansão, fornecedores | nova especificação e aprovação |

## Aceitação da primeira versão

- Começar com 500 moedas, 2 mesas, equipe inicial. O jogador pode contratar e demitir durante preparação.
- Comprar e mover mesas dentro do espaço. Invalidar bordas, sobreposição, bloqueio da cozinha e cadeiras sem acesso.
- Melhor cozinheiro melhora qualidade; atendente mais rápido reduz tempo efetivo de entrega, respeitando o percurso. Maior lotação pode reduzir conforto e throughput.
- Clientes entram, pedem, recebem, pagam ou abandonam; caixa, receita, custo, folha, satisfação e reputação são rastreáveis.
- Pausar e acelerar. Salvar/restaurar a partida 3D; fechar dias sem duplicar salários.
- HUD mostra caixa, lucro operacional, reputação e ocupação; equipe, mesas e finanças. Sem menus futuros implementados. A imagem de referência não autoriza novos sistemas.
- Demonstrar visualmente o grid, o cenário e pelo menos 20 NPCs em teste de carga separado, mesmo se o jogo inicial operar com menos. Não alterar capacidade artificialmente só para bater o alvo.

## Backlog de correções conhecidas

Validar build 3D; medir FPS; substituir proxies por assets aprovados; animação de caminhada/sentar/servir e saída; separar real congestionamento de aproximação; adicionar testes de integração browser reproduzíveis; melhorar persistência/erros; ajustar feedback de espera e equilíbrio. Não adicionar dependências sem motivo.
