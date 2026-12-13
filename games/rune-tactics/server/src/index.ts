import { envAlias } from './config/envAlias.js';
import './config/env.js';
import express from 'express';
import { matchMaker, Server, WebSocketTransport } from 'colyseus';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PVP_PAIRING_TTL_MS } from '../../src/config/gameConfig.js';
import type { PvPMatchMode } from '../../src/shared/pvpTypes.js';
import { MatchService } from '../../src/game/pvp/MatchService.js';
import { SessionTokenService } from './auth/SessionTokenService.js';
import { configurePvPRoom, createPrivatePvPRoom, PairingError, PvPRoom } from './rooms/PvPRoom.js';
import { originPolicyFromEnv } from './http/originPolicy.js';
import { RuneTacticsMcpServer, getTacticalGuide } from './mcp/RuneTacticsMcpServer.js';

export { getTacticalGuide };

export function createGameServer(options: { tokens?: SessionTokenService; matches?: MatchService } = {}) {
  const tokens = options.tokens ?? new SessionTokenService();
  const matches = options.matches ?? new MatchService();
  configurePvPRoom({ tokens, matches });
  const isOriginAllowed = originPolicyFromEnv();
  const mcpSessions = new Map<string, { server: RuneTacticsMcpServer; transport: StreamableHTTPServerTransport; lastSeenAt: number }>();
  const maxRooms = Number(envAlias('RUNE_TACTICS_PVP_MAX_ROOMS', 'PVP_MAX_ROOMS') ?? 50);
  const maxMcpSessions = Number(envAlias('RUNE_TACTICS_MCP_MAX_SESSIONS', 'MCP_MAX_SESSIONS') ?? 100);
  const mcpIdleTtlMs = Number(envAlias('RUNE_TACTICS_MCP_IDLE_TTL_MS', 'MCP_IDLE_TTL_MS') ?? 30 * 60 * 1000);
  const cleanupIdleMcpSessions = () => {
    if (!Number.isFinite(mcpIdleTtlMs) || mcpIdleTtlMs <= 0) return;
    const now = Date.now();
    for (const [sid, session] of mcpSessions.entries()) {
      if (now - session.lastSeenAt > mcpIdleTtlMs) {
        mcpSessions.delete(sid);
        void session.transport.close();
        void session.server.close();
      }
    }
  };
  setInterval(cleanupIdleMcpSessions, 60_000).unref();
  const gameServer = new Server({
    transport: new WebSocketTransport({
      pingInterval: 15_000,
      pingMaxRetries: 4,
      beforeUpgrade: (request) => {
        const origin = request.headers.get('origin');
        const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? undefined;
        return origin && !isOriginAllowed(origin, host) ? new Response(null, { status: 403 }) : undefined;
      },
    }),
    express: (app) => {
      app.set('trust proxy', true);
      app.use(express.json({ limit: '16kb' }));
      app.use((req, res, next) => {
        const origin = req.header('origin');
        const host = req.header('x-forwarded-host') ?? req.header('host');
        if (origin && !isOriginAllowed(origin, host)) { res.sendStatus(403); return; }
        if (origin) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Vary', 'Origin');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Session-Id');
          res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        }
        if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
        next();
      });
      app.get('/healthz', (_req, res) => res.json({ ok: true, activeRooms: PvPRoom.roomIndex.size, mcpSessions: mcpSessions.size }));
      app.get(['/agent-guide.md', '/instructions.md', '/AGENT_INSTRUCTIONS.md', '/rules.md', '/rules'], (_req, res) => {
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.send(getTacticalGuide());
      });
      app.post('/api/pvp/session', (req, res) => {
        if (req.body?.actorType !== undefined && req.body.actorType !== 'human' && req.body.actorType !== 'mcp-agent') { res.status(400).json({ error: 'Invalid actorType' }); return; }
        res.status(201).json(tokens.createSession(req.body?.displayName, req.body?.actorType));
      });
      app.post('/api/pvp/rooms', async (req, res) => {
        const identity = tokens.verifyToken(req.body?.sessionToken);
        if (!identity) { res.status(401).json({ error: 'Invalid or expired session token' }); return; }
        const rawMode = req.body?.mode;
        const mode: PvPMatchMode = rawMode === undefined ? 'HUMAN_VS_HUMAN' : rawMode;
        if (mode !== 'HUMAN_VS_HUMAN' && mode !== 'HUMAN_VS_AGENT' && mode !== 'AGENT_VS_AGENT') { res.status(400).json({ error: 'Invalid mode' }); return; }
        if (Number.isFinite(maxRooms) && maxRooms > 0 && PvPRoom.roomIndex.size >= maxRooms) { res.status(429).json({ error: 'Maximum active rooms reached' }); return; }
        try {
          const inviteCode = tokens.generateInviteCode();
          if (mode === 'AGENT_VS_AGENT') {
            const pairingCodeA = tokens.generatePairingCode();
            const pairingCodeB = tokens.generatePairingCode();
            const pairingCodeHashA = tokens.hashPairingCode(pairingCodeA);
            const pairingCodeHashB = tokens.hashPairingCode(pairingCodeB);
            const pairingExpiresAt = Date.now() + PVP_PAIRING_TTL_MS;
            const { roomId } = await createPrivatePvPRoom({ inviteCode, mode, ownerActorId: identity.actorId, pairingCodeHashA, pairingCodeHashB, pairingExpiresAt });
            tokens.registerRoom(inviteCode, { roomId, phase: 'WAITING_FOR_PLAYER', playersCount: 0, mode });
            res.status(201).json({ roomId, inviteCode, mode, pairingCodeA, pairingCodeB, pairingExpiresAt });
            return;
          }
          if (mode === 'HUMAN_VS_AGENT') {
            const pairingCode = tokens.generatePairingCode();
            const pairingCodeHash = tokens.hashPairingCode(pairingCode);
            const pairingExpiresAt = Date.now() + PVP_PAIRING_TTL_MS;
            const { roomId } = await createPrivatePvPRoom({ inviteCode, mode, ownerActorId: identity.actorId, pairingCodeHash, pairingExpiresAt });
            tokens.registerRoom(inviteCode, { roomId, phase: 'WAITING_FOR_PLAYER', playersCount: 0, mode });
            res.status(201).json({ roomId, inviteCode, mode, pairingCode, pairingExpiresAt });
            return;
          }
          const { roomId } = await createPrivatePvPRoom({ inviteCode, mode });
          tokens.registerRoom(inviteCode, { roomId, phase: 'WAITING_FOR_PLAYER', playersCount: 0, mode });
          res.status(201).json({ roomId, inviteCode, mode });
        } catch (error) {
          res.status(500).json({ error: error instanceof Error ? error.message : 'Could not create room' });
        }
      });
      app.get('/api/pvp/rooms/:inviteCode', (req, res) => {
        const authorization = req.header('authorization') ?? '';
        const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? req.query.sessionToken;
        if (!tokens.verifyToken(token)) { res.status(401).json({ error: 'Invalid or expired session token' }); return; }
        const room = tokens.lookupRoom(req.params.inviteCode);
        if (!room) { res.status(404).json({ error: 'Room not found' }); return; }
        res.json({ roomId: room.roomId, inviteCode: req.params.inviteCode.toUpperCase(), phase: room.phase, playersCount: room.playersCount, mode: room.mode ?? 'HUMAN_VS_HUMAN' });
      });
      app.post('/api/pvp/rooms/:inviteCode/pairing/regenerate', (req, res) => {
        const authorization = req.header('authorization') ?? '';
        const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? req.body?.sessionToken;
        const identity = tokens.verifyToken(token);
        if (!identity) { res.status(401).json({ error: 'Invalid or expired session token' }); return; }
        const indexed = tokens.lookupRoom(req.params.inviteCode);
        if (!indexed) { res.status(404).json({ error: 'Room not found' }); return; }
        const room = matchMaker.getLocalRoomById(indexed.roomId) as PvPRoom | undefined;
        if (!room) { res.status(404).json({ error: 'Room not found' }); return; }
        try {
          const result = room.regeneratePairing(identity.actorId, req.body?.targetSeat);
          res.json({ inviteCode: room.state.inviteCode, ...result });
        } catch (error) {
          if (error instanceof PairingError) { res.status(error.statusCode).json({ error: error.message }); return; }
          res.status(500).json({ error: error instanceof Error ? error.message : 'Could not regenerate pairing code' });
        }
      });
      app.all('/mcp', async (req, res) => {
        cleanupIdleMcpSessions();
        const sessionId = req.header('mcp-session-id');
        if (req.method === 'POST') {
          if (sessionId) {
            const session = mcpSessions.get(sessionId);
            if (!session) {
              res.status(404).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null });
              return;
            }
            session.lastSeenAt = Date.now();
            await session.transport.handleRequest(req, res, req.body);
            return;
          }
          if (!isInitializeRequest(req.body)) {
            res.status(400).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Bad Request: No valid session ID provided' }, id: null });
            return;
          }
          if (Number.isFinite(maxMcpSessions) && maxMcpSessions > 0 && mcpSessions.size >= maxMcpSessions) {
            res.status(429).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Maximum MCP sessions reached' }, id: null });
            return;
          }
          const addr = gameServer.transport.server?.address();
          const boundPort = typeof addr === 'object' && addr ? addr.port : (req.socket.localPort || Number(envAlias('RUNE_TACTICS_PORT', 'PORT') ?? 2567));
          const localBaseUrl = `http://127.0.0.1:${boundPort}`;
          const mcpServer = new RuneTacticsMcpServer({ matches, defaultServerUrl: localBaseUrl, allowCustomServerUrl: false });
          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (sid) => {
              mcpSessions.set(sid, { server: mcpServer, transport, lastSeenAt: Date.now() });
            },
            onsessionclosed: (sid) => {
              const entry = mcpSessions.get(sid);
              if (entry) {
                mcpSessions.delete(sid);
                void entry.server.close();
              }
            },
          });
          transport.onclose = () => {
            if (transport.sessionId) mcpSessions.delete(transport.sessionId);
          };
          await mcpServer.connect(transport);
          await transport.handleRequest(req, res, req.body);
          return;
        }
        if (req.method === 'GET' || req.method === 'DELETE') {
          if (!sessionId) {
            res.status(400).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Bad Request: Missing Mcp-Session-Id header' }, id: null });
            return;
          }
          const session = mcpSessions.get(sessionId);
          if (!session) {
            res.status(404).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null });
            return;
          }
          session.lastSeenAt = Date.now();
          await session.transport.handleRequest(req, res);
          return;
        }
        res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
      });
      const frontendDist =
        envAlias('RUNE_TACTICS_FRONTEND_DIST', 'FRONTEND_DIST') ??
        (existsSync(resolve(process.cwd(), 'dist', 'index.html'))
          ? resolve(process.cwd(), 'dist')
          : resolve(process.cwd(), '../dist'));
      if (existsSync(resolve(frontendDist, 'index.html'))) {
        const staticFiles = express.static(frontendDist, { index: false });
        app.use((req, res, next) => {
          if (req.path.startsWith('/api/') || req.path === '/healthz' || req.path.endsWith('.md') || req.path === '/mcp' || req.path.startsWith('/mcp/') || req.path.startsWith('/matchmake') || req.path.startsWith('/colyseus')) { next(); return; }
          staticFiles(req, res, next);
        });
        app.get('*', (req, res, next) => {
          if (req.path === '/api' || req.path.startsWith('/api/') || req.path === '/healthz' || req.path.endsWith('.md') || req.path === '/mcp' || req.path.startsWith('/mcp/') || req.path.startsWith('/matchmake') || req.path.startsWith('/colyseus') || !req.accepts('html')) { next(); return; }
          res.sendFile(resolve(frontendDist, 'index.html'));
        });
      }
    },
  });
  gameServer.define('pvp_room', PvPRoom);
  return { server: gameServer, tokens, matches };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const { server } = createGameServer();
  const port = Number(envAlias('RUNE_TACTICS_PORT', 'PORT') ?? 2567);
  void server.listen(port, '0.0.0.0').then(() => console.log(`Rune Tactics PvP server listening on ${port}`));
}
