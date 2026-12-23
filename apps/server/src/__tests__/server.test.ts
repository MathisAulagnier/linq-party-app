import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ClientView,
  PlayerClientView,
  ServerToClientEvents,
} from '@linq/shared';
import { createAppServer } from '../createAppServer.js';

type TypedClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function waitForState(socket: TypedClient, predicate: (v: ClientView) => boolean): Promise<ClientView> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for room:state')), 4000);
    const handler = (view: ClientView) => {
      if (predicate(view)) {
        clearTimeout(timer);
        socket.off('room:state', handler);
        resolve(view);
      }
    };
    socket.on('room:state', handler);
  });
}

describe('apps/server integration', () => {
  let server: ReturnType<typeof createAppServer>;
  let url = '';
  const clients: TypedClient[] = [];

  beforeEach(async () => {
    server = createAppServer({ ttlMs: 100 });
    await new Promise<void>((resolve) => {
      server.httpServer.listen(0, () => {
        const addr = server.httpServer.address();
        if (addr && typeof addr === 'object') {
          url = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    for (const c of clients) {
      c.disconnect();
    }
    clients.length = 0;
    await new Promise<void>((resolve) => server.io.close(() => resolve()));
  });

  function connectClient(): Promise<TypedClient> {
    return new Promise((resolve) => {
      const c: TypedClient = createClient(url, { transports: ['websocket'] });
      clients.push(c);
      c.on('connect', () => resolve(c));
    });
  }

  it('runs a full round with 4 players + 1 TABLE_DISPLAY, zero leaks, and reconnects via sessionToken', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const p3 = await connectClient();
    const p4 = await connectClient();
    const display = await connectClient();

    const created = await host.emitWithAck('room:create', {
      name: 'Alexia',
      avatar: 'amber_fox',
      locale: 'fr',
    });
    expect(created.ok).toBe(true);
    const roomCode = created.data!.roomCode;

    const j2 = await p2.emitWithAck('room:join', { roomCode, name: 'Lucas', avatar: 'cyan_owl', role: 'PLAYER' });
    const j3 = await p3.emitWithAck('room:join', { roomCode, name: 'Maya', avatar: 'emerald_lynx', role: 'PLAYER' });
    const j4 = await p4.emitWithAck('room:join', { roomCode, name: 'Nino', avatar: 'crimson_raven', role: 'PLAYER' });
    const jd = await display.emitWithAck('room:join', { roomCode, role: 'TABLE_DISPLAY' });
    expect(j2.ok && j3.ok && j4.ok && jd.ok).toBe(true);

    const playerSockets = [
      { socket: host, id: created.data!.playerId!, token: created.data!.sessionToken },
      { socket: p2, id: j2.data!.playerId!, token: j2.data!.sessionToken },
      { socket: p3, id: j3.data!.playerId!, token: j3.data!.sessionToken },
      { socket: p4, id: j4.data!.playerId!, token: j4.data!.sessionToken },
    ];

    const latest = new Map<string, ClientView>();
    for (const p of playerSockets) {
      p.socket.on('room:state', (v) => latest.set(p.id, v));
    }
    let displayView: ClientView | null = null;
    display.on('room:state', (v) => {
      displayView = v;
    });

    // Reorder seats in lobby
    const reordered = await host.emitWithAck('room:reorderTable', [
      created.data!.playerId!,
      j3.data!.playerId!,
      j2.data!.playerId!,
      j4.data!.playerId!,
    ]);
    expect(reordered.ok).toBe(true);

    // Start game
    const startPromises = playerSockets.map((p) => waitForState(p.socket, (v) => v.phase === 'ROLE_REVEAL'));
    const displayStart = waitForState(display, (v) => v.phase === 'ROLE_REVEAL');
    const started = await host.emitWithAck('game:start');
    expect(started.ok).toBe(true);
    await Promise.all([...startPromises, displayStart]);

    const secretWord = server.manager.getRoom(roomCode)!.state.secretWord!;
    expect(secretWord.length).toBeGreaterThan(0);

    // Verify zero leaks
    expect(displayView).not.toBeNull();
    expect(displayView!.viewerKind).toBe('TABLE_DISPLAY');
    expect(displayView!.hasCenterScreen).toBe(true);
    expect(JSON.stringify(displayView)).not.toContain(secretWord);

    const spyIds: string[] = [];
    for (const p of playerSockets) {
      const pv = latest.get(p.id) as PlayerClientView;
      if (pv.selfRole === 'SPY') {
        expect(pv.selfSecretWord).toBe(secretWord);
        spyIds.push(p.id);
      } else {
        expect(pv.selfSecretWord).toBeNull();
        expect(JSON.stringify(pv)).not.toContain(secretWord);
      }
    }
    expect(spyIds.length).toBe(2);

    // Begin word round 1
    const r1Ready = waitForState(host, (v) => v.phase === 'WORD_ROUND_1');
    const begin = await host.emitWithAck('game:beginRound1');
    expect(begin.ok).toBe(true);
    await r1Ready;

    // Submit 2 words per player
    for (let turn = 0; turn < 8; turn += 1) {
      const current = latest.get(created.data!.playerId!)!;
      const activeId = current.activePlayerId!;
      const activeClient = playerSockets.find((p) => p.id === activeId)!;
      const res = await activeClient.socket.emitWithAck('game:submitClue', `mot${turn}`);
      expect(res.ok).toBe(true);
    }

    // Mark everyone ready
    for (const p of playerSockets) {
      const res = await p.socket.emitWithAck('game:setReady', true);
      expect(res.ok).toBe(true);
    }

    // Disconnect p2 and reconnect via sessionToken during VOTING
    p2.disconnect();
    const p2Reconnected = await connectClient();
    const reconnectState = waitForState(p2Reconnected, (v) => v.phase === 'VOTING');
    const recRes = await p2Reconnected.emitWithAck('room:reconnect', {
      roomCode,
      sessionToken: j2.data!.sessionToken,
    });
    expect(recRes.ok).toBe(true);
    expect(recRes.data!.playerId).toBe(j2.data!.playerId);
    await reconnectState;
    p2Reconnected.on('room:state', (v) => latest.set(j2.data!.playerId!, v));
    playerSockets[1]!.socket = p2Reconnected;

    // Everyone votes (spies find each other, innocents miss)
    const [s1, s2] = spyIds as [string, string];
    const innocents = playerSockets.map((p) => p.id).filter((id) => id !== s1 && id !== s2);
    const resultPromise = waitForState(display, (v) => v.phase === 'ROUND_RESULTS');

    for (const p of playerSockets) {
      const targets: [string, string] =
        p.id === s1
          ? [s1, s2]
          : p.id === s2
            ? [s2, s1]
            : p.id === innocents[0]
              ? [s1, innocents[1]!]
              : [s2, innocents[0]!];
      const vRes = await p.socket.emitWithAck('game:submitVote', targets);
      expect(vRes.ok).toBe(true);
    }

    const resultView = await resultPromise;
    expect(resultView.lastRoundResult?.spiesMatched).toBe(true);
    expect(resultView.lastRoundResult?.secretWord).toBe(secretWord);
    expect(resultView.players[s1]?.score).toBe(2);
    expect(resultView.players[s2]?.score).toBe(2);
  });

  it('transfers host automatically when host leaves and cleans up expired rooms', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const created = await host.emitWithAck('room:create', {
      name: 'Host',
      avatar: 'amber_fox',
      locale: 'en',
    });
    const roomCode = created.data!.roomCode;
    await p2.emitWithAck('room:join', { roomCode, name: 'Next', avatar: 'cyan_owl', role: 'PLAYER' });

    const transferred = waitForState(p2, (v) => (v as PlayerClientView).isHost === true);
    await host.emitWithAck('room:leave');
    await transferred;

    // TTL cleanup
    await new Promise((r) => setTimeout(r, 150));
    expect(server.manager.cleanupExpiredRooms()).toBe(1);
    expect(server.manager.getActiveRoomCount()).toBe(0);
  });

  it('transfers host after grace period when host disconnects without leaving', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const created = await host.emitWithAck('room:create', {
      name: 'Host',
      avatar: 'amber_fox',
      locale: 'fr',
    });
    const roomCode = created.data!.roomCode;
    const j2 = await p2.emitWithAck('room:join', {
      roomCode,
      name: 'Backup',
      avatar: 'cyan_owl',
      role: 'PLAYER',
    });
    expect(j2.ok).toBe(true);

    const disconnected = waitForState(p2, (v) => v.players[created.data!.playerId!]?.connected === false);
    host.disconnect();
    await disconnected;

    // Not yet past grace period
    expect(server.manager.transferOfflineHosts(Date.now(), 60_000)).toEqual([]);
    // Past grace period
    expect(server.manager.transferOfflineHosts(Date.now() + 65_000, 30_000)).toEqual([roomCode]);
    expect(server.manager.getRoom(roomCode)!.state.players[j2.data!.playerId!]?.isHost).toBe(true);
    expect(server.manager.getRoom(roomCode)!.state.players[created.data!.playerId!]?.isHost).toBe(false);
  });
});
