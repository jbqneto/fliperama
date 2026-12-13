# Guia de Deploy no Coolify (Rune Tactics V6.1)

Este guia descreve passo a passo como publicar o **Rune Tactics** (frontend estático + servidor Colyseus PvP + endpoint MCP remoto) em uma instância do **Coolify** usando `docker-compose.yml` e o `Dockerfile` multi-stage da raiz do repositório.

---

## 1. Como criar a aplicação no Coolify

1. Acesse o painel web do **Coolify**.
2. No menu lateral, clique em **Projects** e selecione o projeto desejado (ou crie um novo projeto com **+ Add**).
3. Dentro do ambiente (por exemplo, `production`), clique em **+ New Resource**.
4. Escolha a opção **Git Repository** (Public ou Private GitHub/GitLab/Gitea App, conforme configurado no seu Coolify).

---

## 2. Como selecionar Docker Compose

1. Após selecionar o repositório, na etapa **Build Pack**, altere de `Nixpacks` / `Dockerfile` para **Docker Compose**.
2. Em **Docker Compose Location**, mantenha o caminho padrão `/docker-compose.yml`.
3. O Coolify identificará automaticamente o serviço `rune-tactics` definido no `docker-compose.yml` da raiz:
   - Constrói o frontend (`dist/`) e o servidor (`server/dist/`) a partir do `Dockerfile`.
   - Expõe apenas a porta interna `2567` (`expose: ["2567"]`), sem publicar portas diretamente na interface pública do host.
   - Configura `restart: unless-stopped` e `healthcheck` nativo em Node.js apontando para `http://127.0.0.1:2567/healthz`.

---

## 3. Como configurar o repositório

1. Informe a **URL do repositório** (ou selecione a organização/repositório via GitHub App).
2. Defina a **Branch** de produção (por exemplo, `main`).
3. Em **Base Directory**, mantenha `/` (raiz do repositório).
4. Opcionalmente, habilite **Auto Deploy** (Webhook) caso deseje que novos pushes na branch disparem builds automaticamente.

---

## 4. Como configurar o domínio

1. Na aba **Configuration** -> **General** do recurso, localize o serviço `rune-tactics` em **Domains**.
2. Clique em **Edit** (ou no campo de domínio) e informe a URL com o domínio e a porta interna do container, no formato:
   ```text
   https://rune-tactics.seudominio.com:2567
   ```
   > **Nota:** No Coolify com Docker Compose, informar `:2567` no campo de domínio instrui o proxy reverso (Traefik/Caddy) a encaminhar o tráfego HTTPS externo da porta `443` para a porta interna `2567` do container `rune-tactics`.
3. Certifique-se de que o registro DNS (`A` ou `CNAME`) do subdomínio aponta para o IP público do servidor onde o Coolify está rodando.

---

## 5. Como configurar HTTPS

1. Ao definir o domínio começando com `https://`, o Coolify habilita automaticamente a emissão e renovação de certificado TLS via **Let's Encrypt** através do proxy reverso (Traefik).
2. Verifique em **Settings** / **Proxy** do servidor no Coolify se o redirecionamento HTTP -> HTTPS está ativo.
3. O mesmo domínio HTTPS atende:
   - Frontend web (`https://rune-tactics.seudominio.com`)
   - API HTTP PvP (`/api/pvp/...`)
   - WebSockets do Colyseus (`wss://rune-tactics.seudominio.com`)
   - Endpoint MCP remoto (`https://rune-tactics.seudominio.com/mcp`)
4. O servidor Express já está configurado com `app.set('trust proxy', true)` para respeitar `X-Forwarded-Host` e `X-Forwarded-Proto` atrás do proxy do Coolify.

---

## 6. Como configurar variáveis de ambiente

No painel do recurso no Coolify, acesse **Environment Variables** e adicione as variáveis necessárias para produção (consulte `.env.example` para referência completa):

### Obrigatórias em produção

- **`NODE_ENV`**: `production`
- **`PORT`**: `2567`
- **`PVP_SESSION_SECRET`**: segredo HMAC-SHA256 usado para assinar tokens de sessão de jogadores e agentes MCP. Em produção, o servidor **falha ao iniciar** se estiver vazio. Gere um valor forte localmente com:
  ```bash
  openssl rand -hex 32
  ```
- **`ALLOWED_ORIGINS`**: lista separada por vírgulas com as origens HTTPS permitidas para CORS e upgrade WebSocket (incluindo o seu domínio de produção):
  ```text
  https://rune-tactics.seudominio.com
  ```

### Opcionais (V6.1 — limites e ajustes)

- **`PUBLIC_ORIGIN`**: origem pública canônica (ex.: `https://rune-tactics.seudominio.com`).
- **`PVP_MAX_ROOMS`**: número máximo de salas PvP simultâneas no servidor.
- **`PVP_EMPTY_ROOM_TTL_MS`**: tempo (em ms) antes de uma sala vazia em espera expirar.
- **`MCP_MAX_SESSIONS`**: número máximo de sessões MCP HTTP simultâneas.
- **`MCP_IDLE_TTL_MS`**: tempo de inatividade (em ms) antes de encerrar uma sessão MCP HTTP ociosa.
- **`PVP_AGENT_TURN_DURATION_MS`**: duração do turno (em ms) para assentos controlados por agente MCP (padrão: `180000`).

> **Importante:** Nunca prefixe segredos com `VITE_` e nunca commite arquivos `.env` reais no Git. Marque `PVP_SESSION_SECRET` como variável secreta/sensível no Coolify.

---

## 7. Como efetuar o primeiro deploy

1. Salve todas as variáveis de ambiente e configurações de domínio.
2. Clique no botão **Deploy** no topo direito da página da aplicação.
3. Acompanhe a aba **Deployments** para visualizar o build das duas etapas do `Dockerfile`:
   - Etapa `build`: `npm ci`, `npm --prefix server ci --legacy-peer-deps`, `npm run build` (Vite) e `npm --prefix server run build` (`server/dist/index.js` e `server/dist/mcp/cli.js`).
   - Etapa `production`: instalação apenas das dependências de produção em `server/`, cópia de `dist/` e `server/dist/`, execução com usuário não-root `node`.
4. Ao final, o status do serviço deve mudar para **Running (healthy)**.

---

## 8. Como verificar saúde (`/healthz`)

Após o deploy concluir, valide o endpoint de healthcheck HTTP pelo domínio público:

```bash
curl -fsS https://rune-tactics.seudominio.com/healthz
```

Resposta esperada:

```json
{"ok":true}
```

Você também pode confirmar no painel do Coolify se o `HEALTHCHECK` interno do container está reportando status **healthy** (o container executa `fetch('http://127.0.0.1:2567/healthz')` diretamente via Node.js a cada 30 segundos).

---

## 9. Como testar Colyseus (WebSocket + HTTP session/room)

### 9.1. Fluxo HTTP (criação de sessão e sala PvP)

1. Crie uma sessão de jogador para obter um `sessionToken`:
   ```bash
   curl -sS -X POST https://rune-tactics.seudominio.com/api/pvp/session \
     -H "Content-Type: application/json" \
     -d '{"displayName":"Tester","actorType":"human"}'
   ```
   Guarde o valor retornado em `sessionToken`.

2. Crie uma sala privada usando o `sessionToken`:
   ```bash
   curl -sS -X POST https://rune-tactics.seudominio.com/api/pvp/rooms \
     -H "Content-Type: application/json" \
     -d '{"sessionToken":"<SEU_SESSION_TOKEN>"}'
   ```
   Resposta esperada contendo `roomId` e `inviteCode` (formato `RT-XXXXXXXX`):
   ```json
   {"roomId":"...","inviteCode":"RT-XXXXXXXX"}
   ```

3. Consulte a sala criada pelo código de convite:
   ```bash
   curl -sS https://rune-tactics.seudominio.com/api/pvp/rooms/RT-XXXXXXXX \
     -H "Authorization: Bearer <SEU_SESSION_TOKEN>"
   ```

### 9.2. Teste de WebSocket (WSS) pelo navegador

1. Abra `https://rune-tactics.seudominio.com` no navegador.
2. Abra **DevTools** -> **Network** -> filtro **WS**.
3. Entre no modo **PvP Online** e crie ou entre em uma sala.
4. Confirme que a conexão `wss://rune-tactics.seudominio.com/...` estabelece com status `101 Switching Protocols` e permanece ativa sem erros de CORS (`403`) ou desconexões imediatas.

---

## 10. Como testar MCP remoto

### 10.1. Teste manual via `curl` (`initialize`)

Envie uma requisição JSON-RPC 2.0 `initialize` para `POST https://<dominio>/mcp`:

```bash
curl -i -X POST https://rune-tactics.seudominio.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-03-26",
      "capabilities": {},
      "clientInfo": { "name": "curl-check", "version": "1.0.0" }
    }
  }'
```

O servidor deve responder com HTTP `200` (e cabeçalho `mcp-session-id` quando aplicável) contendo as capacidades e informações do servidor MCP `rune-tactics`.

### 10.2. Registrar em clientes MCP (`Claude Code` / `Codex CLI`)

- **Claude Code:**
  ```bash
  claude mcp add --transport http rune-tactics https://rune-tactics.seudominio.com/mcp
  ```

- **Codex CLI:**
  ```bash
  codex mcp add rune-tactics --url https://rune-tactics.seudominio.com/mcp
  ```

Após registrar, o agente poderá invocar as ferramentas remotas (`create_practice_match`, `join_pvp_room`, `get_match_state`, `get_legal_actions`, `submit_action`, `wait_for_turn`).

---

## 11. Como consultar logs

1. No painel do Coolify, abra o recurso do **Rune Tactics**.
2. Clique na aba **Logs**.
3. Selecione o container/serviço `rune-tactics` para visualizar `stdout` e `stderr` em tempo real (incluindo a mensagem de inicialização `Rune Tactics PvP server listening on 2567`, erros de validação de ambiente ou eventos de sala).
4. Para histórico de build e falhas de compilação, consulte a aba **Deployments** e clique no deployment correspondente.

---

## 12. Como atualizar a aplicação

1. Faça push das alterações desejadas para a branch configurada (ex.: `main`).
2. Se **Auto Deploy** estiver habilitado, o Coolify iniciará o rebuild automaticamente; caso contrário, clique em **Redeploy** (ou **Deploy**) no painel do recurso.
3. O Coolify reconstruirá a imagem Docker com o código atualizado e substituirá o container assim que o novo `healthcheck` (`/healthz`) responder com sucesso.
4. Após o rollout, valide novamente `https://rune-tactics.seudominio.com/healthz` e confira os logs para confirmar que não houve erros de inicialização.
