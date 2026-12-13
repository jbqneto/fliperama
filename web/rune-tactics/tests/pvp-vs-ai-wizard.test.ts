import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  ColyseusMatchClient,
  describePvPError,
  getMcpServerUrl,
} from '../src/network/ColyseusMatchClient';
import {
  buildAgentConfigSnippet,
  buildAgentPrompt,
  formatHeroClassList,
} from '../src/ui/VsAiWizardOverlay';
import { formatMatchEventSummary } from '../src/ui/HudManager';

describe('ColyseusMatchClient V6.1 extensions', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('sends mode HUMAN_VS_AGENT when creating a Vs AI room and returns pairing metadata', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        roomId: 'room-123',
        inviteCode: 'RT-AI123456',
        mode: 'HUMAN_VS_AGENT',
        pairingCode: 'ABC123',
        pairingExpiresAt: 1700000000000,
      }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const client = new ColyseusMatchClient('https://play.example.com');
    const res = await client.createRoom('tok-abc', 'HUMAN_VS_AGENT');

    expect(mockFetch).toHaveBeenCalledWith('https://play.example.com/api/pvp/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-abc',
      },
      body: JSON.stringify({ sessionToken: 'tok-abc', mode: 'HUMAN_VS_AGENT' }),
    });
    expect(res.mode).toBe('HUMAN_VS_AGENT');
    expect(res.pairingCode).toBe('ABC123');
    expect(res.pairingExpiresAt).toBe(1700000000000);
  });

  it('calls POST /api/pvp/rooms/:inviteCode/pairing/regenerate with Bearer token', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        inviteCode: 'RT-AI123456',
        pairingCode: 'XYZ789',
        pairingExpiresAt: 1700000600000,
      }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const client = new ColyseusMatchClient('https://play.example.com');
    const res = await client.regeneratePairingCode('rt-ai123456', 'tok-abc');

    expect(mockFetch).toHaveBeenCalledWith(
      'https://play.example.com/api/pvp/rooms/RT-AI123456/pairing/regenerate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok-abc',
        },
      }
    );
    expect(res.pairingCode).toBe('XYZ789');
  });

  it('maps HTTP/Colyseus errors to clear PT-BR messages', () => {
    expect(describePvPError(404, 'Room not found')).toMatch(/Sala não encontrada/i);
    expect(describePvPError(410, 'Room expired')).toMatch(/expirada|expirou/i);
    expect(describePvPError(400, 'Invalid pairing code')).toMatch(/pareamento inválido/i);
    expect(describePvPError(400, 'Pairing code expired')).toMatch(/pareamento expirado/i);
    expect(describePvPError(409, 'Room is full')).toMatch(/cheia ou reservada/i);
    expect(describePvPError(429, 'Too many rooms')).toMatch(/Limite de salas atingido/i);
    expect(describePvPError(503, 'Service Unavailable')).toMatch(/indisponível/i);
  });

  it('computes dynamic MCP URL from server URL without hardcoded domains', () => {
    expect(getMcpServerUrl('wss://tactics.example.org/')).toBe('https://tactics.example.org/mcp');
    expect(getMcpServerUrl('http://localhost:2567')).toBe('http://localhost:2567/mcp');
  });
});

describe('VsAiWizardOverlay snippets and prompt builders', () => {
  const mcpUrl = 'https://dynamic-host.example.com/mcp';

  it('generates exact verified snippets for Claude Code, Codex, and Generic MCP', () => {
    const claude = buildAgentConfigSnippet('claude-code', mcpUrl);
    expect(claude.cliCommand).toBe(`claude mcp add --transport http rune-tactics ${mcpUrl}`);
    expect(claude.configContent).toContain('"type": "http"');
    expect(claude.configContent).toContain(`"url": "${mcpUrl}"`);

    const codex = buildAgentConfigSnippet('codex', mcpUrl);
    expect(codex.cliCommand).toBe(`codex mcp add rune-tactics --url ${mcpUrl}`);
    expect(codex.configContent).toContain('[mcp_servers.rune-tactics]');
    expect(codex.configContent).toContain(`url = "${mcpUrl}"`);

    const generic = buildAgentConfigSnippet('generic', mcpUrl);
    expect(generic.cliCommand).toBeUndefined();
    expect(generic.configContent).toContain('"type": "streamable-http"');
    expect(generic.configContent).toContain(`"url": "${mcpUrl}"`);
  });

  it('builds PT-BR agent prompt with dynamic URL, Room ID, pairing code, and MCP tool flow', () => {
    const prompt = buildAgentPrompt({
      mcpUrl,
      roomId: 'RT-99887766',
      pairingCode: 'PAIR42',
      pairingConsumed: false,
    });

    expect(prompt).toContain(mcpUrl);
    expect(prompt).toContain('RT-99887766');
    expect(prompt).toContain('PAIR42');
    expect(prompt).toContain('join_pvp_room');
    expect(prompt).toContain('select_classes');
    expect(prompt).toContain('set_ready');
    expect(prompt).toContain('get_match_state');
    expect(prompt).toContain('wait_for_turn');
    expect(prompt).toContain('get_legal_actions');
    expect(prompt).toContain('submit_action');
    expect(prompt).not.toContain('sessionToken');
  });

  it('formats Seat B hero class list', () => {
    expect(formatHeroClassList([])).toBe('Nenhuma selecionada');
    expect(formatHeroClassList(['knight', 'mage', 'cleric'])).toContain('Knight');
  });
});

describe('HudManager AI match event formatting', () => {
  const units = [
    { id: 'b-mage', name: 'Mago' },
    { id: 'b-knight', name: 'Guerreiro' },
    { id: 'a-archer', name: 'Arqueira' },
  ];

  it('formats skillUsed, unitGuarded, unitMoved, and unitAttacked in PT-BR', () => {
    expect(
      formatMatchEventSummary(
        [{ type: 'skillUsed', casterId: 'b-mage', skillId: 'arcane-burst', targetCell: { x: 4, y: 4 }, affectedUnitIds: [] }],
        units
      )
    ).toBe('Mago lançou Arcane Burst');

    expect(
      formatMatchEventSummary([{ type: 'unitGuarded', unitId: 'b-knight' }], units)
    ).toBe('Guerreiro utilizou Defender');

    expect(
      formatMatchEventSummary(
        [{ type: 'unitMoved', unitId: 'a-archer', path: [{ x: 1, y: 1 }, { x: 2, y: 1 }] }],
        units
      )
    ).toBe('Arqueira movimentou-se');

    expect(
      formatMatchEventSummary(
        [{ type: 'unitAttacked', attackerId: 'b-knight', targetId: 'a-archer', damage: 4, targetHpRemaining: 4 }],
        units
      )
    ).toBe('Ataque causou 4 de dano');
  });
});
