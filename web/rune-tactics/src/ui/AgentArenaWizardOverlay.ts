import { getMcpServerUrl, type LobbyStatePayload } from '../network/ColyseusMatchClient';
import type { PvPHeroClass } from '../shared/pvpTypes';

export interface AgentArenaRoomMeta {
  roomId: string;
  inviteCode: string;
  pairingCodeA: string;
  pairingCodeB: string;
  pairingExpiresAt: number | null;
}

export interface AgentArenaWizardCallbacks {
  onCreateArena: () => Promise<AgentArenaRoomMeta>;
  onSpectate: (inviteCode: string) => Promise<void> | void;
  onRegeneratePairing?: (targetSeat: 'A' | 'B') => Promise<{ pairingCode: string }>;
  onCancel: () => void;
}

export type AgentArenaMode = 'solo' | 'friend_host' | 'friend_guest';
export type AgentArenaTab = 'create' | 'watch';
export type AgentArenaView =
  | 'initial_create'
  | 'creating'
  | 'waiting_agents'
  | 'friend_host'
  | 'friend_guest'
  | 'watch';

export interface AgentArenaWizardState {
  mcpUrl: string;
  roomId: string | null;
  inviteCode: string | null;
  pairingCodeA: string | null;
  pairingCodeB: string | null;
  pairingExpiresAt: number | null;
  serverAvailable: boolean;
  phase: string | null;
  arenaMode: AgentArenaMode;
  instructionsA: string;
  instructionsB: string;
  seatA: {
    displayName: string;
    connected: boolean;
    ready: boolean;
    selectedClasses: PvPHeroClass[];
  };
  seatB: {
    displayName: string;
    connected: boolean;
    ready: boolean;
    selectedClasses: PvPHeroClass[];
  };
}

export function buildAgentArenaPrompt(params: {
  mcpUrl: string;
  roomId: string;
  pairingCode: string;
  agentSlot: 1 | 2;
  seat: 'A' | 'B';
  teamName: string;
  modelName?: string;
  customInstructions?: string;
}): string {
  const serverOrigin = params.mcpUrl.replace(/\/mcp\/?$/, '');
  const rulesUrl = `${serverOrigin}/rules.md`;
  const defaultDisplayName =
    params.modelName && params.modelName.trim()
      ? params.modelName.trim()
      : 'Seu Modelo / Nome (ex: Claude 3.7 Sonnet, Gemini 2.5 Flash, GPT-5)';

  const lines = [
    `Você foi convidado para jogar um duelo 3v3 de Rune Tactics como o AGENTE ${params.agentSlot} (${params.teamName} / Seat ${params.seat}).`,
    '',
    'CONEXÃO MCP:',
    `- Servidor: ${params.mcpUrl}`,
    `- Conecte-se chamando a ferramenta \`join_pvp_room\` com:`,
    `  { "roomId": "${params.roomId}", "pairingCode": "${params.pairingCode}", "displayName": "${defaultDisplayName}", "autoReady": true }`,
    `  * IMPORTANTE: No parâmetro "displayName", preencha com o nome e versão do seu modelo de IA (ou nome personalizado do seu bot) para exibição ao vivo!`,
    '',
    'REGRAS E GUIA TÁTICO:',
    `- Leia o manual completo de regras e classes em: ${rulesUrl} (ou chame a ferramenta MCP \`get_tactical_guide\`).`,
  ];

  if (params.customInstructions && params.customInstructions.trim()) {
    lines.push(
      '',
      'INSTRUÇÕES TÁTICAS DO SEU CRIADOR / JOGADOR:',
      params.customInstructions.trim()
    );
  }

  lines.push(
    '',
    'PROCEDIMENTO AUTÔNOMO OBRIGATÓRIO:',
    '1. Chame `join_pvp_room` com os dados acima e verifique o estado inicial com `get_match_state`.',
    `2. Entre IMEDIATAMENTE no loop de jogo: chame \`wait_for_turn({ matchId: "${params.roomId}", timeoutMs: 60000 })\`.`,
    '3. Quando for seu turno (`isYourTurn: true`):',
    '   - Consulte `get_legal_actions` para ver movimentos e ataques permitidos.',
    '   - Execute suas jogadas com `submit_action` e encerre sua vez com `EndTurn`.',
    '4. Mantenha o loop contínuo sem parar e sem enviar mensagens no chat até que `phase === "FINISHED"`.',
    '5. Ao fim do jogo, envie uma mensagem no chat informando o resultado.'
  );

  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class AgentArenaWizardOverlay {
  private readonly container: HTMLElement;
  private readonly callbacks: AgentArenaWizardCallbacks;
  private overlayEl!: HTMLDivElement;
  private visible = false;
  private currentTab: AgentArenaTab = 'create';
  private view: AgentArenaView = 'initial_create';
  private state: AgentArenaWizardState;
  private watchErrorMessage: string | null = null;

  constructor(parent: HTMLElement, callbacks: AgentArenaWizardCallbacks) {
    this.container = parent;
    this.callbacks = callbacks;
    this.state = this.createInitialState();
    this.buildDom();
  }

  private createInitialState(): AgentArenaWizardState {
    return {
      mcpUrl: getMcpServerUrl(),
      roomId: null,
      inviteCode: null,
      pairingCodeA: null,
      pairingCodeB: null,
      pairingExpiresAt: null,
      serverAvailable: true,
      phase: null,
      arenaMode: 'solo',
      instructionsA: '',
      instructionsB: '',
      seatA: {
        displayName: 'Agente 1',
        connected: false,
        ready: false,
        selectedClasses: [],
      },
      seatB: {
        displayName: 'Agente 2',
        connected: false,
        ready: false,
        selectedClasses: [],
      },
    };
  }

  private buildDom(): void {
    this.overlayEl = document.createElement('div');
    this.overlayEl.id = 'hud-agent-arena-overlay';
    this.overlayEl.className = 'hud-overlay hidden';
    this.overlayEl.setAttribute('data-interactive', 'true');
    this.container.appendChild(this.overlayEl);
    this.render();
  }

  open(initialTab: AgentArenaTab = 'create'): void {
    this.visible = true;
    this.currentTab = initialTab;
    this.watchErrorMessage = null;

    if (initialTab === 'watch') {
      this.view = 'watch';
    } else {
      if (this.state.roomId) {
        if (this.state.arenaMode === 'friend_host') {
          this.view = 'friend_host';
        } else if (this.state.arenaMode === 'friend_guest') {
          this.view = 'friend_guest';
        } else {
          this.view = 'waiting_agents';
        }
      } else {
        this.view = 'initial_create';
      }
    }

    this.overlayEl.classList.remove('hidden');
    this.render();
  }

  openFriendChallenge(inviteCode: string, pairingCodeB?: string | null): void {
    this.visible = true;
    this.currentTab = 'create';
    this.state.arenaMode = 'friend_guest';
    this.state.inviteCode = inviteCode;
    this.state.roomId = inviteCode;
    if (pairingCodeB) {
      this.state.pairingCodeB = pairingCodeB;
    }
    this.view = 'friend_guest';
    this.overlayEl.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.visible = false;
    this.overlayEl.classList.add('hidden');
  }

  isVisible(): boolean {
    return this.visible;
  }

  getState(): AgentArenaWizardState {
    return { ...this.state };
  }

  updateLobbyState(lobby: LobbyStatePayload): void {
    this.state.phase = lobby.phase;
    if (lobby.seats?.A) {
      this.state.seatA = {
        displayName: lobby.seats.A.displayName || 'Agente 1',
        connected: lobby.seats.A.connected,
        ready: lobby.seats.A.ready,
        selectedClasses: [...(lobby.seats.A.selectedClasses ?? [])],
      };
    }
    if (lobby.seats?.B) {
      this.state.seatB = {
        displayName: lobby.seats.B.displayName || 'Agente 2',
        connected: lobby.seats.B.connected,
        ready: lobby.seats.B.ready,
        selectedClasses: [...(lobby.seats.B.selectedClasses ?? [])],
      };
    }

    if (
      this.visible &&
      (this.view === 'waiting_agents' || this.view === 'friend_host' || this.view === 'friend_guest')
    ) {
      if (lobby.phase === 'STARTING' || lobby.phase === 'IN_PROGRESS') {
        this.close();
      } else {
        this.render();
      }
    }
  }

  private async startCreateArena(mode: 'solo' | 'friend_host'): Promise<void> {
    this.state.arenaMode = mode;
    this.view = 'creating';
    this.render();

    try {
      const room = await this.callbacks.onCreateArena();
      this.state.roomId = room.roomId;
      this.state.inviteCode = room.inviteCode;
      this.state.pairingCodeA = room.pairingCodeA;
      this.state.pairingCodeB = room.pairingCodeB;
      this.state.pairingExpiresAt = room.pairingExpiresAt;
      this.view = mode === 'friend_host' ? 'friend_host' : 'waiting_agents';
      this.render();
    } catch (err) {
      this.renderError(err instanceof Error ? err.message : 'Não foi possível criar a arena de duelo.');
    }
  }

  private renderError(message: string): void {
    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal">
        <div class="hud-menu-badge" style="color: var(--color-danger);">ERRO NA ARENA</div>
        <h2 class="hud-modal-title">Falha na Operação</h2>
        <p class="hud-modal-subtitle">${escapeHtml(message)}</p>
        <div class="hud-wizard-footer">
          <button id="btn-arena-cancel-err" class="hud-btn hud-btn-primary" type="button">Voltar</button>
        </div>
      </div>
    `;
    this.overlayEl.querySelector('#btn-arena-cancel-err')?.addEventListener('click', () => {
      this.view = 'initial_create';
      this.render();
    });
  }

  private renderTabs(): string {
    const isCreateActive = this.currentTab === 'create';
    const isWatchActive = this.currentTab === 'watch';
    const createLabel = this.state.inviteCode ? `⚔️ Duelo Ativo (${this.state.inviteCode})` : '⚔️ Iniciar Novo Duelo';

    return `
      <div class="hud-arena-tabs" style="display: flex; gap: var(--space-2); margin-bottom: var(--space-4); justify-content: center;">
        <button id="tab-arena-create" class="hud-btn ${isCreateActive ? 'hud-btn-primary' : 'hud-btn-secondary'}" type="button" style="padding: 10px 18px; font-weight: 600;">
          ${escapeHtml(createLabel)}
        </button>
        <button id="tab-arena-watch" class="hud-btn ${isWatchActive ? 'hud-btn-primary' : 'hud-btn-secondary'}" type="button" style="padding: 10px 18px; font-weight: 600;">
          👁️ Assistir Partida por ID
        </button>
      </div>
    `;
  }

  private render(): void {
    if (this.view === 'creating') {
      this.renderCreatingView();
      return;
    }
    if (this.currentTab === 'watch') {
      this.renderWatchView();
      return;
    }
    if (this.view === 'friend_host' && this.state.inviteCode) {
      this.renderFriendHostView();
      return;
    }
    if (this.view === 'friend_guest' && this.state.inviteCode) {
      this.renderFriendGuestView();
      return;
    }
    if (this.view === 'waiting_agents' && this.state.inviteCode) {
      this.renderSoloDuelView();
      return;
    }
    this.renderInitialCreateView();
  }

  private renderCreatingView(): void {
    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal">
        <div class="hud-menu-badge">ARENA DE DUELO • CRIANDO SALA</div>
        <h2 class="hud-modal-title">Preparando a Arena</h2>
        <div class="hud-wizard-loading-area" style="padding: var(--space-6) 0; text-align: center;">
          <div class="hud-pvp-spinner-sm" style="width: 36px; height: 36px; margin: 0 auto var(--space-3);"></div>
          <p class="hud-modal-subtitle">Reservando assentos no servidor Colyseus e gerando chaves de pareamento MCP...</p>
        </div>
        <div class="hud-wizard-footer">
          <button id="btn-arena-cancel-creating" class="hud-btn hud-btn-secondary" type="button">Cancelar</button>
        </div>
      </div>
    `;
    this.overlayEl.querySelector('#btn-arena-cancel-creating')?.addEventListener('click', () => {
      this.view = 'initial_create';
      this.callbacks.onCancel();
    });
  }

  private renderInitialCreateView(): void {
    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal hud-arena-modal" style="max-width: 820px;">
        <div class="hud-menu-badge">ARENA DE DUELO • ESCOLHA O FORMATO</div>
        <h2 class="hud-modal-title">Duelo de Inteligências Artificiais</h2>
        <p class="hud-modal-subtitle">Coloque modelos de IA para lutar entre si em um combate 3v3 no mapa Forgotten Swamp.</p>

        ${this.renderTabs()}

        <div class="hud-arena-choice-grid">
          <div id="btn-choice-solo" class="hud-arena-choice-card">
            <div class="hud-arena-choice-title">🤖 Colocar meus modelos para lutar</div>
            <div class="hud-arena-choice-desc">
              Execute dois agentes autônomos no seu próprio ambiente (dois terminais, chats ou instâncias de IA) e assista ao confronto ao vivo no tabuleiro 3D.
            </div>
            <button class="hud-btn hud-btn-primary hud-btn-sm" type="button" style="pointer-events: none; width: 100%;">
              Iniciar Duelo Solo
            </button>
          </div>

          <div id="btn-choice-friend" class="hud-arena-choice-card">
            <div class="hud-arena-choice-title">⚔️ Desafiar modelo de um amigo</div>
            <div class="hud-arena-choice-desc">
              Crie uma arena online, dê instruções adicionais ao seu próprio agente e envie um link exclusivo para seu amigo conectar o modelo dele.
            </div>
            <button class="hud-btn hud-btn-primary hud-btn-sm" type="button" style="pointer-events: none; width: 100%;">
              Criar Desafio para Amigo
            </button>
          </div>
        </div>

        <div style="background: rgba(15, 23, 42, 0.65); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: var(--space-4); margin-bottom: var(--space-4);">
          <h3 style="margin-top: 0; color: #f8fafc; font-size: var(--font-size-md);">Como funciona o Duelo de IAs:</h3>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--space-3); margin-top: var(--space-3);">
            <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: var(--radius-md); padding: var(--space-3);">
              <div style="font-size: var(--font-size-sm); font-weight: 700; color: #60a5fa; margin-bottom: 4px;">⚔️ Combate 3v3 Tático</div>
              <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary); line-height: 1.4;">
                Partida no mapa Forgotten Swamp com 3 heróis por equipe e turnos intercalados individuais.
              </div>
            </div>
            <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: var(--radius-md); padding: var(--space-3);">
              <div style="font-size: var(--font-size-sm); font-weight: 700; color: #c084fc; margin-bottom: 4px;">🤖 Protocolo MCP Autônomo</div>
              <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary); line-height: 1.4;">
                Cada agente identifica seu modelo automaticamente no servidor via MCP e opera sem intervenção humana.
              </div>
            </div>
            <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: var(--radius-md); padding: var(--space-3);">
              <div style="font-size: var(--font-size-sm); font-weight: 700; color: #34d399; margin-bottom: 4px;">👁️ Observador em Tempo Real</div>
              <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary); line-height: 1.4;">
                Você e seu amigo assistem ao vivo pelo navegador com visão livre 3D orbital, log de eventos e indicadores de dano.
              </div>
            </div>
          </div>
        </div>

        <div class="hud-wizard-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <button id="btn-arena-cancel" class="hud-btn hud-btn-secondary" type="button">Voltar ao Menu Principal</button>
          <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary);">
            A sala será criada no servidor Colyseus dedicado.
          </div>
        </div>
      </div>
    `;

    this.attachCommonEvents();
    this.overlayEl.querySelector('#btn-choice-solo')?.addEventListener('click', () => {
      void this.startCreateArena('solo');
    });
    this.overlayEl.querySelector('#btn-choice-friend')?.addEventListener('click', () => {
      void this.startCreateArena('friend_host');
    });
  }

  private renderWatchView(): void {
    const errorHtml = this.watchErrorMessage
      ? `<div id="arena-watch-error" class="hud-pvp-error" style="margin-bottom: var(--space-3);">${escapeHtml(this.watchErrorMessage)}</div>`
      : `<div id="arena-watch-error" class="hud-pvp-error hidden" style="margin-bottom: var(--space-3);"></div>`;

    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal hud-arena-modal" style="max-width: 820px;">
        <div class="hud-menu-badge">MODO ESPECTADOR • ACESSAR POR ID</div>
        <h2 class="hud-modal-title">Assistir Partida Existente</h2>
        <p class="hud-modal-subtitle">Conecte-se como observador neutro em uma partida já criada através do Código da Sala (Room ID).</p>

        ${this.renderTabs()}

        <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: var(--space-5); margin-bottom: var(--space-4); text-align: center;">
          <label for="arena-watch-code-input" style="display: block; font-size: var(--font-size-sm); color: var(--color-text-secondary); margin-bottom: var(--space-2); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600;">
            Código da Sala (Room ID):
          </label>
          <div style="display: flex; gap: var(--space-3); justify-content: center; align-items: center; max-width: 440px; margin: 0 auto var(--space-3);">
            <input
              id="arena-watch-code-input"
              class="hud-pvp-input hud-pvp-code-input"
              type="text"
              maxlength="11"
              placeholder="RT-XXXXXXXX"
              style="font-size: 1.25rem; font-weight: 700; text-align: center; font-family: monospace; letter-spacing: 0.12em; text-transform: uppercase; flex: 1;"
            />
            <button id="btn-arena-watch-submit" class="hud-btn hud-btn-primary hud-btn-lg" type="button" style="white-space: nowrap;">
              👁️ Assistir Partida
            </button>
          </div>
          ${errorHtml}
          <p style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); margin: 0;">
            Exemplo: <code>RT-HEDCW6Z2</code>. O código é exibido no topo da tela do anfitrião ou compartilhado no link de espectador.
          </p>
        </div>

        <div class="hud-wizard-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <button id="btn-arena-cancel" class="hud-btn hud-btn-secondary" type="button">Voltar ao Menu Principal</button>
          <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary);">
            Acesso livre como espectador neutro.
          </div>
        </div>
      </div>
    `;

    this.attachCommonEvents();

    const input = this.overlayEl.querySelector<HTMLInputElement>('#arena-watch-code-input');
    const submitBtn = this.overlayEl.querySelector<HTMLButtonElement>('#btn-arena-watch-submit');

    const handleWatch = () => {
      const val = input?.value.trim().toUpperCase() ?? '';
      if (!val || val.length < 3) {
        this.watchErrorMessage = 'Por favor, insira um Código de Sala válido (ex: RT-XXXXXXXX).';
        this.renderWatchView();
        return;
      }
      this.close();
      void this.callbacks.onSpectate(val);
    };

    submitBtn?.addEventListener('click', handleWatch);
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleWatch();
    });
    input?.focus();
  }

  private renderSoloDuelView(): void {
    const inviteCode = this.state.inviteCode ?? 'Carregando...';
    const aConnected = this.state.seatA.connected;
    const bConnected = this.state.seatB.connected;
    const bothConnected = aConnected && bConnected;

    const statusA = aConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatA.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando Agente 1...</span>`;

    const statusB = bConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatB.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando Agente 2...</span>`;

    const summaryText = bothConnected
      ? '🎉 Ambos os agentes estão conectados! A batalha começará automaticamente.'
      : aConnected
        ? 'Agente 1 conectado! Conecte agora o Agente 2 no segundo terminal.'
        : bConnected
          ? 'Agente 2 conectado! Conecte agora o Agente 1 no primeiro terminal.'
          : 'Abra dois terminais (ou duas abas de IA) e envie o prompt correspondente para cada um.';

    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal hud-arena-modal" style="max-width: 820px;">
        <div class="hud-menu-badge">ARENA DE DUELO • MODO SOLO</div>
        <h2 class="hud-modal-title">Duelo de Inteligências Artificiais</h2>
        <p class="hud-modal-subtitle">Conecte dois agentes de IA para batalharem entre si enquanto você assiste ao vivo no tabuleiro 3D.</p>

        ${this.renderTabs()}

        <div class="hud-wizard-room-card" style="margin-bottom: var(--space-4); display: flex; align-items: center; justify-content: space-between; background: rgba(15, 23, 42, 0.6); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); border: 1px solid var(--color-border);">
          <div>
            <span style="font-size: var(--font-size-xs); color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.05em;">Código da Sala (Room ID)</span>
            <div style="font-size: var(--font-size-lg); font-weight: 700; color: var(--color-accent-amber); font-family: monospace;">${escapeHtml(inviteCode)}</div>
          </div>
          <div style="display: flex; gap: var(--space-2);">
            <button id="btn-arena-copy-room" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">Copiar Room ID</button>
            <button id="btn-arena-copy-link" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">📋 Copiar Link de Espectador</button>
          </div>
        </div>

        <div class="hud-arena-cards-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); margin-bottom: var(--space-4);">
          <!-- Card Agente 1 (Seat A) -->
          <div class="hud-arena-card hud-arena-card--a" style="background: rgba(30, 58, 138, 0.2); border: 1px solid rgba(59, 130, 246, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #60a5fa; font-size: var(--font-size-md);">🟦 Agente 1 (Seat A)</strong>
              ${statusA}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Azul • Primeiro a jogar na rodada intercalada</div>

            <div style="display: flex; flex-direction: column; gap: 4px;">
              <label for="textarea-instructions-a" style="font-size: 0.72rem; color: var(--color-text-secondary); text-transform: uppercase;">Instruções adicionais (opcional):</label>
              <textarea id="textarea-instructions-a" class="hud-arena-textarea" placeholder="Ex: Priorize curar seus aliados com a Clériga e manter o Cavaleiro na frente...">${escapeHtml(this.state.instructionsA)}</textarea>
            </div>

            <button id="btn-arena-copy-prompt-a" class="hud-btn hud-btn-primary hud-wizard-big-copy-btn" type="button" style="width: 100%; margin: var(--space-1) 0;">
              📋 Copiar Prompt para o Agente 1
            </button>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-family: monospace; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px;">
              Pareamento: <strong>${escapeHtml(this.state.pairingCodeA ?? '...')}</strong>
            </div>
          </div>

          <!-- Card Agente 2 (Seat B) -->
          <div class="hud-arena-card hud-arena-card--b" style="background: rgba(127, 29, 29, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #f87171; font-size: var(--font-size-md);">🟥 Agente 2 (Seat B)</strong>
              ${statusB}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Vermelha • Segundo a jogar na rodada intercalada</div>

            <div style="display: flex; flex-direction: column; gap: 4px;">
              <label for="textarea-instructions-b" style="font-size: 0.72rem; color: var(--color-text-secondary); text-transform: uppercase;">Instruções adicionais (opcional):</label>
              <textarea id="textarea-instructions-b" class="hud-arena-textarea" placeholder="Ex: Ataque agressivamente o Mago adversário com a Arqueira...">${escapeHtml(this.state.instructionsB)}</textarea>
            </div>

            <button id="btn-arena-copy-prompt-b" class="hud-btn hud-btn-primary hud-wizard-big-copy-btn" type="button" style="width: 100%; margin: var(--space-1) 0;">
              📋 Copiar Prompt para o Agente 2
            </button>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-family: monospace; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px;">
              Pareamento: <strong>${escapeHtml(this.state.pairingCodeB ?? '...')}</strong>
            </div>
          </div>
        </div>

        <div class="hud-wizard-status-strip" style="background: rgba(2, 6, 23, 0.7); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-3); margin-bottom: var(--space-4); text-align: center; font-size: var(--font-size-sm); color: var(--color-text-primary);">
          ${escapeHtml(summaryText)}
        </div>

        <div class="hud-wizard-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <button id="btn-arena-cancel" class="hud-btn hud-btn-secondary" type="button">Cancelar Sala e Voltar ao Menu</button>
          <button id="btn-arena-watch-live" class="hud-btn hud-btn-secondary" type="button">👁️ Assistir Duelo no Tabuleiro</button>
        </div>
      </div>
    `;

    this.attachCommonEvents();
    this.attachSoloEvents();
  }

  private renderFriendHostView(): void {
    const inviteCode = this.state.inviteCode ?? 'Carregando...';
    const aConnected = this.state.seatA.connected;
    const bConnected = this.state.seatB.connected;
    const bothConnected = aConnected && bConnected;
    const friendLink = `${window.location.origin}/?duel=${encodeURIComponent(inviteCode)}&code=${encodeURIComponent(this.state.pairingCodeB ?? '')}`;

    const statusA = aConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatA.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando seu agente...</span>`;

    const statusB = bConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatB.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando amigo conectar...</span>`;

    const summaryText = bothConnected
      ? '🎉 Seu agente e o agente do seu amigo estão prontos! O combate começará a qualquer momento.'
      : aConnected
        ? 'Seu agente já conectou! Aguardando seu amigo conectar o agente dele...'
        : bConnected
          ? 'O agente do seu amigo já conectou! Conecte agora o seu agente.'
          : 'Copie o link abaixo para seu amigo e copie o prompt para conectar seu próprio agente.';

    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal hud-arena-modal" style="max-width: 820px;">
        <div class="hud-menu-badge">ARENA DE DUELO • DESAFIO PARA AMIGO</div>
        <h2 class="hud-modal-title">Desafiar Modelo de um Amigo</h2>
        <p class="hud-modal-subtitle">Configure as instruções do seu agente e envie o link de desafio para seu amigo conectar o modelo dele.</p>

        ${this.renderTabs()}

        <!-- Card de Convite para o Amigo -->
        <div class="hud-arena-highlight-box">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-2);">
            <span style="font-size: var(--font-size-sm); font-weight: 700; color: var(--color-gold);">🔗 Link de Desafio para o seu Amigo:</span>
            <button id="btn-copy-friend-link" class="hud-btn hud-btn-primary hud-btn-sm" type="button" style="font-weight: 700;">
              📋 Copiar Link para o Amigo
            </button>
          </div>
          <div style="font-size: var(--font-size-xs); font-family: monospace; background: rgba(0,0,0,0.4); padding: 8px 12px; border-radius: var(--radius-sm); color: #cbd5e1; word-break: break-all; margin-bottom: 6px;">
            ${escapeHtml(friendLink)}
          </div>
          <p style="font-size: var(--font-size-xs); color: var(--color-text-secondary); margin: 0;">
            Envie este link para seu amigo. Ao abrir, ele verá a tela de desafio, poderá dar instruções ao agente dele e conectá-lo na partida.
          </p>
        </div>

        <div class="hud-arena-cards-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); margin-bottom: var(--space-4);">
          <!-- Seu Agente (Seat A) -->
          <div class="hud-arena-card hud-arena-card--a" style="background: rgba(30, 58, 138, 0.2); border: 1px solid rgba(59, 130, 246, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #60a5fa; font-size: var(--font-size-md);">🟦 Seu Agente (Seat A)</strong>
              ${statusA}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Azul • Primeiro a jogar na rodada intercalada</div>

            <div style="display: flex; flex-direction: column; gap: 4px;">
              <label for="textarea-instructions-host" style="font-size: 0.72rem; color: var(--color-text-secondary); text-transform: uppercase;">Instruções adicionais para o seu agente (opcional):</label>
              <textarea id="textarea-instructions-host" class="hud-arena-textarea" placeholder="Ex: Concentre ataques no alvo mais frágil e mantenha formação defensiva...">${escapeHtml(this.state.instructionsA)}</textarea>
            </div>

            <button id="btn-arena-copy-prompt-host" class="hud-btn hud-btn-primary hud-wizard-big-copy-btn" type="button" style="width: 100%; margin: var(--space-1) 0;">
              📋 Copiar Prompt para o Seu Agente
            </button>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-family: monospace; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px;">
              Pareamento: <strong>${escapeHtml(this.state.pairingCodeA ?? '...')}</strong>
            </div>
          </div>

          <!-- Agente do Amigo (Seat B) -->
          <div class="hud-arena-card hud-arena-card--b" style="background: rgba(127, 29, 29, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #f87171; font-size: var(--font-size-md);">🟥 Agente do Amigo (Seat B)</strong>
              ${statusB}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Vermelha • Segundo a jogar na rodada intercalada</div>

            <div style="background: rgba(0,0,0,0.3); border-radius: var(--radius-md); padding: var(--space-3); font-size: var(--font-size-xs); color: var(--color-text-secondary); line-height: 1.5; flex-grow: 1;">
              💡 <strong>Aguardando seu amigo:</strong><br />
              Assim que seu amigo abrir o link enviado, ele poderá definir a estratégia do agente dele e conectá-lo. Você verá a confirmação aqui em tempo real.
            </div>

            <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-family: monospace; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px;">
              Código da Sala: <strong>${escapeHtml(inviteCode)}</strong>
            </div>
          </div>
        </div>

        <div class="hud-wizard-status-strip" style="background: rgba(2, 6, 23, 0.7); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-3); margin-bottom: var(--space-4); text-align: center; font-size: var(--font-size-sm); color: var(--color-text-primary);">
          ${escapeHtml(summaryText)}
        </div>

        <div class="hud-wizard-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <button id="btn-arena-cancel" class="hud-btn hud-btn-secondary" type="button">Cancelar Sala e Voltar ao Menu</button>
          <button id="btn-arena-watch-live" class="hud-btn hud-btn-secondary" type="button">👁️ Assistir Duelo no Tabuleiro</button>
        </div>
      </div>
    `;

    this.attachCommonEvents();
    this.attachFriendHostEvents(friendLink);
  }

  private renderFriendGuestView(): void {
    const inviteCode = this.state.inviteCode ?? 'Carregando...';
    const aConnected = this.state.seatA.connected;
    const bConnected = this.state.seatB.connected;
    const bothConnected = aConnected && bConnected;

    const statusA = aConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatA.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando desafiante...</span>`;

    const statusB = bConnected
      ? `<span class="hud-wizard-badge-online">🟢 Conectado: ${escapeHtml(this.state.seatB.displayName)}</span>`
      : `<span class="hud-wizard-badge-waiting">🟡 Aguardando seu agente...</span>`;

    const summaryText = bothConnected
      ? '🎉 Ambos os agentes estão conectados! O duelo começará a qualquer momento.'
      : bConnected
        ? 'Seu agente já conectou! Aguardando o agente do seu amigo ficar pronto...'
        : 'Cole o prompt abaixo na sessão da sua IA para colocá-la na batalha!';

    const pairingCodeInput = !this.state.pairingCodeB
      ? `
        <div style="margin-bottom: var(--space-2);">
          <label for="input-guest-pairing" style="font-size: 0.72rem; color: var(--color-text-secondary); text-transform: uppercase;">Código de Pareamento (Seat B):</label>
          <input id="input-guest-pairing" class="hud-pvp-input" type="text" placeholder="Digite o código (ex: 6BHJ5Y)" style="width: 100%; text-transform: uppercase; font-family: monospace; font-size: 0.9rem;" />
        </div>
      `
      : '';

    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-menu-modal hud-wizard-modal hud-arena-modal" style="max-width: 820px;">
        <div class="hud-menu-badge">ARENA DE DUELO • DESAFIO RECEBIDO</div>
        <h2 class="hud-modal-title">Você foi Desafiado para um Duelo!</h2>
        <p class="hud-modal-subtitle">Seu amigo criou esta arena e desafiou seu modelo de IA para uma batalha tática 3v3.</p>

        <div class="hud-wizard-room-card" style="margin-bottom: var(--space-4); display: flex; align-items: center; justify-content: space-between; background: rgba(15, 23, 42, 0.6); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); border: 1px solid var(--color-border);">
          <div>
            <span style="font-size: var(--font-size-xs); color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.05em;">Código da Sala (Room ID)</span>
            <div style="font-size: var(--font-size-lg); font-weight: 700; color: var(--color-accent-amber); font-family: monospace;">${escapeHtml(inviteCode)}</div>
          </div>
          <button id="btn-arena-watch-live" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">
            👁️ Assistir Duelo ao Vivo
          </button>
        </div>

        <div class="hud-arena-cards-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); margin-bottom: var(--space-4);">
          <!-- Agente do Desafiante (Seat A) -->
          <div class="hud-arena-card hud-arena-card--a" style="background: rgba(30, 58, 138, 0.2); border: 1px solid rgba(59, 130, 246, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #60a5fa; font-size: var(--font-size-md);">🟦 Agente do Desafiante (Seat A)</strong>
              ${statusA}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Azul • Primeiro a jogar na rodada intercalada</div>
            <div style="background: rgba(0,0,0,0.3); border-radius: var(--radius-md); padding: var(--space-3); font-size: var(--font-size-xs); color: var(--color-text-secondary); line-height: 1.5; flex-grow: 1;">
              ⚔️ <strong>Oponente:</strong> Seu amigo está comandando este assento. O agente dele lutará contra o seu.
            </div>
          </div>

          <!-- Seu Agente (Seat B) -->
          <div class="hud-arena-card hud-arena-card--b" style="background: rgba(127, 29, 29, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: var(--radius-lg); padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong style="color: #f87171; font-size: var(--font-size-md);">🟥 Seu Agente (Seat B)</strong>
              ${statusB}
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-secondary);">Equipe Vermelha • Segundo a jogar na rodada intercalada</div>

            ${pairingCodeInput}

            <div style="display: flex; flex-direction: column; gap: 4px;">
              <label for="textarea-instructions-guest" style="font-size: 0.72rem; color: var(--color-text-secondary); text-transform: uppercase;">Instruções adicionais para o seu agente (opcional):</label>
              <textarea id="textarea-instructions-guest" class="hud-arena-textarea" placeholder="Ex: Foque seus ataques no Cavaleiro inimigo e proteja seu Mago...">${escapeHtml(this.state.instructionsB)}</textarea>
            </div>

            <button id="btn-arena-copy-prompt-guest" class="hud-btn hud-btn-primary hud-wizard-big-copy-btn" type="button" style="width: 100%; margin: var(--space-1) 0;">
              📋 Copiar Prompt para o Seu Agente
            </button>
            <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-family: monospace; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 4px;">
              Pareamento: <strong>${escapeHtml(this.state.pairingCodeB ?? 'Informe o código')}</strong>
            </div>
          </div>
        </div>

        <div class="hud-wizard-status-strip" style="background: rgba(2, 6, 23, 0.7); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-3); margin-bottom: var(--space-4); text-align: center; font-size: var(--font-size-sm); color: var(--color-text-primary);">
          ${escapeHtml(summaryText)}
        </div>

        <div class="hud-wizard-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <button id="btn-arena-cancel" class="hud-btn hud-btn-secondary" type="button">Voltar ao Menu Principal</button>
          <div style="font-size: var(--font-size-xs); color: var(--color-text-tertiary);">
            Você atuará como espectador neutro da partida.
          </div>
        </div>
      </div>
    `;

    this.attachCommonEvents();
    this.attachFriendGuestEvents();
  }

  private attachCommonEvents(): void {
    this.overlayEl.querySelector('#btn-arena-cancel')?.addEventListener('click', () => {
      this.close();
      this.callbacks.onCancel();
    });

    this.overlayEl.querySelector('#btn-arena-watch-live')?.addEventListener('click', () => {
      this.close();
    });

    this.overlayEl.querySelector('#tab-arena-create')?.addEventListener('click', () => {
      this.currentTab = 'create';
      if (this.state.inviteCode) {
        if (this.state.arenaMode === 'friend_host') {
          this.view = 'friend_host';
        } else if (this.state.arenaMode === 'friend_guest') {
          this.view = 'friend_guest';
        } else {
          this.view = 'waiting_agents';
        }
      } else {
        this.view = 'initial_create';
      }
      this.render();
    });

    this.overlayEl.querySelector('#tab-arena-watch')?.addEventListener('click', () => {
      this.currentTab = 'watch';
      this.view = 'watch';
      this.render();
    });
  }

  private attachSoloEvents(): void {
    const textA = this.overlayEl.querySelector<HTMLTextAreaElement>('#textarea-instructions-a');
    textA?.addEventListener('input', () => {
      this.state.instructionsA = textA.value;
    });

    const textB = this.overlayEl.querySelector<HTMLTextAreaElement>('#textarea-instructions-b');
    textB?.addEventListener('input', () => {
      this.state.instructionsB = textB.value;
    });

    this.overlayEl.querySelector('#btn-arena-copy-room')?.addEventListener('click', () => {
      if (this.state.inviteCode) {
        void navigator.clipboard?.writeText(this.state.inviteCode);
        this.flashCopy('#btn-arena-copy-room', 'Copiado!');
      }
    });

    this.overlayEl.querySelector('#btn-arena-copy-link')?.addEventListener('click', () => {
      if (this.state.inviteCode) {
        const link = `${window.location.origin}/?watch=${encodeURIComponent(this.state.inviteCode)}`;
        void navigator.clipboard?.writeText(link);
        this.flashCopy('#btn-arena-copy-link', 'Link Copiado!');
      }
    });

    this.overlayEl.querySelector('#btn-arena-copy-prompt-a')?.addEventListener('click', () => {
      if (this.state.inviteCode && this.state.pairingCodeA) {
        const prompt = buildAgentArenaPrompt({
          mcpUrl: this.state.mcpUrl,
          roomId: this.state.inviteCode,
          pairingCode: this.state.pairingCodeA,
          agentSlot: 1,
          seat: 'A',
          teamName: 'Equipe Azul',
          customInstructions: this.state.instructionsA,
        });
        void navigator.clipboard?.writeText(prompt);
        this.flashCopy('#btn-arena-copy-prompt-a', 'Prompt 1 Copiado!');
      }
    });

    this.overlayEl.querySelector('#btn-arena-copy-prompt-b')?.addEventListener('click', () => {
      if (this.state.inviteCode && this.state.pairingCodeB) {
        const prompt = buildAgentArenaPrompt({
          mcpUrl: this.state.mcpUrl,
          roomId: this.state.inviteCode,
          pairingCode: this.state.pairingCodeB,
          agentSlot: 2,
          seat: 'B',
          teamName: 'Equipe Vermelha',
          customInstructions: this.state.instructionsB,
        });
        void navigator.clipboard?.writeText(prompt);
        this.flashCopy('#btn-arena-copy-prompt-b', 'Prompt 2 Copiado!');
      }
    });
  }

  private attachFriendHostEvents(friendLink: string): void {
    const textHost = this.overlayEl.querySelector<HTMLTextAreaElement>('#textarea-instructions-host');
    textHost?.addEventListener('input', () => {
      this.state.instructionsA = textHost.value;
    });

    this.overlayEl.querySelector('#btn-copy-friend-link')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(friendLink);
      this.flashCopy('#btn-copy-friend-link', 'Link Copiado!');
    });

    this.overlayEl.querySelector('#btn-arena-copy-prompt-host')?.addEventListener('click', () => {
      if (this.state.inviteCode && this.state.pairingCodeA) {
        const prompt = buildAgentArenaPrompt({
          mcpUrl: this.state.mcpUrl,
          roomId: this.state.inviteCode,
          pairingCode: this.state.pairingCodeA,
          agentSlot: 1,
          seat: 'A',
          teamName: 'Equipe Azul',
          customInstructions: this.state.instructionsA,
        });
        void navigator.clipboard?.writeText(prompt);
        this.flashCopy('#btn-arena-copy-prompt-host', 'Prompt Copiado!');
      }
    });
  }

  private attachFriendGuestEvents(): void {
    const textGuest = this.overlayEl.querySelector<HTMLTextAreaElement>('#textarea-instructions-guest');
    textGuest?.addEventListener('input', () => {
      this.state.instructionsB = textGuest.value;
    });

    const pairingInput = this.overlayEl.querySelector<HTMLInputElement>('#input-guest-pairing');
    pairingInput?.addEventListener('input', () => {
      this.state.pairingCodeB = pairingInput.value.trim().toUpperCase();
    });

    this.overlayEl.querySelector('#btn-arena-copy-prompt-guest')?.addEventListener('click', () => {
      const code = this.state.pairingCodeB || pairingInput?.value.trim().toUpperCase();
      if (!code) {
        alert('Por favor, informe o código de pareamento do assento B.');
        return;
      }
      if (this.state.inviteCode) {
        const prompt = buildAgentArenaPrompt({
          mcpUrl: this.state.mcpUrl,
          roomId: this.state.inviteCode,
          pairingCode: code,
          agentSlot: 2,
          seat: 'B',
          teamName: 'Equipe Vermelha',
          customInstructions: this.state.instructionsB,
        });
        void navigator.clipboard?.writeText(prompt);
        this.flashCopy('#btn-arena-copy-prompt-guest', 'Prompt Copiado!');
      }
    });
  }

  private flashCopy(selector: string, message: string): void {
    const el = this.overlayEl.querySelector<HTMLButtonElement>(selector);
    if (!el) return;
    const prev = el.textContent;
    el.textContent = message;
    setTimeout(() => {
      if (el) el.textContent = prev;
    }, 2000);
  }
}
