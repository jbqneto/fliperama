import { afterEach, describe, expect, it } from 'vitest';
import { Client } from '@colyseus/sdk';
import { matchMaker } from 'colyseus';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGameServer } from '../src/index.js';
import { MatchService } from '../../src/game/pvp/MatchService.js';
import { SessionTokenService } from '../src/auth/SessionTokenService.js';
import { PvPRoomState } from '../src/schema/PvPRoomState.js';

const running: Array<ReturnType<typeof createGameServer>> = [];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until<T>(read: () => T | null | undefined, label: string, timeoutMs = 5000): Promise<T> {
  const untilAt = Date.now() + timeoutMs;
  while (Date.now() < untilAt) { const value = read(); if (value != null) return value; await wait(20); }
  throw new Error(`Timed out waiting for ${label}`);
}
function message<T>(room: any, type: string, predicate: (value: T) => boolean = () => true, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${type}`)), timeoutMs);
    const off = room.onMessage(type, (value: T) => { if (predicate(value)) { clearTimeout(timeout); off(); resolve(value); } });
  });
}
async function start(matches = new MatchService()) {
  const services = createGameServer({ tokens: new SessionTokenService('integration-test-secret'), matches });
  running.push(services);
  await services.server.listen(0, '127.0.0.1');
  const address = services.server.transport.server?.address() as AddressInfo;
  const base = `http://127.0.0.1:${address.port}`;
  const ws = `ws://127.0.0.1:${address.port}`;
  return { ...services, base, clientA: new Client(ws), clientB: new Client(ws) };
}
async function issue(base: string, displayName: string, actorType: 'human' | 'mcp-agent' = 'human') {
  const response = await fetch(`${base}/api/pvp/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ displayName, actorType }) });
  expect(response.status).toBe(201);
  return response.json() as Promise<{ sessionToken: string; actorId: string }>;
}

afterEach(async () => {
  for (const service of running.splice(0)) await service.server.gracefullyShutdown(false);
});

describe('Colyseus PvP room integration', () => {
  it('creates and looks up RT invite rooms, drafts, readies, sends commands and returns to draft on rematch', async () => {
    const app = await start();
    expect((await fetch(`${app.base}/healthz`)).status).toBe(200);
    const a = await issue(app.base, 'Captain A'); const b = await issue(app.base, 'Captain B');
    const createdResponse = await fetch(`${app.base}/api/pvp/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionToken: a.sessionToken }) });
    expect(createdResponse.status).toBe(201);
    const created = await createdResponse.json() as { roomId: string; inviteCode: string };
    expect(created.inviteCode).toMatch(/^RT-[A-HJ-NP-Z2-9]{8}$/);
    const secondRoomResponse = await fetch(`${app.base}/api/pvp/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionToken: a.sessionToken }) });
    const secondRoom = await secondRoomResponse.json() as { roomId: string; inviteCode: string };
    expect(secondRoomResponse.status).toBe(201);
    expect(secondRoom.inviteCode).not.toBe(created.inviteCode);
    const lookupResponse = await fetch(`${app.base}/api/pvp/rooms/${created.inviteCode}`, { headers: { authorization: `Bearer ${b.sessionToken}` } });
    expect(await lookupResponse.json()).toMatchObject({ roomId: created.roomId, phase: 'WAITING_FOR_PLAYER' });
    const roomA = await app.clientA.joinById(created.roomId, { sessionToken: a.sessionToken, inviteCode: created.inviteCode }, PvPRoomState);
    const roomB = await app.clientB.joinById(created.roomId, { sessionToken: b.sessionToken, inviteCode: created.inviteCode }, PvPRoomState);
    roomA.onMessage('*', () => {}); roomB.onMessage('*', () => {});
    await until(() => roomB.state.roomPhase === 'CHARACTER_SELECTION' ? true : null, 'character selection');
    const lobbyUpdate = message<any>(roomA, 'lobbyState', (value) => value.phase === 'WAITING_FOR_READY');
    roomA.send('selectClasses', ['knight', 'archer', 'mage']);
    roomB.send('selectClasses', ['cleric', 'knight', 'archer']);
    await lobbyUpdate;
    const initA = message<any>(roomA, 'matchInit'); const initB = message<any>(roomB, 'matchInit');
    roomA.send('setReady', true); roomB.send('setReady', true);
    const [stateA, stateB] = await Promise.all([initA, initB]);
    expect(stateA.mySeat).toBe('A'); expect(stateB.mySeat).toBe('B');
    expect(stateA.state.turnOrder).toEqual(['A1', 'B1', 'A2', 'B2', 'A3', 'B3']);
    const activeRoom = stateA.state.activeSeat === 'A' ? roomA : roomB;
    const activeState = stateA.state;
    const commandResult = message<any>(activeRoom, 'commandResult', (value) => value.commandId === 'room-command');
    activeRoom.send('command', { commandId: 'room-command', matchId: activeState.matchId, expectedRevision: activeState.revision, issuedAtMs: Date.now(), command: { type: 'EndTurn', unitId: activeState.activeUnitId } });
    expect(await commandResult).toMatchObject({ ok: true, revision: 1 });
    const eventsA = message<any>(roomA, 'matchEvents', (value) => value.events.some((event: any) => event.type === 'battleEnded'));
    roomA.send('forfeit');
    await eventsA;
    const rematchLobby = message<any>(roomA, 'lobbyState', (value) => value.phase === 'CHARACTER_SELECTION');
    roomA.send('requestRematch'); roomB.send('requestRematch');
    await rematchLobby;
    await until(() => roomA.state.startingTeam === 'teamB' ? true : null, 'alternating starting team');
    expect(roomA.state.startingTeam).toBe('teamB');
  }, 20000);

  it('pauses on an unexpected disconnect and restores the same seat on reconnection within the grace window', async () => {
    const app = await start();
    const a = await issue(app.base, 'A'); const b = await issue(app.base, 'B');
    const { roomId, inviteCode } = await (await fetch(`${app.base}/api/pvp/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionToken: a.sessionToken }) })).json() as { roomId: string; inviteCode: string };
    const roomA = await app.clientA.joinById(roomId, { sessionToken: a.sessionToken, inviteCode }, PvPRoomState);
    const roomB = await app.clientB.joinById(roomId, { sessionToken: b.sessionToken, inviteCode }, PvPRoomState);
    roomA.onMessage('*', () => {}); roomB.onMessage('*', () => {});
    const startedA = message<any>(roomA, 'matchInit'); const startedB = message<any>(roomB, 'matchInit');
    const readyPhase = message<any>(roomA, 'lobbyState', (value) => value.phase === 'WAITING_FOR_READY');
    roomA.send('selectClasses', ['knight', 'archer', 'mage']); roomB.send('selectClasses', ['cleric', 'knight', 'archer']);
    await readyPhase;
    roomA.send('setReady', true); roomB.send('setReady', true); await Promise.all([startedA, startedB]);
    const reconnectToken = roomA.reconnectionToken;
    roomA.reconnection.enabled = false;
    const paused = until(() => roomB.state.roomPhase === 'PAUSED_DISCONNECTED' ? true : null, 'disconnect pause');
    await roomA.leave(false);
    await paused;
    const roomA2 = await app.clientA.reconnect(reconnectToken, PvPRoomState);
    const matchInit = await message<any>(roomA2, 'matchInit');
    expect(matchInit.mySeat).toBe('A');
    await until(() => roomA2.state.roomPhase === 'IN_PROGRESS' ? true : null, 'reconnected match');
    expect(roomA2.state.seats.get('A')?.seat).toBe('A');
    await until(() => roomB.state.roomPhase === 'IN_PROGRESS' ? true : null, 'opponent resume patch');
    expect(roomB.state.roomPhase).toBe('IN_PROGRESS');
    roomB.reconnection.enabled = false;
    const pausedAgain = until(() => roomA2.state.roomPhase === 'PAUSED_DISCONNECTED' ? true : null, 'second disconnect pause');
    await roomB.leave(false);
    await pausedAgain;
    const serverRoom = matchMaker.getLocalRoomById(roomId) as any;
    serverRoom.reconnectDeadlineMs = 0;
    await serverRoom.enqueue(() => serverRoom.disconnectExpired('B'));
    await until(() => roomA2.state.roomPhase === 'FINISHED' ? true : null, 'disconnect-timeout finish');
    expect(roomA2.state.winnerSeat).toBe('A');
    expect(roomA2.state.finishReason).toBe('disconnect_timeout');
  }, 20000);

  it('advances an expired turn through MatchService and records disconnect timeout forfeits', async () => {
    let now = 10_000;
    const tokens = new SessionTokenService('clock-test');
    const matches = new MatchService(() => now);
    // Exercise the server-owned timeout and disconnect-forfeit outcomes without wall-clock delays.
    const state = matches.createMatch({ matchId: 'clock-match', seed: 5, seatA: { actorId: 'a', displayName: 'A', classes: ['knight', 'archer', 'mage'] }, seatB: { actorId: 'b', displayName: 'B', classes: ['cleric', 'knight', 'archer'] } });
    now = state.turnDeadlineMs!;
    const result = matches.handleTurnTimeout('clock-match', now);
    expect(result).toMatchObject({ ok: true, revision: 1 });
    expect(result?.ok && result.events[0]).toMatchObject({ type: 'turnTimedOut', unitId: 'A1' });
    expect(matches.forfeitMatch('clock-match', 'A', 'disconnect_timeout')).toEqual([{ type: 'battleEnded', winnerTeam: 'teamB', winnerSeat: 'B', reason: 'disconnect_timeout' }]);
    expect(matches.getMatchState('clock-match')?.phase).toBe('FINISHED');
    expect(tokens.verifyToken('invalid')).toBeNull();
  });

  it('fires the serialized room timeout callback and broadcasts its event batch', async () => {
    const matches = new MatchService();
    const getMatchState = matches.getMatchState.bind(matches);
    const handleTurnTimeout = matches.handleTurnTimeout.bind(matches);
    let accelerateClockCallback = false;
    matches.getMatchState = (matchId, actor) => {
      const state = getMatchState(matchId, actor);
      return accelerateClockCallback && state ? { ...state, turnDeadlineMs: Date.now() + 30 } : state;
    };
    matches.handleTurnTimeout = (matchId, now) => handleTurnTimeout(matchId, Math.max(now ?? Date.now(), Number.MAX_SAFE_INTEGER));
    const app = await start(matches);
    const a = await issue(app.base, 'A'); const b = await issue(app.base, 'B');
    const { roomId, inviteCode } = await (await fetch(`${app.base}/api/pvp/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionToken: a.sessionToken }) })).json() as { roomId: string; inviteCode: string };
    const roomA = await app.clientA.joinById(roomId, { sessionToken: a.sessionToken, inviteCode }, PvPRoomState);
    const roomB = await app.clientB.joinById(roomId, { sessionToken: b.sessionToken, inviteCode }, PvPRoomState);
    roomA.onMessage('*', () => {}); roomB.onMessage('*', () => {});
    await until(() => roomB.state.roomPhase === 'CHARACTER_SELECTION' ? true : null, 'draft start');
    const drafted = message<any>(roomA, 'lobbyState', (value) => value.phase === 'WAITING_FOR_READY');
    roomA.send('selectClasses', ['knight', 'archer', 'mage']); roomB.send('selectClasses', ['cleric', 'knight', 'archer']);
    await drafted;
    const initA = message<any>(roomA, 'matchInit'); const initB = message<any>(roomB, 'matchInit');
    const timerResult = message<any>(roomB, 'matchEvents', (value) => value.events.some((event: any) => event.type === 'turnTimedOut'), 120_000);
    accelerateClockCallback = true;
    roomA.send('setReady', true); roomB.send('setReady', true);
    await Promise.all([initA, initB]);
    const batch = await timerResult;
    expect(batch.events[0]).toMatchObject({ type: 'turnTimedOut', unitId: 'A1' });
    expect(batch.state.activeUnitId).toBe('B1');
  }, 20000);

  it('serves frontend SPA paths and enforces configured HTTP CORS origins', async () => {
    const frontendDist = mkdtempSync(join(tmpdir(), 'rune-tactics-front-'));
    writeFileSync(join(frontendDist, 'index.html'), '<main>deployment frontend</main>');
    const previousDist = process.env.FRONTEND_DIST;
    const previousOrigins = process.env.ALLOWED_ORIGINS;
    process.env.FRONTEND_DIST = frontendDist;
    process.env.ALLOWED_ORIGINS = 'https://allowed.example';
    try {
      const app = await start();
      const root = await fetch(`${app.base}/`, { headers: { origin: 'https://allowed.example', accept: 'text/html' } });
      expect(root.headers.get('access-control-allow-origin')).toBe('https://allowed.example');
      expect(await root.text()).toContain('deployment frontend');
      const sameOrigin = await fetch(`${app.base}/healthz`, { headers: { origin: app.base } });
      expect(sameOrigin.headers.get('access-control-allow-origin')).toBe(app.base);
      const deepLink = await fetch(`${app.base}/campaign/stage-2`, { headers: { accept: 'text/html' } });
      expect(await deepLink.text()).toContain('deployment frontend');
      const health = await fetch(`${app.base}/healthz`, { headers: { origin: 'https://blocked.example' } });
      expect(health.status).toBe(403);
      const reserved = await fetch(`${app.base}/matchmake/not-a-route`, { headers: { accept: 'text/html' } });
      expect(await reserved.text()).not.toContain('deployment frontend');
      const apiFallback = await fetch(`${app.base}/api/unknown`, { headers: { accept: 'text/html' } });
      expect(await apiFallback.text()).not.toContain('deployment frontend');

      const guideRes = await fetch(`${app.base}/agent-guide.md`);
      expect(guideRes.status).toBe(200);
      expect(guideRes.headers.get('content-type')).toContain('text/markdown');
      expect(await guideRes.text()).toContain('Manual de Regras do Jogo');

      const instructionsRes = await fetch(`${app.base}/instructions.md`);
      expect(instructionsRes.status).toBe(200);
      expect(await instructionsRes.text()).toContain('Manual de Regras do Jogo');
    } finally {
      if (previousDist === undefined) delete process.env.FRONTEND_DIST; else process.env.FRONTEND_DIST = previousDist;
      if (previousOrigins === undefined) delete process.env.ALLOWED_ORIGINS; else process.env.ALLOWED_ORIGINS = previousOrigins;
      rmSync(frontendDist, { recursive: true, force: true });
    }
  });

  it('enforces HUMAN_VS_AGENT pairing code, seat B reservation, regeneration, 180s timer, and room limits', async () => {
    const prevMaxRooms = process.env.PVP_MAX_ROOMS;
    process.env.PVP_MAX_ROOMS = '2';
    try {
      const app = await start();
      const humanA = await issue(app.base, 'Host Human', 'human');
      const humanB = await issue(app.base, 'Intruder Human', 'human');
      const agent1 = await issue(app.base, 'Bot 1', 'mcp-agent');
      const agent2 = await issue(app.base, 'Bot 2', 'mcp-agent');

      const badMode = await fetch(`${app.base}/api/pvp/rooms`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionToken: humanA.sessionToken, mode: 'INVALID_MODE' }),
      });
      expect(badMode.status).toBe(400);

      const createdRes = await fetch(`${app.base}/api/pvp/rooms`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionToken: humanA.sessionToken, mode: 'HUMAN_VS_AGENT' }),
      });
      expect(createdRes.status).toBe(201);
      const created = await createdRes.json() as { roomId: string; inviteCode: string; mode: string; pairingCode: string; pairingExpiresAt: number };
      expect(created.mode).toBe('HUMAN_VS_AGENT');
      expect(created.pairingCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(created.pairingExpiresAt).toBeGreaterThan(Date.now());

      const lookupRes = await fetch(`${app.base}/api/pvp/rooms/${created.inviteCode}`, {
        headers: { authorization: `Bearer ${agent1.sessionToken}` },
      });
      const lookup = await lookupRes.json() as Record<string, unknown>;
      expect(lookup).toMatchObject({ roomId: created.roomId, mode: 'HUMAN_VS_AGENT', phase: 'WAITING_FOR_PLAYER' });
      expect(lookup).not.toHaveProperty('pairingCode');

      const roomA = await app.clientA.joinById(created.roomId, { sessionToken: humanA.sessionToken, inviteCode: created.inviteCode }, PvPRoomState);
      roomA.onMessage('*', () => {});

      // Second human cannot take Seat B
      await expect(app.clientB.joinById(created.roomId, { sessionToken: humanB.sessionToken, inviteCode: created.inviteCode }, PvPRoomState)).rejects.toThrow();

      // Invalid pairing code rejected
      await expect(app.clientB.joinById(created.roomId, { sessionToken: agent1.sessionToken, inviteCode: created.inviteCode, pairingCode: 'WRONG1' }, PvPRoomState)).rejects.toThrow();

      // Non-owner cannot regenerate pairing code
      const forbiddenRegen = await fetch(`${app.base}/api/pvp/rooms/${created.inviteCode}/pairing/regenerate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${humanB.sessionToken}` },
      });
      expect(forbiddenRegen.status).toBe(403);

      // Owner regenerates pairing code
      const regenRes = await fetch(`${app.base}/api/pvp/rooms/${created.inviteCode}/pairing/regenerate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${humanA.sessionToken}` },
      });
      expect(regenRes.status).toBe(200);
      const regen = await regenRes.json() as { inviteCode: string; pairingCode: string; pairingExpiresAt: number };
      expect(regen.pairingCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

      // Old pairing code is now invalid
      await expect(app.clientB.joinById(created.roomId, { sessionToken: agent1.sessionToken, inviteCode: created.inviteCode, pairingCode: created.pairingCode }, PvPRoomState)).rejects.toThrow();

      // New pairing code works for mcp-agent on Seat B
      const roomB = await app.clientB.joinById(created.roomId, { sessionToken: agent1.sessionToken, inviteCode: created.inviteCode, pairingCode: regen.pairingCode }, PvPRoomState);
      roomB.onMessage('*', () => {});
      await until(() => roomB.state.roomPhase === 'CHARACTER_SELECTION' ? true : null, 'character selection');
      await until(() => roomA.state.pairingConsumed ? true : null, 'roomA pairing consumed');
      expect(roomA.state.pairingConsumed).toBe(true);
      expect(roomA.state.seats.get('B')?.reservedActorType).toBe('mcp-agent');

      // Cannot regenerate once Seat B is bound
      const conflictRegen = await fetch(`${app.base}/api/pvp/rooms/${created.inviteCode}/pairing/regenerate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${humanA.sessionToken}` },
      });
      expect(conflictRegen.status).toBe(409);

      // Another agent cannot reuse consumed pairing code
      await expect(new Client(app.base.replace('http://', 'ws://')).joinById(created.roomId, { sessionToken: agent2.sessionToken, inviteCode: created.inviteCode, pairingCode: regen.pairingCode }, PvPRoomState)).rejects.toThrow();

      // Match starts with 180s turn duration
      const initA = message<any>(roomA, 'matchInit');
      const readyPhase = message<any>(roomA, 'lobbyState', (v) => v.phase === 'WAITING_FOR_READY');
      roomA.send('selectClasses', ['knight', 'archer', 'mage']);
      roomB.send('selectClasses', ['cleric', 'knight', 'archer']);
      await readyPhase;
      roomA.send('setReady', true);
      roomB.send('setReady', true);
      const started = await initA;
      expect(started.state.mode).toBe('HUMAN_VS_AGENT');
      expect(started.state.turnDurationMs).toBe(180_000);

      // Room creation limit (PVP_MAX_ROOMS = 2)
      const second = await fetch(`${app.base}/api/pvp/rooms`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionToken: humanA.sessionToken }),
      });
      expect(second.status).toBe(201);
      const third = await fetch(`${app.base}/api/pvp/rooms`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionToken: humanA.sessionToken }),
      });
      expect(third.status).toBe(429);
    } finally {
      if (prevMaxRooms === undefined) delete process.env.PVP_MAX_ROOMS;
      else process.env.PVP_MAX_ROOMS = prevMaxRooms;
    }
  }, 20000);

  it('supports AGENT_VS_AGENT dual pairing codes and spectator mode', async () => {
    const app = await start();
    const owner = await (await fetch(`${app.base}/api/pvp/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'SpectatorHost' }),
    })).json() as { sessionToken: string };

    const agent1 = await (await fetch(`${app.base}/api/pvp/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'ClaudeBot', actorType: 'mcp-agent' }),
    })).json() as { sessionToken: string };

    const agent2 = await (await fetch(`${app.base}/api/pvp/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'GeminiBot', actorType: 'mcp-agent' }),
    })).json() as { sessionToken: string };

    // Create AGENT_VS_AGENT room
    const createRes = await fetch(`${app.base}/api/pvp/rooms`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionToken: owner.sessionToken, mode: 'AGENT_VS_AGENT' }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json() as {
      roomId: string;
      inviteCode: string;
      pairingCodeA: string;
      pairingCodeB: string;
      pairingExpiresAt: number;
    };
    expect(created.pairingCodeA).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(created.pairingCodeB).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(created.pairingCodeA).not.toBe(created.pairingCodeB);

    // Host joins as spectator
    const spectatorRoom = await app.clientA.joinById(created.roomId, {
      sessionToken: owner.sessionToken,
      inviteCode: created.inviteCode,
    }, PvPRoomState);
    expect(spectatorRoom.state.seats.get('A')?.actorId).toBeFalsy();
    expect(spectatorRoom.state.seats.get('B')?.actorId).toBeFalsy();

    // Agent 1 joins with pairingCodeA
    const client1 = new Client(app.base.replace('http://', 'ws://'));
    const room1 = await client1.joinById(created.roomId, {
      sessionToken: agent1.sessionToken,
      inviteCode: created.inviteCode,
      pairingCode: created.pairingCodeA,
    }, PvPRoomState);
    const seatMsg1 = await message<{ seat: string }>(room1, 'assignedSeat');
    expect(seatMsg1.seat).toBe('A');

    // Agent 2 joins with pairingCodeB
    const client2 = new Client(app.base.replace('http://', 'ws://'));
    const room2 = await client2.joinById(created.roomId, {
      sessionToken: agent2.sessionToken,
      inviteCode: created.inviteCode,
      pairingCode: created.pairingCodeB,
    }, PvPRoomState);
    const seatMsg2 = await message<{ seat: string }>(room2, 'assignedSeat');
    expect(seatMsg2.seat).toBe('B');

    // Room transitions to CHARACTER_SELECTION
    await until(() => spectatorRoom.state.roomPhase === 'CHARACTER_SELECTION' ? true : null, 'character selection');

    // Both agents draft & ready
    const initSpec = message<any>(spectatorRoom, 'matchInit');
    const init1 = message<any>(room1, 'matchInit');
    const init2 = message<any>(room2, 'matchInit');

    room1.send('selectClasses', ['knight', 'archer', 'mage']);
    room2.send('selectClasses', ['cleric', 'knight', 'archer']);
    await until(() => spectatorRoom.state.roomPhase === 'WAITING_FOR_READY' ? true : null, 'waiting for ready');

    room1.send('setReady', true);
    room2.send('setReady', true);

    const [startedSpec, started1, started2] = await Promise.all([initSpec, init1, init2]);
    expect(startedSpec.mySeat).toBe('spectator');
    expect(startedSpec.legalActions).toBeNull();
    expect(startedSpec.state.mode).toBe('AGENT_VS_AGENT');
    expect(started1.mySeat).toBe('A');
    expect(started2.mySeat).toBe('B');

    // Spectator disconnect does NOT pause the match
    spectatorRoom.leave();
    await new Promise((r) => setTimeout(r, 100));
    expect(room1.state.pausedRemainingTurnMs).toBe(0);
    expect(room1.state.roomPhase).toBe('IN_PROGRESS');
  });
});
