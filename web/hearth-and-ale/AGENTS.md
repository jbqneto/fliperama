# Hearth & Ale — instruções permanentes dos agentes

1. Leia `PROMPT_6_3.md`, README.md, docs/GDD.md, docs/ARCHITECTURE.md, docs/ROADMAP.md e references.md. A referência visual principal é `references/01-main-screen-overhead.png`. O GDD e o prompt prevalecem sobre features ilustrativas da imagem.
2. O modelo 6.3 é o arquiteto e desenvolvedor principal: implementa diretamente regras centrais, renderização principal, integração do HUD e validação. Subagentes recebem apenas tarefas simples, pequenas, com contrato, ownership, passos, restrições e critérios de aceitação explícitos. Não delegue o jogo, a arquitetura ou integrações críticas. Registre e revise os diffs antes de integrar.
3. Prioridade: jogo funcional e visualmente convincente no browser. O jogador decide quem contratar e onde posicionar mesas. Não implemente sistemas futuros, backend, multiplayer ou LLMs em runtime sem nova especificação.
4. TypeScript estrito; domínio independente de React, Three.js e relógio real. Estado serializável, sementes determinísticas. Renderer somente observa. Não introduza framework genérico prematuramente.
5. Cada mudança preserva funcionalidades anteriores ou justifica a alteração. Teste invariantes essenciais e execute o jogo em Chromium. Não invente resultados. Reporte comandos, evidências, limitações, custos e alterações.
6. Assets externos: orçamento zero; confira licença e origem por item, registre no manifesto, mantenha arquivos locais. Não use materiais pagos/ambíguos; não envie dados a serviços sem autorização. Referências são inspiração, não texturas ou assets do runtime.
7. Skills/MCP: consulte docs/TOOLS.md; leia instruções, scripts, licenças e permissões antes de propor instalação. Use apenas ferramentas necessárias; sem instalação global ou bypass de segurança por conta própria.
8. Um proprietário por arquivo/módulo/tarefa. Use isolamento se houver paralelismo. Não sobrescreva trabalho alheio. O arquiteto atualiza planejamento e consolida evidências.
9. Sem node_modules, segredos ou binários grandes não aprovados no Git. Testes somente das regras relevantes e fluxos críticos; não criar cobertura artificial.
