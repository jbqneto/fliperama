import { envAlias } from '../config/envAlias.js';
import '../config/env.js';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { PVP_INVITE_CODE_LENGTH, PVP_PAIRING_CODE_LENGTH } from '../../../src/config/gameConfig.js';
import type { PvPMatchMode } from '../../../src/shared/pvpTypes.js';

export type SessionActorType = 'human' | 'mcp-agent';
export interface SessionIdentity { actorId: string; displayName: string; actorType: SessionActorType; issuedAt: number; expiresAt: number }
export interface InviteRoom { roomId: string; phase: string; playersCount: number; mode?: PvPMatchMode }
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function resolveSessionSecret(secret?: string): string {
  if (secret) return secret;
  const configuredSecret = envAlias('RUNE_TACTICS_PVP_SESSION_SECRET', 'PVP_SESSION_SECRET');
  if (configuredSecret) return configuredSecret;
  // No fallback: a known default secret would let anyone forge session tokens.
  throw new Error('[SessionTokenService] PVP_SESSION_SECRET must be configured (set it in .env or the host environment).');
}

export class SessionTokenService {
  private readonly secret: string;
  private readonly roomsByInvite = new Map<string, InviteRoom>();
  constructor(secret?: string) { this.secret = resolveSessionSecret(secret); }

  createSession(displayName?: unknown, actorType?: unknown, now = Date.now()): { sessionToken: string; actorId: string; displayName: string; actorType: SessionActorType; expiresAt: number } {
    if (actorType !== undefined && actorType !== 'human' && actorType !== 'mcp-agent') throw new Error('Invalid actorType');
    const safeName = typeof displayName === 'string' ? displayName.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 48) : '';
    const identity: SessionIdentity = { actorId: randomUUID(), displayName: safeName.length >= 2 ? safeName : 'Commander', actorType: actorType ?? 'human', issuedAt: now, expiresAt: now + SESSION_TTL_MS };
    const payload = Buffer.from(JSON.stringify(identity)).toString('base64url');
    return { sessionToken: `${payload}.${this.sign(payload)}`, actorId: identity.actorId, displayName: identity.displayName, actorType: identity.actorType, expiresAt: identity.expiresAt };
  }

  verifyToken(token: unknown, now = Date.now()): SessionIdentity | null {
    if (typeof token !== 'string') return null;
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra !== undefined) return null;
    const expected = Buffer.from(this.sign(payload));
    const supplied = Buffer.from(signature);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    try {
      const identity = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionIdentity;
      if (typeof identity.actorId !== 'string' || typeof identity.displayName !== 'string' || (identity.actorType !== 'human' && identity.actorType !== 'mcp-agent') || !Number.isFinite(identity.expiresAt) || identity.expiresAt <= now) return null;
      return identity;
    } catch { return null; }
  }

  generateInviteCode(): string {
    let code: string;
    do { code = `RT-${Array.from({ length: PVP_INVITE_CODE_LENGTH }, () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)]).join('')}`; } while (this.roomsByInvite.has(code));
    return code;
  }

  generatePairingCode(): string {
    return Array.from({ length: PVP_PAIRING_CODE_LENGTH }, () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)]).join('');
  }

  hashPairingCode(code: string): string {
    return createHmac('sha256', this.secret).update(`pairing:${code.trim().toUpperCase()}`).digest('hex');
  }

  verifyPairingCode(code: unknown, hash: string | null | undefined): boolean {
    if (typeof code !== 'string' || !hash) return false;
    const normalized = code.trim().toUpperCase();
    if (!normalized) return false;
    const computed = Buffer.from(this.hashPairingCode(normalized), 'utf8');
    const expected = Buffer.from(hash, 'utf8');
    return computed.length === expected.length && timingSafeEqual(computed, expected);
  }

  registerRoom(inviteCode: string, room: InviteRoom): void { this.roomsByInvite.set(this.normalizeInviteCode(inviteCode), { ...room }); }
  updateRoom(inviteCode: string, updates: Partial<InviteRoom>): void {
    const code = this.normalizeInviteCode(inviteCode); const current = this.roomsByInvite.get(code);
    if (current) this.roomsByInvite.set(code, { ...current, ...updates });
  }
  lookupRoom(inviteCode: string): InviteRoom | null { return this.roomsByInvite.get(this.normalizeInviteCode(inviteCode)) ?? null; }
  removeRoom(inviteCode: string): void { this.roomsByInvite.delete(this.normalizeInviteCode(inviteCode)); }
  private normalizeInviteCode(code: string): string { return code.trim().toUpperCase(); }
  private sign(payload: string): string { return createHmac('sha256', this.secret).update(payload).digest('base64url'); }
}

// Lazy: a module-level instance would throw at import time when the secret is not configured.
let defaultSessionTokens: SessionTokenService | undefined;
export function getSessionTokens(): SessionTokenService {
  defaultSessionTokens ??= new SessionTokenService();
  return defaultSessionTokens;
}
