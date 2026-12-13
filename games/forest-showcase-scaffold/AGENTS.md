# Instruções compartilhadas — Forest Technical Showcase

## Objetivo
Avaliar exclusivamente a fidelidade visual às imagens, principalmente a capacidade do Neon de produzir o resultado. A execução adequada no navegador da máquina do usuário é condição de aceitação. Leia `docs/PROJECT_SCOPE.md` (prevalece sobre instruções anteriores), PROMPT.md e reference/README.md; inspecione as imagens antes de editar. Áudio, arquitetura e coordenação são auxiliares, não critérios de nota.

## Contratos e invariantes
- Three.js, TypeScript, Vite; use metros, Y para cima, +Z como frente local do personagem. Corrija a orientação de GLBs dentro de um grupo de adaptação.
- O percurso principal é fechado e contínuo. A posição e tangente na emenda devem coincidir; não deve haver teleporte visual, tela de carregamento nem reinício do áudio a cada volta.
- O personagem é um modelo 3D real, com corpo inteiro visível na câmera padrão, armadura prateada, capa vermelha e espada. Proxies atuais são descartáveis.
- A referência 01 determina o cenário e circuito; 02 determina câmera; 03–05 determinam identidade visual.
- Arte conceitual não é asset de runtime; é proibido usar a imagem de referência como fundo que falsifique o resultado 3D.
- Não adicionar combate, inimigos, multiplayer, missões, inventário, progressão, mundo aberto, backend, login, banco de dados, menus complexos, sistemas genéricos desnecessários ou serviços pagos. Controles e câmera devem servir à inspeção visual; não ampliar gameplay.
- Assets gratuitos externos são permitidos; verifique licença, origem e registre em docs/ASSET_MANIFEST.md. Não deixe URLs de runtime dependerem de hotlinking.
- Preserve os testes essenciais; adapte-os caso altere o contrato de percurso.

## Cooperação
- O coordenador técnico Gemini Hydrogen High descobre agentes e ferramentas disponíveis; não assuma que um agente existe. Hermes (Haiku Low) supervisiona comunicação, estados e skills de orquestração, sem tomar decisões técnicas ou editar o jogo. Defina proprietário de cada módulo e contratos antes de iniciar tarefas paralelas.
- Cada agente deve comunicar plano, arquivos de sua responsabilidade, decisões, testes e bloqueios. Evite edição simultânea dos mesmos arquivos; se necessário, use branches/worktrees conforme capacidades reais do Herdr.
- Neon lidera e executa o trabalho visual, incluindo direção artística, composição e revisão de fidelidade; os demais apoiam. O coordenador controla integração em src/core e dependências compartilhadas. Delegados podem propor mudanças de contrato e dependências antes de editar arquivos compartilhados.
- O ambiente inicial é propositalmente simples: substitua a arte provisória, não a preserve como qualidade final. Priorize um pequeno cenário rico sobre extensão.
- Execute npm install, npm run typecheck, npm test e npm run build. Capture evidências reais do navegador, compare com as referências e revise visualmente ao menos duas vezes. Meça desempenho conforme docs/PROJECT_SCOPE.md; se a máquina-alvo não estiver acessível, deixe aceitação pendente. Não invente resultados, screenshots, agentes executados ou métricas.
- Documente contribuições, fontes dos assets, medições, limitações e desvios da referência. Não inclua node_modules ou dist em entregas versionadas.

## Protocolo operacional
- Hydrogen define tarefas e decisões em docs/COORDINATION.md; Hermes mantém docs/AGENT_STATUS.md. Evitem escrever no arquivo do outro.
- Cada tarefa tem ID, proprietário, escopo de arquivos, critérios de aceitação e estado. Estados operacionais: PENDING, SENT, RUNNING, BLOCKED, REPORTED_DONE, VERIFIED, FAILED, UNKNOWN. VERIFIED só após confirmação técnica do Hydrogen.
- Cada resposta de conclusão inclui ID, estado, arquivos, verificações efetivamente executadas, evidências e bloqueios. Hermes preserva mensagens relevantes e não presume conclusão a partir de um prompt ocioso.
- Hermes atua apenas sobre os terminais explicitamente vinculados ao workspace deste projeto. Não interrompa agentes ocupados nem envie tarefas duplicadas. Melhorias em skills compartilhadas devem preservar compatibilidade, ser pequenas, documentadas e testadas; não altere outras configurações ou projetos sem autorização.
