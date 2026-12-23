import type { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@linq/shared';
import type { RoomManager } from '../rooms/roomManager.js';

export type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;

function broadcastRoomState(io: TypedIO, manager: RoomManager, roomCode: string): void {
  const entries = manager.getRoomSockets(roomCode);
  for (const { socketId, view } of entries) {
    io.to(socketId).emit('room:state', view);
  }
}

function emitSoundToDisplayOrRoom(
  io: TypedIO,
  roomCode: string,
  cue: 'round_start' | 'clue_submitted' | 'voting_open' | 'reveal' | 'game_over'
): void {
  io.to(roomCode).emit('game:sound', cue);
}

export function registerSocketHandlers(io: TypedIO, manager: RoomManager): void {
  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      const res = manager.createRoom(socket.id, payload);
      if (res.ok && res.data) {
        void socket.join(res.data.roomCode);
        broadcastRoomState(io, manager, res.data.roomCode);
      }
      ack(res);
    });

    socket.on('room:join', (payload, ack) => {
      const res = manager.joinRoom(socket.id, payload);
      if (res.ok && res.data) {
        void socket.join(res.data.roomCode);
        broadcastRoomState(io, manager, res.data.roomCode);
      }
      ack(res);
    });

    socket.on('room:reconnect', (payload, ack) => {
      const res = manager.reconnectSession(socket.id, payload);
      if (res.ok && res.data) {
        void socket.join(res.data.roomCode);
        broadcastRoomState(io, manager, res.data.roomCode);
      }
      ack(res);
    });

    socket.on('room:leave', (ack) => {
      const info = manager.leaveRoom(socket.id);
      if (info) {
        void socket.leave(info.roomCode);
        broadcastRoomState(io, manager, info.roomCode);
      }
      ack?.({ ok: true });
    });

    socket.on('room:updateConfig', (patch, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.updateConfig(socket.id, patch);
      if (res.ok && session) broadcastRoomState(io, manager, session.roomCode);
      ack?.(res);
    });

    socket.on('room:reorderTable', (newOrder, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.reorderTable(socket.id, newOrder);
      if (res.ok && session) broadcastRoomState(io, manager, session.roomCode);
      ack?.(res);
    });

    socket.on('room:kickPlayer', (playerId, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.kickPlayer(socket.id, playerId);
      if (res.ok && session) {
        if (res.data?.kickedSocketId) {
          io.to(res.data.kickedSocketId).emit('room:kicked');
          io.sockets.sockets.get(res.data.kickedSocketId)?.leave(session.roomCode);
        }
        broadcastRoomState(io, manager, session.roomCode);
      }
      ack?.({ ok: res.ok, error: res.error });
    });

    socket.on('game:start', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.startGame(socket.id);
      if (res.ok && session) {
        broadcastRoomState(io, manager, session.roomCode);
        emitSoundToDisplayOrRoom(io, session.roomCode, 'round_start');
      }
      ack?.(res);
    });

    socket.on('game:selectConstraint', (constraintId, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.selectConstraint(socket.id, constraintId);
      if (res.ok && session) broadcastRoomState(io, manager, session.roomCode);
      ack?.(res);
    });

    socket.on('game:confirmRole', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.confirmRole(socket.id);
      if (res.ok && session) broadcastRoomState(io, manager, session.roomCode);
      ack?.(res);
    });

    socket.on('game:beginRound1', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.beginRound1(socket.id);
      if (res.ok && session) broadcastRoomState(io, manager, session.roomCode);
      ack?.(res);
    });

    socket.on('game:submitClue', (word, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.submitClue(socket.id, word);
      if (res.ok && session) {
        broadcastRoomState(io, manager, session.roomCode);
        emitSoundToDisplayOrRoom(io, session.roomCode, 'clue_submitted');
      }
      ack?.(res);
    });

    socket.on('game:setReady', (ready, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const prevPhase = session ? manager.getRoom(session.roomCode)?.state.phase : undefined;
      const res = manager.setReady(socket.id, ready);
      if (res.ok && session) {
        const nextPhase = manager.getRoom(session.roomCode)?.state.phase;
        broadcastRoomState(io, manager, session.roomCode);
        if (prevPhase === 'READY_CHECK' && nextPhase === 'VOTING') {
          emitSoundToDisplayOrRoom(io, session.roomCode, 'voting_open');
        }
      }
      ack?.(res);
    });

    socket.on('game:submitVote', (targets, ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const prevPhase = session ? manager.getRoom(session.roomCode)?.state.phase : undefined;
      const res = manager.submitVote(socket.id, targets);
      if (res.ok && session) {
        const nextPhase = manager.getRoom(session.roomCode)?.state.phase;
        broadcastRoomState(io, manager, session.roomCode);
        if (prevPhase === 'VOTING' && nextPhase === 'ROUND_RESULTS') {
          emitSoundToDisplayOrRoom(io, session.roomCode, 'reveal');
        } else if (nextPhase === 'GAME_OVER') {
          emitSoundToDisplayOrRoom(io, session.roomCode, 'game_over');
        }
      }
      ack?.(res);
    });

    socket.on('game:nextRound', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.nextRound(socket.id);
      if (res.ok && session) {
        broadcastRoomState(io, manager, session.roomCode);
        emitSoundToDisplayOrRoom(io, session.roomCode, 'round_start');
      }
      ack?.(res);
    });

    socket.on('game:nextInPersonRound', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.nextInPersonRound(socket.id);
      if (res.ok && session) {
        broadcastRoomState(io, manager, session.roomCode);
        emitSoundToDisplayOrRoom(io, session.roomCode, 'round_start');
      }
      ack?.(res);
    });

    socket.on('game:restart', (ack) => {
      const session = manager.getSessionBySocket(socket.id);
      const res = manager.restartGame(socket.id);
      if (res.ok && session) {
        broadcastRoomState(io, manager, session.roomCode);
        emitSoundToDisplayOrRoom(io, session.roomCode, 'round_start');
      }
      ack?.(res);
    });

    socket.on('disconnect', () => {
      const info = manager.disconnectSocket(socket.id);
      if (info) {
        broadcastRoomState(io, manager, info.roomCode);
      }
    });
  });
}
