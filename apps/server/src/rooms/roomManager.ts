import crypto from 'node:crypto';
import {
  DEFAULT_ROOM_CONFIG,
  LinqGameEngine,
  addPlayer,
  beginWordRound1,
  confirmRoleSeen,
  getClientView,
  getHumanPlayerIds,
  removePlayer,
  reorderTable,
  restartGame,
  selectMissionConstraint,
  setReadyToVote,
  startGame,
  startNextInPersonRound,
  startNextRound,
  submitClue,
  submitVote,
  updateConfig,
  type ActionResponse,
  type AvatarId,
  type ClientView,
  type DeviceRole,
  type JoinRoomResponseData,
  type LinqGameState,
  type Locale,
  type RoomConfig,
} from '@linq/shared';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface SessionEntry {
  sessionToken: string;
  roomCode: string;
  playerId: string | null;
  deviceRole: DeviceRole;
  isHost?: boolean;
  socketId: string | null;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface RoomRecord {
  code: string;
  state: LinqGameState;
  sessionTokens: Set<string>;
  lastActivityAt: number;
}

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const bytes = crypto.randomBytes(4);
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += ROOM_CODE_ALPHABET[bytes[i]! % ROOM_CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  throw new Error('Failed to generate unique room code');
}

function generateToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

function generatePlayerId(): string {
  return `p_${crypto.randomBytes(6).toString('hex')}`;
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly sessions = new Map<string, SessionEntry>();
  private readonly socketToToken = new Map<string, string>();
  private readonly ttlMs: number;

  constructor(ttlMs: number = DEFAULT_ROOM_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  private touch(room: RoomRecord, nowMs = Date.now()): void {
    room.lastActivityAt = nowMs;
  }

  private refreshCenterScreenFlag(room: RoomRecord): void {
    let hasConnectedDisplay = false;
    for (const token of room.sessionTokens) {
      const s = this.sessions.get(token);
      if (s && s.deviceRole === 'TABLE_DISPLAY' && s.connected) {
        hasConnectedDisplay = true;
        break;
      }
    }
    room.state.hasCenterScreen = hasConnectedDisplay;
  }

  private ensureHostAssigned(room: RoomRecord): void {
    const humans = getHumanPlayerIds(room.state);
    if (humans.length === 0) return;

    const currentHostId = humans.find((id) => room.state.players[id]?.isHost);
    if (currentHostId) return;

    // Prefer a currently connected human player
    const nextHostId =
      humans.find((id) => room.state.players[id]?.connected) ?? humans[0]!;
    for (const id of humans) {
      room.state.players[id]!.isHost = id === nextHostId;
    }
    for (const token of room.sessionTokens) {
      const s = this.sessions.get(token);
      if (!s || s.deviceRole === 'TABLE_DISPLAY') continue;
      s.deviceRole = s.playerId === nextHostId ? 'HOST_PLAYER' : 'PLAYER';
    }
  }

  getRoom(roomCode: string): RoomRecord | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  getSessionBySocket(socketId: string): SessionEntry | undefined {
    const token = this.socketToToken.get(socketId);
    if (!token) return undefined;
    return this.sessions.get(token);
  }

  getRoomSockets(roomCode: string): Array<{ socketId: string; view: ClientView }> {
    const room = this.getRoom(roomCode);
    if (!room) return [];
    const results: Array<{ socketId: string; view: ClientView }> = [];
    for (const token of room.sessionTokens) {
      const session = this.sessions.get(token);
      if (!session || !session.connected || !session.socketId) continue;
      const view = this.getViewForSession(session);
      if (view) {
        results.push({ socketId: session.socketId, view });
      }
    }
    return results;
  }

  private isSessionHost(session: SessionEntry): boolean {
    return session.deviceRole === 'HOST_PLAYER' || Boolean(session.isHost);
  }

  getViewForSession(session: SessionEntry): ClientView | null {
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    if (session.deviceRole === 'TABLE_DISPLAY' || !session.playerId) {
      return LinqGameEngine.getClientView(room.state, {
        kind: 'TABLE_DISPLAY',
        isHost: Boolean(session.isHost),
      });
    }
    return getClientView(room.state, { kind: 'PLAYER', playerId: session.playerId });
  }

  createRoom(
    socketId: string,
    payload: { name?: string; avatar?: AvatarId; locale: Locale; role?: 'HOST_PLAYER' | 'TABLE_DISPLAY' }
  ): ActionResponse<JoinRoomResponseData> {
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const config: RoomConfig = {
      ...DEFAULT_ROOM_CONFIG,
      locale: payload.locale,
    };
    const initial = LinqGameEngine.createInitialState(code, config);
    const sessionToken = generateToken();

    if (payload.role === 'TABLE_DISPLAY') {
      initial.hasCenterScreen = true;
      const session: SessionEntry = {
        sessionToken,
        roomCode: code,
        playerId: null,
        deviceRole: 'TABLE_DISPLAY',
        isHost: true,
        socketId,
        connected: true,
        disconnectedAt: null,
      };
      const room: RoomRecord = {
        code,
        state: initial,
        sessionTokens: new Set([sessionToken]),
        lastActivityAt: Date.now(),
      };
      this.rooms.set(code, room);
      this.sessions.set(sessionToken, session);
      this.socketToToken.set(socketId, sessionToken);
      return {
        ok: true,
        data: {
          roomCode: code,
          sessionToken,
          playerId: null,
          deviceRole: 'TABLE_DISPLAY',
        },
      };
    }

    const playerId = generatePlayerId();
    const added = addPlayer(initial, {
      id: playerId,
      name: payload.name ?? 'Host',
      avatar: payload.avatar ?? 'amber_fox',
      isHost: true,
    });
    if (!added.ok) {
      return { ok: false, error: added.error };
    }

    const session: SessionEntry = {
      sessionToken,
      roomCode: code,
      playerId,
      deviceRole: 'HOST_PLAYER',
      isHost: true,
      socketId,
      connected: true,
      disconnectedAt: null,
    };
    const room: RoomRecord = {
      code,
      state: added.state,
      sessionTokens: new Set([sessionToken]),
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.sessions.set(sessionToken, session);
    this.socketToToken.set(socketId, sessionToken);

    return {
      ok: true,
      data: {
        roomCode: code,
        sessionToken,
        playerId,
        deviceRole: 'HOST_PLAYER',
      },
    };
  }

  joinRoom(
    socketId: string,
    payload: {
      roomCode: string;
      name?: string;
      avatar?: AvatarId;
      role: 'PLAYER' | 'TABLE_DISPLAY';
      sessionToken?: string;
    }
  ): ActionResponse<JoinRoomResponseData> {
    const code = payload.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }

    // Attempt transparent reconnect if a matching sessionToken was supplied
    if (payload.sessionToken) {
      const reconnect = this.reconnectSession(socketId, {
        roomCode: code,
        sessionToken: payload.sessionToken,
      });
      if (reconnect.ok) return reconnect;
    }

    if (payload.role === 'TABLE_DISPLAY') {
      const sessionToken = generateToken();
      const session: SessionEntry = {
        sessionToken,
        roomCode: code,
        playerId: null,
        deviceRole: 'TABLE_DISPLAY',
        socketId,
        connected: true,
        disconnectedAt: null,
      };
      room.sessionTokens.add(sessionToken);
      this.sessions.set(sessionToken, session);
      this.socketToToken.set(socketId, sessionToken);
      this.refreshCenterScreenFlag(room);
      this.touch(room);
      return {
        ok: true,
        data: {
          roomCode: code,
          sessionToken,
          playerId: null,
          deviceRole: 'TABLE_DISPLAY',
        },
      };
    }

    const playerId = generatePlayerId();
    const added = addPlayer(room.state, {
      id: playerId,
      name: payload.name ?? '',
      avatar: payload.avatar ?? 'cyan_owl',
      isHost: false,
    });
    if (!added.ok) {
      return { ok: false, error: added.error };
    }

    room.state = added.state;
    const sessionToken = generateToken();
    const session: SessionEntry = {
      sessionToken,
      roomCode: code,
      playerId,
      deviceRole: 'PLAYER',
      socketId,
      connected: true,
      disconnectedAt: null,
    };
    room.sessionTokens.add(sessionToken);
    this.sessions.set(sessionToken, session);
    this.socketToToken.set(socketId, sessionToken);
    this.touch(room);

    return {
      ok: true,
      data: {
        roomCode: code,
        sessionToken,
        playerId,
        deviceRole: 'PLAYER',
      },
    };
  }

  reconnectSession(
    socketId: string,
    payload: { roomCode: string; sessionToken: string }
  ): ActionResponse<JoinRoomResponseData> {
    const code = payload.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }
    const session = this.sessions.get(payload.sessionToken);
    if (!session || session.roomCode !== code || !room.sessionTokens.has(session.sessionToken)) {
      return { ok: false, error: 'SESSION_INVALID' };
    }
    if (session.playerId && !room.state.players[session.playerId]) {
      return { ok: false, error: 'SESSION_INVALID' };
    }

    if (session.socketId && session.socketId !== socketId) {
      this.socketToToken.delete(session.socketId);
    }
    session.socketId = socketId;
    session.connected = true;
    session.disconnectedAt = null;
    this.socketToToken.set(socketId, session.sessionToken);

    if (session.playerId && room.state.players[session.playerId]) {
      room.state.players[session.playerId]!.connected = true;
    }
    this.refreshCenterScreenFlag(room);
    this.touch(room);

    return {
      ok: true,
      data: {
        roomCode: code,
        sessionToken: session.sessionToken,
        playerId: session.playerId,
        deviceRole: session.deviceRole,
      },
    };
  }

  disconnectSocket(socketId: string): { roomCode: string } | null {
    const token = this.socketToToken.get(socketId);
    if (!token) return null;
    this.socketToToken.delete(socketId);

    const session = this.sessions.get(token);
    if (!session) return null;
    session.socketId = null;
    session.connected = false;
    session.disconnectedAt = Date.now();

    const room = this.rooms.get(session.roomCode);
    if (!room) return null;

    if (session.playerId && room.state.players[session.playerId]) {
      room.state.players[session.playerId]!.connected = false;
    }
    this.refreshCenterScreenFlag(room);
    this.touch(room);
    return { roomCode: room.code };
  }

  leaveRoom(socketId: string): { roomCode: string } | null {
    const session = this.getSessionBySocket(socketId);
    if (!session) return null;
    const room = this.rooms.get(session.roomCode);
    this.socketToToken.delete(socketId);
    this.sessions.delete(session.sessionToken);

    if (!room) return null;
    room.sessionTokens.delete(session.sessionToken);

    if (session.playerId) {
      if (room.state.phase === 'LOBBY') {
        const res = removePlayer(room.state, session.playerId);
        if (res.ok) room.state = res.state;
      } else if (room.state.players[session.playerId]) {
        room.state.players[session.playerId]!.connected = false;
        room.state.players[session.playerId]!.isHost = false;
      }
      this.ensureHostAssigned(room);
    }

    this.refreshCenterScreenFlag(room);
    this.touch(room);

    if (room.sessionTokens.size === 0) {
      this.rooms.delete(room.code);
    }
    return { roomCode: room.code };
  }

  private getAuthorizedContext(socketId: string): {
    room: RoomRecord;
    session: SessionEntry;
  } | null {
    const session = this.getSessionBySocket(socketId);
    if (!session) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    return { room, session };
  }

  updateConfig(socketId: string, patch: Partial<RoomConfig>): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = updateConfig(ctx.room.state, patch);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  reorderTable(socketId: string, newOrder: string[]): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = reorderTable(ctx.room.state, newOrder);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  kickPlayer(
    socketId: string,
    targetPlayerId: string
  ): ActionResponse<{ kickedSocketId: string | null }> {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    if (ctx.session.playerId === targetPlayerId) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    let kickedSocketId: string | null = null;
    let kickedToken: string | null = null;
    for (const token of ctx.room.sessionTokens) {
      const s = this.sessions.get(token);
      if (s?.playerId === targetPlayerId) {
        kickedSocketId = s.socketId;
        kickedToken = token;
        break;
      }
    }

    const res = removePlayer(ctx.room.state, targetPlayerId);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;

    if (kickedToken) {
      ctx.room.sessionTokens.delete(kickedToken);
      this.sessions.delete(kickedToken);
    }
    if (kickedSocketId) {
      this.socketToToken.delete(kickedSocketId);
    }

    this.ensureHostAssigned(ctx.room);
    this.touch(ctx.room);
    return { ok: true, data: { kickedSocketId } };
  }

  startGame(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = startGame(ctx.room.state);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  selectConstraint(socketId: string, constraintId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx || !ctx.session.playerId) return { ok: false, error: 'SESSION_INVALID' };
    const res = selectMissionConstraint(ctx.room.state, ctx.session.playerId, constraintId);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  confirmRole(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx || !ctx.session.playerId) return { ok: false, error: 'SESSION_INVALID' };
    const res = confirmRoleSeen(ctx.room.state, ctx.session.playerId);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  beginRound1(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = beginWordRound1(ctx.room.state);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  submitClue(socketId: string, word: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx || !ctx.session.playerId) return { ok: false, error: 'SESSION_INVALID' };
    const res = submitClue(ctx.room.state, ctx.session.playerId, word);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  setReady(socketId: string, ready: boolean): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx || !ctx.session.playerId) return { ok: false, error: 'SESSION_INVALID' };
    const res = setReadyToVote(ctx.room.state, ctx.session.playerId, ready);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  submitVote(socketId: string, targets: [string, string]): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx || !ctx.session.playerId) return { ok: false, error: 'SESSION_INVALID' };
    const res = submitVote(ctx.room.state, ctx.session.playerId, targets);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  nextRound(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = startNextRound(ctx.room.state);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  nextInPersonRound(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = startNextInPersonRound(ctx.room.state);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  restartGame(socketId: string): ActionResponse {
    const ctx = this.getAuthorizedContext(socketId);
    if (!ctx) return { ok: false, error: 'SESSION_INVALID' };
    if (!this.isSessionHost(ctx.session)) return { ok: false, error: 'NOT_HOST' };
    const res = restartGame(ctx.room.state);
    if (!res.ok) return { ok: false, error: res.error };
    ctx.room.state = res.state;
    this.touch(ctx.room);
    return { ok: true };
  }

  cleanupExpiredRooms(nowMs: number = Date.now()): number {
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      if (nowMs - room.lastActivityAt > this.ttlMs) {
        for (const token of room.sessionTokens) {
          const s = this.sessions.get(token);
          if (s?.socketId) this.socketToToken.delete(s.socketId);
          this.sessions.delete(token);
        }
        this.rooms.delete(code);
        removed += 1;
      }
    }
    return removed;
  }

  transferOfflineHosts(nowMs: number = Date.now(), graceMs: number = 30_000): string[] {
    const updatedRooms: string[] = [];
    for (const [code, room] of this.rooms.entries()) {
      const humans = getHumanPlayerIds(room.state);
      if (humans.length < 2) continue;

      let hostSession: SessionEntry | undefined;
      let hasConnectedOther = false;
      for (const token of room.sessionTokens) {
        const s = this.sessions.get(token);
        if (!s || s.deviceRole === 'TABLE_DISPLAY' || !s.playerId) continue;
        if (s.deviceRole === 'HOST_PLAYER') {
          hostSession = s;
        } else if (s.connected) {
          hasConnectedOther = true;
        }
      }

      if (
        hostSession &&
        !hostSession.connected &&
        hostSession.disconnectedAt !== null &&
        nowMs - hostSession.disconnectedAt >= graceMs &&
        hasConnectedOther
      ) {
        if (hostSession.playerId && room.state.players[hostSession.playerId]) {
          room.state.players[hostSession.playerId]!.isHost = false;
        }
        hostSession.deviceRole = 'PLAYER';
        this.ensureHostAssigned(room);
        this.touch(room, nowMs);
        updatedRooms.push(code);
      }
    }
    return updatedRooms;
  }

  getActiveRoomCount(): number {
    return this.rooms.size;
  }
}
