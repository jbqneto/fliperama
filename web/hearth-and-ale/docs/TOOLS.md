# Manifesto de ferramentas — propostas, não instalações

Fonte: [AI Tools Catalog](https://jbqneto.github.io/ai-tools-catalog/) e seu [repositório](https://github.com/jbqneto/ai-tools-catalog). Recursos classificados na revisão desta conversa. O catálogo é referência, não um servidor MCP. Verifique README, SKILL.md, dependências, scripts, licença, custo e compatibilidade com cada host antes de adotar. Não execute installers sem aprovação. Prefira escopo de projeto, versões/commits fixados e teste reversível. Não confundir licença do código da ferramenta com licença de seus outputs.

## Prioritários

| Recurso | Tipo | Responsável / uso |
|---|---|---|
| [Planning with Files](https://github.com/OthmanAdi/planning-with-files) | Skill | 6.3: plano, evidências, progresso entre sessões |
| [Three.js Game Skills](https://github.com/majidmanzarpour/threejs-game-skills) | Coleção | 6.3: gameplay, gráficos, UI e QA; apoio delimitado por subagentes |
| [Awesome GameDev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Coleção | Design, NPCs, câmera, level design, save, otimização; selecionar apenas as skills aplicáveis |
| [Three.js Skills](https://github.com/CloudAI-X/threejs-skills) | Coleção | 6.3: loaders, iluminação, materiais e animação, verificar versão |
| [Superpowers](https://github.com/obra/superpowers) | Coleção | Engenharia: debugging, testes, revisão; usar seleção mínima |
| [Dashboard Design Skill](https://github.com/abdiraimov-otabek/dashboard-design-skill) | Skill | UI: KPIs e hierarquia do HUD |
| [Impeccable](https://github.com/pbakaus/impeccable) | Skill | QA visual do HUD; evitar live mode não revisado |
| [Anthropic Skill Creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator) | Skill | 6.3: transformar aprendizado validado em skills próprias |
| [Polyfork](https://polyfork.dev/assets) / [MCP](https://polyfork.dev/agents) | Assets + MCP | Buscar assets low-poly e conferir licença específica |
| [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | MCP + add-on | 6.3 ou auxiliar com tarefa isolada: normalização e export GLB; requer Blender, revisar acesso e scripts |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | MCP | QA: navegador, screenshots e exploração; não substitui asserts automatizados |
| [Context7](https://github.com/upstash/context7) | MCP | Consultar docs de versões instaladas; revisar custos/limites |

## Complementares, sob demanda

- [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios): referência de papéis e briefs; não copiar toda a estrutura nem hooks Claude para o host automaticamente.
- [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), [Taste Skill](https://github.com/Leonxlnx/taste-skill): selecionar se a identidade visual precisar de apoio; não empilhar três skills de design conflitantes.
- [GSAP Skills](https://github.com/greensock/gsap-skills) e [GSAP](https://github.com/greensock/GSAP): motion do HUD; não controlar simulação; revisar licença da biblioteca.
- [3D Garden](https://3dgarden.app/): catálogo ainda não verificado quanto a inventário e licenças.
- [Theatre.js](https://github.com/theatre-js/theatre), [Effekseer](https://github.com/effekseer/Effekseer): câmera e VFX futuros.
- [FreeMoCap](https://github.com/freemocap/freemocap): captura experimental; evitar até necessidade real.
- [Addy Osmani Agent Skills](https://github.com/addyosmani/agent-skills), [Matt Pocock Skills](https://github.com/mattpocock/skills): alternativas a Superpowers, não instalar todas.
- [Understand Anything](https://github.com/Egonex-AI/Understand-Anything): arquitetura quando o código justificar.
- [Teardown](https://github.com/elvarofficial/teardown): inspiração de instrumentação 3D vinculada ao estado, não engine de jogos.
- [React Three Fiber](https://github.com/pmndrs/react-three-fiber): alternativa ao uso direto de Three.js; não adicionar junto sem razão.
- [Recast](https://github.com/recastnavigation/recastnavigation): navmesh futura; grid atual usa BFS.

## Assets externos não confirmados como entradas do catálogo

[Quaternius](https://quaternius.com/), [Kenney](https://kenney.nl/assets), [Mixamo](https://www.mixamo.com/), [Tripo](https://www.tripo3d.ai/). Tripo Free: documentação discutida anteriormente diverge sobre uso comercial; não utilizar seus outputs em release sem confirmação de direitos. Pesquisar licença específica de cada asset/animação, atribuição, direito de redistribuição junto ao jogo, formatos e custo. Sem compras nem créditos pagos. glTF Transform é candidato externo para otimização; EasyStar.js é candidato externo para A*; não instalar nesta fase sem justificativa.

## Orientações do catálogo para os agentes

- [llms.txt](https://jbqneto.github.io/ai-tools-catalog/llms.txt), [index JSON](https://jbqneto.github.io/ai-tools-catalog/api/catalog.json), [prompts JSON](https://jbqneto.github.io/ai-tools-catalog/api/prompts.json), [guia de acesso](https://github.com/jbqneto/ai-tools-catalog/blob/main/docs/AGENT_ACCESS.md). Filtrar índice localmente, abrir detalhes só de candidatos relevantes, confirmar upstream e não inventar compatibilidade.
- [Iterative Three.js Fantasy RPG](https://github.com/jbqneto/ai-tools-catalog/blob/main/src/content/prompts/iterative-threejs-fantasy-rpg.md): adaptar loop incremental (não copiar combate/RPG nem arquitetura single HTML como produção).
- [Agent Skills Installation Guide](https://github.com/jbqneto/ai-tools-catalog/blob/main/src/content/prompts/agent-skills-installation-guide.md): inspeção antes de instalar.
- [Composable Agent Workspace](https://github.com/jbqneto/ai-tools-catalog/blob/main/src/content/prompts/composable-agent-workspace-blueprint.md): papéis, contexto persistente e carregamento seletivo.

## Protocolo de assets

Buscar primeiro Polyfork; usar placeholders existentes para evitar bloqueio. Para cada candidato registrar URL, autor, licença e evidência, data de verificação, custo, formato, escala, rig/clips, uso permitido, checksum e caminho local. Não importar se desconhecido ou incompatível. Guardar os GLB em public/assets e não depender de CDN no jogo. Não publicar assets-fonte se a licença não permitir.

## Skills próprias a criar após evidência

`tycoon-game-design`, `economic-simulation`, `grid-construction`, `npc-task-system`, `low-poly-asset-pipeline`, `tycoon-playtesting`. Primeiro validar uma tarefa real; documentar trigger, entradas, procedimento, erros comuns, critérios de aceitação e avaliação. As regras específicas da taverna ficam no GDD, não em skill genérica. Não criar seis skills vazias antecipadamente.
