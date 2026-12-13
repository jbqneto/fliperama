# Referências visuais e assets — Hearth & Ale

## Ordem de prioridade

| Arquivo | Uso | Origem |
|---|---|---|
| [01-main-screen-overhead.png](references/01-main-screen-overhead.png) | **Alvo visual principal**, câmera alta, taverna inteira, grid, materiais, HUD | Conceito gerado para o projeto |
| [02-main-screen-earlier.png](references/02-main-screen-earlier.png) | Estilo, iluminação, interface; câmera antiga **não** é alvo | Conceito gerado para o projeto |
| [03-camera-cutaway.webp](references/03-camera-cutaway.webp) | Câmera oblíqua elevada, corte de paredes e leitura dos cômodos | Referência fornecida pelo usuário |
| [04-camera-tycoon.webp](references/04-camera-tycoon.webp) | Organização espacial e câmera de jogo de gestão | Referência fornecida pelo usuário |
| [05-camera-interior.webp](references/05-camera-interior.webp) | Visibilidade interior e paredes ocultadas | Referência fornecida pelo usuário |

As imagens são referências para inspeção durante desenvolvimento, não texturas de jogo nem assets de terceiros autorizados para distribuição. Não inclua `references/` no bundle web. Não reproduza modelos, logotipos ou UI proprietários dos jogos de referência. Os conceitos não representam uma implementação existente e não comprovam funcionalidades, escala ou números. Limpeza, cardápio novo, upgrades, balcão com bartenders extras e outros elementos além do GDD são ilustrativos. A câmera deve ser realmente navegável em 3D, mais elevada que a primeira proposta, com o salão inteiro legível.

Paleta inicial: madeira escura `#30271e`, bronze `#b38b51`, pergaminho `#e5d5b5`, dourado `#e5c28a`, verde `#77936a`, vermelho `#a64d42`. Tipografia legível, serifada nos títulos e sans-serif nos dados. Não use downloads de fontes sem conferir licença.

## Assets locais separados

`public/assets/ui/` contém 12 ícones SVG originais e editáveis (ouro, cozinheiro, atendente, mesa, reputação, satisfação, lucro, caneca, cadeira, calendário, melhorias e bloqueio). São arquivos de imagem de interface criados para este pacote; não estão ligados automaticamente ao HUD existente e podem ser usados ou refinados pelo arquiteto. Não são modelos 3D nem recortes das referências. O scaffold contém ainda geometria procedural temporária em `src/rendering/TavernScene.tsx`. Nenhum GLB externo foi importado nesta entrega.

## Fontes externas de assets para avaliar

O arquiteto ou um subagente com brief delimitado pode buscar os itens abaixo. Não assumir que um catálogo inteiro é gratuito ou redistribuível; verificar a página e licença do asset, direitos de uso comercial, atribuição, custo, escala, formatos e animações antes de importar. Os links individuais de Polyfork abaixo foram identificados em pesquisa anterior; disponibilidade não reverificada nesta revisão.

| Fonte / item | Aplicação | URL |
|---|---|---|
| Polyfork — catálogo | Fonte prioritária para mobiliário, ambiente e props GLB | https://polyfork.dev/assets |
| Polyfork — licença | Conferência dos termos do download específico | https://polyfork.dev/licensing |
| Polyfork — agentes | Descoberta REST/MCP | https://polyfork.dev/agents |
| Village Tavern | Referência/edificação; confirmar interiores modulares | https://polyfork.dev/asset/village-tavern-4e94e3 |
| Barrel | Barris | https://polyfork.dev/asset/barrel-aadc94 |
| Merchant | Candidato de personagem | https://polyfork.dev/asset/merchant-6f606b |
| Clay Bread Oven | Cozinha | https://polyfork.dev/asset/clay-bread-oven-860b06 |
| Wooden Crate | Estoque decorativo | https://polyfork.dev/asset/wooden-crate-b9c96a |
| Quaternius | Personagens e animações; confirmar licença por pack | https://quaternius.com/ |
| Kenney | Assets alternativos | https://kenney.nl/assets |
| Mixamo | Rigging/animações; conferir termos antes de redistribuir | https://www.mixamo.com/ |
| Tripo | Prototipagem; termos Free divergentes discutidos, não usar em release sem confirmação | https://www.tripo3d.ai/ |
| 3D Garden | Candidato alternativo, inventário/licença não verificados | https://3dgarden.app/ |
| Catálogo do projeto | Ferramentas e workflows, não arquivo de modelos | https://jbqneto.github.io/ai-tools-catalog/ |

Priorizar mesa com quatro cadeiras independentes, balcão, forno/cal­deirão, piso, paredes, porta, janela, barril, luminária, 2–4 personagens base riggados. Se não existir modelo adequado com licença clara, usar geometria procedural ou outro asset permitido. Não criar dependência de uma API paga. Atualizar `public/assets/manifest.json` e `ATTRIBUTIONS.md` por asset aprovado.
