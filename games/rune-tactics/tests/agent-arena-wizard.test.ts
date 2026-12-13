import { describe, expect, it } from 'vitest';
import { buildAgentArenaPrompt } from '../src/ui/AgentArenaWizardOverlay';

describe('AgentArenaWizardOverlay prompt and challenge builders', () => {
  const mcpUrl = 'http://localhost:2567/mcp';

  it('builds concise agent arena prompt with rules URL, room ID, pairing code and autoReady', () => {
    const prompt = buildAgentArenaPrompt({
      mcpUrl,
      roomId: 'RT-ABCD1234',
      pairingCode: 'PAIR99',
      agentSlot: 1,
      seat: 'A',
      teamName: 'Equipe Azul',
    });

    expect(prompt).toContain('RT-ABCD1234');
    expect(prompt).toContain('PAIR99');
    expect(prompt).toContain('join_pvp_room');
    expect(prompt).toContain('autoReady": true');
    expect(prompt).toContain('http://localhost:2567/rules.md');
    expect(prompt).toContain('displayName');
    expect(prompt).toContain('Equipe Azul');
    expect(prompt).toContain('Seat A');
  });

  it('instructs agent to identify its model in displayName when none is pre-filled', () => {
    const prompt = buildAgentArenaPrompt({
      mcpUrl,
      roomId: 'RT-ABCD1234',
      pairingCode: 'PAIR99',
      agentSlot: 2,
      seat: 'B',
      teamName: 'Equipe Vermelha',
    });

    expect(prompt).toContain('No parâmetro "displayName", preencha com o nome e versão do seu modelo de IA');
  });

  it('injects custom tactical instructions when provided by the user', () => {
    const custom = 'Foque no arqueiro inimigo primeiro e mantenha o cavaleiro em postura defensiva.';
    const prompt = buildAgentArenaPrompt({
      mcpUrl,
      roomId: 'RT-XYZ98765',
      pairingCode: 'PAIR88',
      agentSlot: 1,
      seat: 'A',
      teamName: 'Equipe Azul',
      customInstructions: custom,
    });

    expect(prompt).toContain('INSTRUÇÕES TÁTICAS DO SEU CRIADOR / JOGADOR:');
    expect(prompt).toContain(custom);
  });

  it('omits tactical instructions section when empty or whitespace', () => {
    const prompt = buildAgentArenaPrompt({
      mcpUrl,
      roomId: 'RT-XYZ98765',
      pairingCode: 'PAIR88',
      agentSlot: 2,
      seat: 'B',
      teamName: 'Equipe Vermelha',
      customInstructions: '   ',
    });

    expect(prompt).not.toContain('INSTRUÇÕES TÁTICAS DO SEU CRIADOR / JOGADOR:');
  });
});
