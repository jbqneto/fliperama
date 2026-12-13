# Hearth & Ale — Medieval Tavern Tycoon

V0.1 · versão jogável 3D. Nome provisório. Jogo single-player, web-first. O objetivo é maximizar o resultado da taverna contratando pessoas e organizando o salão, não construir um grande mundo medieval.

## Rodar agora, sem instalação

Abra `preview/index.html` no navegador. É uma prévia 2D autocontida, gerada dos mesmos módulos TypeScript da versão 3D. Contrate mais um atendente, organize as mesas e abra a taverna. Use 8× para acelerar. A prévia não salva a partida e não representa a arte final.

Se seu navegador bloquear arquivos locais, execute `python3 -m http.server 8080` nesta pasta e abra http://localhost:8080/preview/.

## Rodar o projeto 3D

Requisitos: Node.js 22.13+ (preferencialmente LTS), npm, navegador desktop com WebGL2 e internet para a primeira instalação.

```bash
npm install
npm run dev
```

Abra a URL exibida pelo Vite (normalmente http://127.0.0.1:5173). Arraste para girar a câmera, use scroll para zoom. O painel Mesas aceita posicionamento pelo grid ou pelo piso 3D. A simulação começa ao clicar em Abrir taverna.

```bash
npm run test:core   # regras de domínio + testes determinísticos
node --experimental-strip-types tools/balance.ts  # 30 cenários de sete dias
npm run typecheck   # todo o projeto, após instalar dependências
npm run build       # saída dist/ para hospedagem estática
npm run preview     # verifica o build localmente
```

A versão 3D salva em localStorage. Não há servidor, login, APIs pagas ou contas obrigatórias no runtime. Não há node_modules no ZIP. O package-lock.json está incluído.

## Primeira partida

Contrate um segundo atendente aprendiz em Equipe. Em Mesas, experimente uma posição próxima à cozinha. O contorno verde indica espaço disponível. Uma tentativa inválida no piso mantém o caixa e mostra o motivo no rodapé. Use a grade lateral para posicionar com o teclado.

Abra a taverna e escolha a velocidade na barra superior. O relógio parte do meio-dia e avança cinco minutos por ciclo. O salão encerra as chegadas às 22h e aguarda as saídas. O sinal de exclamação indica espera acima de 75% da paciência. Confira salários, perdas e lucro em Finanças antes de reinvestir. A partida fica no navegador, vinculada ao endereço usado.

![Partida 3D](docs/evidence/partida.png)

A cena usa modelos próprios gerados com Three.js, animação esquelética e paredes que se ocultam pela direção da câmera. Nos corredores, clientes e atendentes aguardam espaço livre ou passam lado a lado. A porta e o posto de serviço comportam várias pessoas. Cardápio e expansão ficam para etapas futuras. Consulte [os testes e as capturas](docs/VALIDATION.md).

## Documentação

- `docs/GDD.md` — objetivo, mecânicas, não objetivos e progressão.
- `docs/ARCHITECTURE.md` — limites de módulos e regras técnicas.
- `docs/ROADMAP.md` — milestones com critérios de aceitação.
- `docs/TOOLS.md` — recursos do catálogo, prioridades e responsabilidades.
- `PROMPT_6_3.md` — prompt canônico para o arquiteto e desenvolvedor principal; subagentes apenas para tarefas simples.
- `docs/HERMES_PROMPT.md` — redirecionamento para o prompt canônico, caso use Hermes como launcher.
- `references.md` e `references/` — alvo visual mais recente, referências de câmera e fontes externas.
- `public/assets/ui/` — ícones SVG editáveis opcionais.
- `docs/VALIDATION.md` — evidências e lacunas de validação.
- `public/assets/manifest.json` e `ATTRIBUTIONS.md` — controle de origem/licença.
- `AGENTS.md` — instruções permanentes e enxutas.

## Regenerar a prévia offline

Depois de instalar dependências: `npm run preview:offline`. O HTML não depende de CDN. Não edite o bundle gerado manualmente; modifique `src/simulation/` ou `tools/offline-ui.js` e regenere.
