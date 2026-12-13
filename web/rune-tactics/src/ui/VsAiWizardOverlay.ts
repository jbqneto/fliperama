import { getMcpServerUrl } from '../network/ColyseusMatchClient';
import type { PvPHeroClass, PvPRoomPhase } from '../shared/pvpTypes';

export type VsAiAgentKind = 'claude-code' | 'codex' | 'generic';

export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface VsAiSeatStatus {
  displayName: string;
  connected: boolean;
  ready: boolean;
  selectedClasses: PvPHeroClass[];
  actorId?: string | null;
  actorType?: string;
}

export interface VsAiWizardState {
  step: WizardStep;
  displayName: string;
  selectedClasses: PvPHeroClass[];
  agentKind: VsAiAgentKind;
  mcpUrl: string;
  roomId: string | null;
  inviteCode: string | null;
  pairingCode: string | null;
  pairingExpiresAt: number | null;
  pairingConsumed: boolean;
  serverAvailable: boolean;
  phase: PvPRoomPhase | null;
  seatA: VsAiSeatStatus;
  seatB: VsAiSeatStatus;
  busyMessage: string | null;
  errorMessage: string | null;
}

export interface VsAiWizardCallbacks {
  onCreateAgentMatch: (displayName: string, classes: PvPHeroClass[]) => Promise<{
    roomId: string;
    inviteCode: string;
    pairingCode: string;
    pairingExpiresAt: number | null;
  }>;
  onRegeneratePairingCode: (inviteCode: string) => Promise<{
    pairingCode: string;
    pairingExpiresAt: number | null;
  }>;
  onCheckServerHealth: () => Promise<boolean>;
  onCancelAndLeave: () => void;
  onBackToMenu: () => void;
}

interface HeroClassMeta {
  id: PvPHeroClass;
  name: string;
  role: string;
  hp: number;
  attack: string;
  skillName: string;
  portrait: string;
}

const HERO_CLASSES: readonly HeroClassMeta[] = [
  {
    id: 'knight',
    name: 'Knight',
    role: 'Linha de frente',
    hp: 12,
    attack: 'Corpo a corpo (2 dano)',
    skillName: 'Runic Strike',
    portrait: `${import.meta.env.BASE_URL}assets/portraits/knight.png`,
  },
  {
    id: 'archer',
    name: 'Archer',
    role: 'Atiradora à distância',
    hp: 8,
    attack: 'Distância (2 dano, alc. 3)',
    skillName: 'Marked Shot',
    portrait: `${import.meta.env.BASE_URL}assets/portraits/archer.png`,
  },
  {
    id: 'mage',
    name: 'Mage',
    role: 'Mago de área',
    hp: 7,
    attack: 'Magia (2 dano, alc. 2)',
    skillName: 'Arcane Burst',
    portrait: `${import.meta.env.BASE_URL}assets/portraits/mage.png`,
  },
  {
    id: 'cleric',
    name: 'Cleric',
    role: 'Suporte / Cura',
    hp: 9,
    attack: 'Corpo a corpo (2 dano)',
    skillName: 'Healing Light',
    portrait: `${import.meta.env.BASE_URL}assets/portraits/cleric.png`,
  },
];

const HERO_NAME_BY_ID: Record<PvPHeroClass, string> = {
  knight: 'Knight (Cavaleiro)',
  archer: 'Archer (Arqueira)',
  mage: 'Mage (Mago)',
  cleric: 'Cleric (Clériga)',
};

export function formatHeroClassList(classes: readonly PvPHeroClass[]): string {
  if (!classes || classes.length === 0) return 'Nenhuma selecionada';
  return classes.map((c, idx) => `${idx + 1}. ${HERO_NAME_BY_ID[c] ?? c}`).join(' • ');
}

export interface AgentConfigSnippets {
  title: string;
  cliCommand?: string;
  configLabel: string;
  configContent: string;
  fullCopyText: string;
}

/**
 * Generates exact verified MCP client configuration snippets from `.coordination/v6-1/cli-snippets.md`
 * using the dynamic public MCP server URL.
 */
export function buildAgentConfigSnippet(agentKind: VsAiAgentKind, mcpUrl: string): AgentConfigSnippets {
  if (agentKind === 'claude-code') {
    const cliCommand = `claude mcp add --transport http rune-tactics ${mcpUrl}`;
    const configContent = JSON.stringify(
      {
        mcpServers: {
          'rune-tactics': {
            type: 'http',
            url: mcpUrl,
          },
        },
      },
      null,
      2
    );
    return {
      title: 'Claude Code',
      cliCommand,
      configLabel: '.mcp.json',
      configContent,
      fullCopyText: `# CLI\n${cliCommand}\n\n# .mcp.json\n${configContent}`,
    };
  }

  if (agentKind === 'codex') {
    const cliCommand = `codex mcp add rune-tactics --url ${mcpUrl}`;
    const configContent = `[mcp_servers.rune-tactics]\nurl = "${mcpUrl}"`;
    return {
      title: 'OpenAI Codex CLI',
      cliCommand,
      configLabel: '~/.codex/config.toml',
      configContent,
      fullCopyText: `# CLI\n${cliCommand}\n\n# ~/.codex/config.toml\n${configContent}`,
    };
  }

  const configContent = JSON.stringify(
    {
      mcpServers: {
        'rune-tactics': {
          type: 'streamable-http',
          url: mcpUrl,
        },
      },
    },
    null,
    2
  );
  return {
    title: 'Cliente MCP Genérico (Streamable HTTP)',
    configLabel: 'mcp-config.json',
    configContent,
    fullCopyText: configContent,
  };
}

export interface AgentPromptParams {
  mcpUrl: string;
  roomId: string;
  pairingCode?: string | null;
  pairingConsumed?: boolean;
}

/**
 * Builds the ready-to-copy PT-BR instructions prompt for the user's AI agent.
 * Never includes private session tokens.
 */
export function buildAgentPrompt(params: AgentPromptParams): string {
  const { mcpUrl, roomId, pairingCode, pairingConsumed } = params;
  const pairingArg = !pairingConsumed && pairingCode ? `, pairingCode: "${pairingCode}"` : '';
  const pairingLine = pairingConsumed
    ? '- Status: Já vinculado à sala.'
    : pairingCode
      ? `- Código de Pareamento: ${pairingCode}`
      : '- Código de Pareamento: <SOLICITE_O_CODIGO_NO_PAINEL>';
  const serverOrigin = mcpUrl.replace(/\/mcp\/?$/, '');
  const rulesUrl = `${serverOrigin}/rules.md`;

  return [
    'Você foi convidado para jogar uma partida tática 3v3 de Rune Tactics contra um jogador humano (que joga pela interface web).',
    '',
    'CONEXÃO MCP:',
    `- Servidor: ${mcpUrl}`,
    `- Conecte-se chamando: \`join_pvp_room\` com:`,
    `  { "roomId": "${roomId}"${pairingArg}, "displayName": "Sua IA", "autoReady": true }`,
    pairingLine,
    '',
    'REGRAS E GUIA TÁTICO:',
    `- Leia o manual completo em: ${rulesUrl} (ou chame a ferramenta MCP \`get_tactical_guide\`).`,
    '',
    'PROCEDIMENTO AUTÔNOMO OBRIGATÓRIO:',
    '1. Conecte-se com `join_pvp_room` (se não usar autoReady, use `select_classes` e `set_ready`) e consulte o estado com `get_match_state`.',
    `2. Chame \`wait_for_turn({ matchId: "${roomId}", timeoutMs: 60000 })\`.`,
    '3. Quando for sua vez (`isYourTurn: true`): consulte `get_legal_actions`, execute com `submit_action` e encerre com `EndTurn`.',
    '4. Mantenha o loop contínuo sem parar e sem passar a vez no chat até que `phase === "FINISHED"`.',
    '5. Ao término, envie uma mensagem no chat com o resultado.',
  ].join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class VsAiWizardOverlay {
  private readonly container: HTMLElement;
  private readonly callbacks: VsAiWizardCallbacks;
  private overlayEl!: HTMLDivElement;
  private visible = false;
  private state: VsAiWizardState;

  constructor(parent: HTMLElement, callbacks: VsAiWizardCallbacks) {
    this.container = parent;
    this.callbacks = callbacks;
    this.state = this.createInitialState();
    this.buildDom();
  }

  private createInitialState(): VsAiWizardState {
    const storedName =
      (typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('rune_tactics_player_name')
        : null) ?? 'Commander';

    return {
      step: 1,
      displayName: storedName,
      selectedClasses: ['knight', 'archer', 'mage'],
      agentKind: 'claude-code',
      mcpUrl: getMcpServerUrl(),
      roomId: null,
      inviteCode: null,
      pairingCode: null,
      pairingExpiresAt: null,
      pairingConsumed: false,
      serverAvailable: true,
      phase: null,
      seatA: {
        displayName: storedName,
        connected: false,
        ready: false,
        selectedClasses: [],
      },
      seatB: {
        displayName: 'Agente IA',
        connected: false,
        ready: false,
        selectedClasses: [],
      },
      busyMessage: null,
      errorMessage: null,
    };
  }

  private buildDom(): void {
    this.overlayEl = document.createElement('div');
    this.overlayEl.id = 'hud-vs-ai-wizard';
    this.overlayEl.className = 'hud-overlay hidden';
    this.overlayEl.setAttribute('data-interactive', '');
    this.container.appendChild(this.overlayEl);
  }

  isOpen(): boolean {
    return this.visible;
  }

  getState(): VsAiWizardState {
    return this.state;
  }

  open(): void {
    this.state = this.createInitialState();
    this.visible = true;
    this.overlayEl.classList.remove('hidden');
    this.render();
    void this.refreshServerHealth();
  }

  hide(): void {
    this.visible = false;
    this.overlayEl.classList.add('hidden');
  }

  updateFromServer(patch: {
    phase?: PvPRoomPhase | null;
    pairingExpiresAt?: number | null;
    pairingConsumed?: boolean;
    seatA?: Partial<VsAiSeatStatus>;
    seatB?: Partial<VsAiSeatStatus>;
  }): void {
    if (patch.phase !== undefined) this.state.phase = patch.phase;
    if (patch.pairingExpiresAt !== undefined) this.state.pairingExpiresAt = patch.pairingExpiresAt;
    if (patch.pairingConsumed !== undefined) this.state.pairingConsumed = patch.pairingConsumed;
    if (patch.seatA) this.state.seatA = { ...this.state.seatA, ...patch.seatA };
    if (patch.seatB) this.state.seatB = { ...this.state.seatB, ...patch.seatB };

    if (this.state.phase === 'STARTING') {
      this.state.step = 3;
    }

    if (this.visible) {
      this.render();
    }
  }

  private async refreshServerHealth(): Promise<void> {
    try {
      const ok = await this.callbacks.onCheckServerHealth();
      this.state.serverAvailable = ok;
      if (this.visible && this.state.step === 2) {
        this.render();
      }
    } catch {
      this.state.serverAvailable = false;
    }
  }

  private render(): void {
    const steps: { num: WizardStep; label: string }[] = [
      { num: 1, label: '1. Sua Equipe' },
      { num: 2, label: '2. Conectar Agente' },
      { num: 3, label: '3. Batalha' },
    ];

    const stepHeaderHtml = `
      <div class="hud-wizard-stepper" aria-label="Etapas de configuração">
        ${steps
          .map((s) => {
            const isCurrent = this.state.step === s.num;
            const isDone = this.state.step > s.num;
            const canClick =
              !this.state.busyMessage &&
              s.num < 3 &&
              (s.num === 1 || this.state.roomId !== null);
            return `
              <button
                type="button"
                class="hud-wizard-step-pill ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}"
                data-wizard-step="${s.num}"
                ${canClick ? '' : 'disabled'}
              >
                ${s.label}
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    const errorHtml = this.state.errorMessage
      ? `<div class="hud-pvp-error" role="alert">${escapeHtml(this.state.errorMessage)}</div>`
      : '';

    const busyHtml = this.state.busyMessage
      ? `
        <div class="hud-pvp-spinner-row">
          <div class="hud-pvp-spinner"></div>
          <span>${escapeHtml(this.state.busyMessage)}</span>
        </div>
      `
      : '';

    let bodyHtml = '';
    if (this.state.step === 1) bodyHtml = this.renderStep1();
    else if (this.state.step === 2) bodyHtml = this.renderStep2();
    else bodyHtml = this.renderStep3();

    this.overlayEl.innerHTML = `
      <div class="hud-modal hud-pvp-modal hud-wizard-modal">
        <div class="hud-menu-badge">JOGUE CONTRA A SUA IA • MCP</div>
        <h2 class="hud-modal-title">Duelo Tático contra Agente IA</h2>
        ${stepHeaderHtml}
        ${errorHtml}
        ${busyHtml}
        <div class="hud-wizard-body">
          ${bodyHtml}
        </div>
        <div class="hud-pvp-modal-footer hud-wizard-footer">
          <button id="btn-wizard-cancel" class="hud-btn hud-btn-secondary" type="button">
            ${this.state.roomId ? 'Cancelar sala e voltar' : 'Voltar ao Menu'}
          </button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private renderStep1(): string {
    const hasRoom = this.state.roomId !== null;
    return `
      <p class="hud-modal-subtitle">
        Etapa 1 — Informe seu nome e escolha 3 heróis únicos na ordem de ativação (Slots 1, 2 e 3).
      </p>

      <div class="hud-pvp-name-row">
        <label for="wizard-player-name" class="hud-pvp-label">Seu nome:</label>
        <input
          id="wizard-player-name"
          class="hud-pvp-input"
          type="text"
          maxlength="20"
          value="${escapeHtml(this.state.displayName)}"
          placeholder="Commander"
          ${hasRoom ? 'disabled' : ''}
        />
      </div>

      <div class="hud-pvp-draft-pool">
        ${HERO_CLASSES.map((cls) => {
          const isSelected = this.state.selectedClasses.includes(cls.id);
          const slotIndex = this.state.selectedClasses.indexOf(cls.id);
          const slotBadge = isSelected ? `<span class="hud-pvp-slot-pill">Slot ${slotIndex + 1}</span>` : '';
          return `
            <button
              type="button"
              class="hud-pvp-hero-option ${isSelected ? 'is-selected' : ''} ${hasRoom ? 'is-locked' : ''}"
              data-wizard-class="${cls.id}"
              aria-pressed="${isSelected}"
              ${hasRoom ? 'disabled' : ''}
            >
              ${slotBadge}
              <img src="${cls.portrait}" alt="" class="hud-pvp-hero-portrait" />
              <div class="hud-pvp-hero-details">
                <div class="hud-pvp-hero-name">${cls.name}</div>
                <div class="hud-pvp-hero-role">${cls.role}</div>
                <div class="hud-pvp-hero-stats">HP ${cls.hp} • ${cls.attack}</div>
                <div class="hud-pvp-hero-skill">${cls.skillName}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="hud-pvp-order-section">
        <div class="hud-pvp-section-title">Ordem de ativação da sua equipe:</div>
        <div class="hud-pvp-slots-row">
          ${[0, 1, 2]
            .map((i) => {
              const clsId = this.state.selectedClasses[i];
              const clsDef = HERO_CLASSES.find((c) => c.id === clsId);
              return `
                <div class="hud-pvp-slot-box">
                  <span class="hud-pvp-slot-num">Slot ${i + 1}</span>
                  <strong>${clsDef ? clsDef.name : 'Vazio'}</strong>
                  ${
                    !hasRoom && this.state.selectedClasses.length === 3
                      ? `
                        <div class="hud-pvp-slot-arrows">
                          <button type="button" class="btn-wizard-slot-up" data-slot="${i}" ${i === 0 ? 'disabled' : ''}>◀</button>
                          <button type="button" class="btn-wizard-slot-down" data-slot="${i}" ${i === 2 ? 'disabled' : ''}>▶</button>
                        </div>
                      `
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="hud-wizard-actions">
        ${
          hasRoom
            ? `<button id="btn-wizard-next-2" class="hud-btn hud-btn-primary hud-btn-lg" type="button">
                Continuar para Conectar Agente
              </button>`
            : `<button
                id="btn-wizard-create-match"
                class="hud-btn hud-btn-primary hud-btn-lg"
                type="button"
                ${this.state.selectedClasses.length !== 3 || this.state.busyMessage ? 'disabled' : ''}
              >
                Criar partida contra IA
              </button>`
        }
      </div>
    `;
  }

  private renderStep2(): string {
    const prompt = buildAgentPrompt({
      mcpUrl: this.state.mcpUrl,
      roomId: this.state.inviteCode ?? 'RT-XXXXXXXX',
      pairingCode: this.state.pairingCode,
      pairingConsumed: this.state.pairingConsumed,
    });
    const snippet = buildAgentConfigSnippet(this.state.agentKind, this.state.mcpUrl);
    const roomId = this.state.inviteCode ?? 'RT-XXXXXXXX';
    const pairingCode = this.state.pairingCode ?? '------';
    const expiresText = this.state.pairingConsumed
      ? 'Pareamento já concluído pelo agente'
      : this.state.pairingExpiresAt
        ? `Expira às ${new Date(this.state.pairingExpiresAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
        : 'Temporário (uso único)';

    const seatB = this.state.seatB;
    const isConnected = seatB.connected;
    const isLinked = this.state.pairingConsumed || seatB.connected || Boolean(seatB.actorId);
    const hasTeam = seatB.selectedClasses.length === 3;
    const isAgentReady = seatB.ready;
    const isStarted = this.state.phase === 'IN_PROGRESS' || this.state.phase === 'STARTING';

    const checklist = [
      { label: 'Servidor MCP disponível', ok: this.state.serverAvailable },
      { label: isConnected ? `Agente conectado: ${seatB.displayName || 'IA'} [MCP]` : 'Aguardando agente conectar...', ok: isConnected, waiting: !isConnected },
      { label: 'Agente vinculado à sala', ok: isLinked },
      { label: hasTeam ? `Equipe do agente: ${formatHeroClassList(seatB.selectedClasses)}` : 'Aguardando seleção de heróis...', ok: hasTeam, waiting: isConnected && !hasTeam },
      { label: isAgentReady ? 'Agente pronto!' : 'Aguardando confirmação de prontidão...', ok: isAgentReady, waiting: hasTeam && !isAgentReady },
      { label: 'Partida iniciada', ok: isStarted },
    ];

    const agentOptions: { id: VsAiAgentKind; title: string }[] = [
      { id: 'claude-code', title: 'Claude Code' },
      { id: 'codex', title: 'Codex' },
      { id: 'generic', title: 'Genérico' },
    ];

    return `
      <p class="hud-modal-subtitle">
        Etapa 2 — Conecte sua IA à partida tática.
      </p>

      <div class="hud-wizard-primary-card">
        <div class="hud-wizard-ready-badge">
          <span class="hud-wizard-status-dot">✓</span>
          <span>Sala pronta para receber o Agente</span>
        </div>

        <p class="hud-wizard-primary-desc">
          Clique no botão abaixo para copiar as instruções completas com a sala e o código de pareamento já incluídos. Cole no chat da sua IA (Claude Code, Antigravity, Codex ou outro cliente MCP) para ela jogar de forma 100% autônoma até o fim da partida!
        </p>

        <div class="hud-wizard-single-copy-area">
          <button id="btn-copy-agent-prompt" class="hud-btn hud-btn-primary hud-btn-lg hud-wizard-big-copy-btn" type="button">
            📋 Copiar Prompt para o Agente
          </button>
          <div id="wizard-copy-feedback" class="hud-pvp-copy-feedback hidden">Copiado para a área de transferência!</div>
        </div>
      </div>

      <div class="hud-wizard-status-list">
        ${checklist
          .map(
            (item) => `
          <div class="hud-wizard-status-item ${item.ok ? 'is-ok' : item.waiting ? 'is-waiting' : ''}">
            <span class="hud-wizard-status-dot">${item.ok ? '✓' : item.waiting ? '⏳' : '○'}</span>
            <span>${escapeHtml(item.label)}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <details class="hud-wizard-advanced-details">
        <summary>⚙️ Opções avançadas e configuração manual (opcional)</summary>
        <div class="hud-wizard-advanced-content">
          <div class="hud-wizard-info-grid">
            <div class="hud-wizard-info-item is-wide">
              <span class="hud-wizard-info-label">URL do Servidor MCP</span>
              <div class="hud-wizard-copy-row">
                <code class="hud-wizard-code-inline">${escapeHtml(this.state.mcpUrl)}</code>
                <button id="btn-copy-mcp-url" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">Copiar URL</button>
              </div>
            </div>
            <div class="hud-wizard-info-item">
              <span class="hud-wizard-info-label">Room ID</span>
              <div class="hud-wizard-copy-row">
                <code class="hud-wizard-code-inline">${escapeHtml(roomId)}</code>
                <button id="btn-copy-room-id" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">Copiar</button>
              </div>
            </div>
            <div class="hud-wizard-info-item is-private">
              <span class="hud-wizard-info-label">Código de Pareamento</span>
              <div class="hud-wizard-copy-row">
                <code class="hud-wizard-code-inline hud-wizard-pairing-code">${escapeHtml(pairingCode)}</code>
                <button id="btn-copy-pairing-code" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">Copiar</button>
                <button id="btn-wizard-regen-pairing" class="hud-btn hud-btn-secondary hud-btn-sm" type="button" ${this.state.pairingConsumed ? 'disabled' : ''}>Regenerar</button>
              </div>
              <span class="hud-wizard-info-hint">${escapeHtml(expiresText)}</span>
            </div>
          </div>

          <div class="hud-wizard-agent-grid">
            ${agentOptions
              .map(
                (opt) => `
              <button
                type="button"
                class="hud-wizard-agent-card ${this.state.agentKind === opt.id ? 'is-selected' : ''}"
                data-agent-kind="${opt.id}"
                aria-pressed="${this.state.agentKind === opt.id}"
              >
                <span class="hud-wizard-agent-title">${opt.title}</span>
              </button>
            `
              )
              .join('')}
          </div>

          <div class="hud-wizard-snippet-box">
            ${
              snippet.cliCommand
                ? `
              <div class="hud-wizard-snippet-block">
                <div class="hud-wizard-snippet-header">
                  <span>Comando CLI (${escapeHtml(snippet.title)})</span>
                </div>
                <pre class="hud-wizard-pre"><code>${escapeHtml(snippet.cliCommand)}</code></pre>
              </div>
            `
                : ''
            }
            <div class="hud-wizard-snippet-block">
              <div class="hud-wizard-snippet-header">
                <span>${escapeHtml(snippet.configLabel)}</span>
                <button id="btn-copy-full-config" class="hud-btn hud-btn-secondary hud-btn-sm" type="button">
                  Copiar Configuração
                </button>
              </div>
              <pre class="hud-wizard-pre"><code>${escapeHtml(snippet.configContent)}</code></pre>
            </div>
          </div>

          <div class="hud-wizard-prompt-wrap">
            <span class="hud-wizard-info-label">Visualização do Prompt Bruto</span>
            <textarea id="wizard-agent-prompt" class="hud-wizard-prompt-textarea" readonly rows="7">${escapeHtml(prompt)}</textarea>
          </div>
        </div>
      </details>
    `;
  }

  private renderStep3(): string {
    return `
      <p class="hud-modal-subtitle">
        Etapa 3 — Ambos os jogadores estão prontos! Iniciando a batalha tática...
      </p>
      <div class="hud-pvp-spinner-row">
        <div class="hud-pvp-spinner"></div>
        <span>Preparando o campo de batalha...</span>
      </div>
    `;
  }

  private showCopyFeedback(text: string): void {
    const feedbackEl = this.overlayEl.querySelector('#wizard-copy-feedback');
    if (feedbackEl) {
      feedbackEl.textContent = text;
      feedbackEl.classList.remove('hidden');
      setTimeout(() => feedbackEl.classList.add('hidden'), 2500);
    }
  }

  private copyText(text: string, label: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      this.showCopyFeedback(`${label} copiado!`);
    }
  }

  private bindEvents(): void {
    // Stepper navigation
    this.overlayEl.querySelectorAll('[data-wizard-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetStep = Number(btn.getAttribute('data-wizard-step')) as WizardStep;
        if (targetStep === 1 || (targetStep === 2 && this.state.roomId !== null)) {
          this.state.step = targetStep;
          this.state.errorMessage = null;
          this.render();
          if (targetStep === 2) void this.refreshServerHealth();
        }
      });
    });

    // Cancel / Back to menu
    this.overlayEl.querySelector('#btn-wizard-cancel')?.addEventListener('click', () => {
      if (this.state.roomId) {
        this.callbacks.onCancelAndLeave();
      } else {
        this.hide();
        this.callbacks.onBackToMenu();
      }
    });

    // Step 1 events
    const nameInput = this.overlayEl.querySelector('#wizard-player-name') as HTMLInputElement | null;
    nameInput?.addEventListener('input', () => {
      this.state.displayName = nameInput.value;
    });

    this.overlayEl.querySelectorAll('[data-wizard-class]').forEach((card) => {
      card.addEventListener('click', () => {
        const classId = card.getAttribute('data-wizard-class') as PvPHeroClass | null;
        if (!classId) return;
        if (this.state.selectedClasses.includes(classId)) {
          if (this.state.selectedClasses.length > 1) {
            this.state.selectedClasses = this.state.selectedClasses.filter((c) => c !== classId);
          }
        } else if (this.state.selectedClasses.length < 3) {
          this.state.selectedClasses.push(classId);
        } else {
          this.state.selectedClasses[2] = classId;
        }
        this.render();
      });
    });

    this.overlayEl.querySelectorAll('.btn-wizard-slot-up').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.getAttribute('data-slot'));
        if (slot > 0) {
          const temp = this.state.selectedClasses[slot - 1];
          this.state.selectedClasses[slot - 1] = this.state.selectedClasses[slot];
          this.state.selectedClasses[slot] = temp;
          this.render();
        }
      });
    });

    this.overlayEl.querySelectorAll('.btn-wizard-slot-down').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.getAttribute('data-slot'));
        if (slot < 2) {
          const temp = this.state.selectedClasses[slot + 1];
          this.state.selectedClasses[slot + 1] = this.state.selectedClasses[slot];
          this.state.selectedClasses[slot] = temp;
          this.render();
        }
      });
    });

    this.overlayEl.querySelector('#btn-wizard-create-match')?.addEventListener('click', async () => {
      const cleanName = (nameInput?.value ?? this.state.displayName).trim() || 'Commander';
      this.state.displayName = cleanName;
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('rune_tactics_player_name', cleanName);
      }
      this.state.errorMessage = null;
      this.state.busyMessage = 'Criando sala e confirmando sua equipe...';
      this.render();

      try {
        const created = await this.callbacks.onCreateAgentMatch(cleanName, [...this.state.selectedClasses]);
        this.state.roomId = created.roomId;
        this.state.inviteCode = created.inviteCode;
        this.state.pairingCode = created.pairingCode;
        this.state.pairingExpiresAt = created.pairingExpiresAt;
        this.state.busyMessage = null;
        this.state.step = 2;
        this.render();
        void this.refreshServerHealth();
      } catch (err) {
        this.state.busyMessage = null;
        this.state.errorMessage = err instanceof Error ? err.message : 'Erro ao criar sala contra IA.';
        this.render();
      }
    });

    this.overlayEl.querySelector('#btn-wizard-next-2')?.addEventListener('click', () => {
      this.state.step = 2;
      this.render();
      void this.refreshServerHealth();
    });

    // Step 2 events
    this.overlayEl.querySelector('#btn-copy-agent-prompt')?.addEventListener('click', () => {
      const prompt = buildAgentPrompt({
        mcpUrl: this.state.mcpUrl,
        roomId: this.state.inviteCode ?? 'RT-XXXXXXXX',
        pairingCode: this.state.pairingCode,
        pairingConsumed: this.state.pairingConsumed,
      });
      this.copyText(prompt, 'Prompt do agente');
    });

    this.overlayEl.querySelectorAll('[data-agent-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-agent-kind') as VsAiAgentKind | null;
        if (kind) {
          this.state.agentKind = kind;
          this.render();
        }
      });
    });

    this.overlayEl.querySelector('#btn-copy-mcp-url')?.addEventListener('click', () => {
      this.copyText(this.state.mcpUrl, 'URL MCP');
    });
    this.overlayEl.querySelector('#btn-copy-room-id')?.addEventListener('click', () => {
      if (this.state.inviteCode) this.copyText(this.state.inviteCode, 'Room ID');
    });
    this.overlayEl.querySelector('#btn-copy-pairing-code')?.addEventListener('click', () => {
      if (this.state.pairingCode) this.copyText(this.state.pairingCode, 'Código de Pareamento');
    });
    this.overlayEl.querySelector('#btn-copy-full-config')?.addEventListener('click', () => {
      const snippet = buildAgentConfigSnippet(this.state.agentKind, this.state.mcpUrl);
      this.copyText(snippet.fullCopyText, 'Configuração completa');
    });
    this.overlayEl.querySelector('#btn-wizard-regen-pairing')?.addEventListener('click', async () => {
      if (!this.state.inviteCode) return;
      this.state.errorMessage = null;
      this.state.busyMessage = 'Gerando novo código de pareamento...';
      this.render();
      try {
        const res = await this.callbacks.onRegeneratePairingCode(this.state.inviteCode);
        this.state.pairingCode = res.pairingCode;
        this.state.pairingExpiresAt = res.pairingExpiresAt;
        this.state.busyMessage = null;
        this.render();
      } catch (err) {
        this.state.busyMessage = null;
        this.state.errorMessage = err instanceof Error ? err.message : 'Erro ao regenerar código de pareamento.';
        this.render();
      }
    });
  }
}
