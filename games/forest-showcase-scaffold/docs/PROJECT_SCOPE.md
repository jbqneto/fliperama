# Escopo definitivo — Visual First

Este documento é a fonte de verdade para objetivo, escopo e aceitação. Em caso de conflito, prevalece sobre instruções anteriores do experimento.

## Objetivo único
Avaliar principalmente a capacidade do Gemini Neon High, com apoio dos demais agentes, de reproduzir em Three.js, no navegador e em tempo real, o ambiente, o personagem e a composição/interface visual das imagens em `reference/`, com a maior fidelidade possível. O usuário julgará o resultado visual efetivamente renderizado, não a quantidade de código, funcionalidades ou a arquitetura multiagente. A execução adequada no computador do usuário é condição obrigatória de aceitação. Áudio e controles são suporte à demonstração, não critérios de pontuação.

## Referências e prioridades
- `01-forest-loop.png`: referência principal do ambiente e percurso fechado; árvores, trilha de pedra, vegetação densa, flores, musgo, rochas, casa de telhado azul, riacho, iluminação e profundidade.
- `02-gameplay-camera.png`: composição de terceira pessoa, cavaleiro de corpo inteiro, escala e integração visual. Não prevalece sobre a topologia circular de 01.
- `03-knight-character-sheet.png`, `04-knight-transparent-poses.png`, `05-knight-hero.png`: identidade, anatomia, armadura prateada ornamentada, capa vermelha, espada, silhueta e materiais.
- Reconstruir a cena tridimensional real. Não usar a referência como fundo, billboard do personagem ou renderização pré-gravada que simule o resultado. Assets 3D externos gratuitos/licenciados são permitidos; registrar origem e licença.
- Priorizar composição, silhuetas, escala, distribuição, materiais e luz antes de detalhes secundários. Reproduzir o enquadramento de referência na câmera padrão, sem impor proporção de tela que contradiga a imagem.

## Escopo mínimo
Uma pequena floresta rica, com caminho fechado contínuo, personagem 3D detalhado, idle/caminhada/corrida e câmera traseira suave mostrando o corpo inteiro. Preservar caminhada automática e controles básicos para inspeção. Câmera livre/zoom e movimentação fora da trilha são opcionais se contribuírem diretamente à avaliação; não são bloqueadores. Sons naturais discretos, sem música; não atrasar refinamento visual por um sistema de áudio sofisticado. Interface discreta, sem HUD permanente desnecessário; diagnóstico sob demanda.

## Fora do escopo
Combate, inimigos, NPCs, missões, inventário, progressão, multiplayer, mundo aberto, backend, autenticação, banco de dados, menus complexos, física genérica sofisticada, sistemas extensíveis para funcionalidades futuras, documentação excessiva e serviços/APIs pagos. Não refatorar por estética arquitetural sem benefício concreto à fidelidade, execução ou integração. Não expandir a quantidade de cenários. Não tratar geração de assets do zero como obrigação.

## Execução e desempenho (gate, não pontuação)
- Three.js + TypeScript + Vite, navegador desktop, renderização local em tempo real. Sem serviço remoto de renderização. A aplicação deve iniciar com npm install e npm run dev e gerar build funcional.
- Identificar CPU, GPU, RAM, navegador, aceleração gráfica e resolução do computador de execução, se acessíveis. Não presumir que o hardware dos agentes ou de um navegador headless é equivalente ao do usuário.
- Meta proposta: 60 FPS em 1920x1080; piso provisório de 30 FPS sustentados no preset recomendado, sem travamentos ou stutter recorrente. Metas e resolução são ajustáveis conforme hardware medido e decisão do usuário; não são medições já realizadas.
- Manter preset recomendado que maximize a fidelidade dentro do desempenho aceitável. Permitir reduzir qualidade/resolução; se houver tempo, preset de qualidade máxima. Não criar um sistema complexo de presets por obrigação.
- Medir uma volta representativa após aquecimento, com FPS médio e frame time p95 (quando disponível), resolução efetiva e preset. Otimizar gargalos comprovados (instancing, LOD, culling, texturas, sombras, pixel ratio). Não sacrificar identidade visual antes de medir.
- Se não houver acesso ao navegador/hardware real do usuário, documentar essa limitação e deixar aceitação de desempenho pendente. Não declarar FPS inventado ou aprovação final.

## Responsabilidade do Neon
Neon é o responsável principal pela fidelidade artística: análise de referência, construção do ambiente, iluminação/renderização, composição e direção visual do personagem/interface em colaboração com Codex. Deve implementar parte substancial do trabalho visual e liderar suas revisões; não apenas delegar ou emitir opiniões. Hydrogen mantém autoridade técnica e integração. Codex e Claude Code executam subtarefas; Hermes monitora a comunicação e melhora skills operacionais. Registrar contribuições reais para não atribuir ao Neon resultados de outros agentes.

## Aceitação
Avaliar screenshots reais da aplicação nos enquadramentos de referência, além de uma volta em movimento. Fazer pelo menos duas rodadas de comparação visual e correção das diferenças mais evidentes. Usar `docs/BENCHMARK.md` (100% visual), registrar diferenças, e priorizar melhoria visual mensurável por inspeção. A nota final pertence ao usuário. Não considerar o experimento concluído só porque compila, porque os agentes responderam ou porque o cenário está navegável. Se a fidelidade ou o desempenho não puderem ser confirmados, declarar entrega parcial e a limitação.
