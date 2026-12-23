import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ActionResponse,
  AvatarId,
  ClientToServerEvents,
  ClientView,
  GameErrorCode,
  JoinRoomResponseData,
  Locale,
  RoomConfig,
  ServerToClientEvents,
} from '@linq/shared';
import {
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
  type StoredSession,
} from './useSession.js';
import { playSoundCue, type SoundCue } from '../utils/sound.js';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function useLinqSocket(soundEnabled: boolean) {
  const socketRef = useRef<TypedSocket | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const [connected, setConnected] = useState(false);
  const [view, setView] = useState<ClientView | null>(null);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [lastError, setLastError] = useState<GameErrorCode | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  const viewRef = useRef<ClientView | null>(null);
  viewRef.current = view;

  useEffect(() => {
    const serverUrl = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? undefined;
    const socket: TypedSocket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
    socketRef.current = socket;

    const tryReconnect = () => {
      const stored = loadStoredSession();
      if (!stored) return;
      setReconnecting(true);
      socket.emit(
        'room:reconnect',
        { roomCode: stored.roomCode, sessionToken: stored.sessionToken },
        (res) => {
          setReconnecting(false);
          if (res.ok && res.data) {
            const nextSession: StoredSession = {
              roomCode: res.data.roomCode,
              sessionToken: res.data.sessionToken,
              playerId: res.data.playerId,
              deviceRole: res.data.deviceRole,
            };
            saveStoredSession(nextSession);
            setSession(nextSession);
          } else {
            clearStoredSession();
            setSession(null);
            setView(null);
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      tryReconnect();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextView) => {
      setView(nextView);
    });

    socket.on('room:kicked', () => {
      clearStoredSession();
      setSession(null);
      setView(null);
      setLastError('SESSION_INVALID');
    });

    socket.on('room:error', (code) => {
      setLastError(code);
    });

    socket.on('game:sound', (cue: SoundCue) => {
      if (!soundEnabledRef.current) return;
      const current = viewRef.current;
      if (!current) return;
      const shouldPlay =
        current.viewerKind === 'TABLE_DISPLAY' ||
        (current.viewerKind === 'PLAYER' && current.isHost && !current.hasCenterScreen);
      if (shouldPlay) {
        playSoundCue(cue);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  const createRoom = useCallback(
    async (payload: { name: string; avatar: AvatarId; locale: Locale }): Promise<ActionResponse<JoinRoomResponseData>> => {
      const socket = socketRef.current;
      if (!socket) return { ok: false, error: 'SESSION_INVALID' };
      const res = await socket.emitWithAck('room:create', payload);
      if (res.ok && res.data) {
        const nextSession: StoredSession = {
          roomCode: res.data.roomCode,
          sessionToken: res.data.sessionToken,
          playerId: res.data.playerId,
          deviceRole: res.data.deviceRole,
        };
        saveStoredSession(nextSession);
        setSession(nextSession);
        setLastError(null);
      } else if (res.error) {
        setLastError(res.error);
      }
      return res;
    },
    []
  );

  const joinRoom = useCallback(
    async (payload: {
      roomCode: string;
      name?: string;
      avatar?: AvatarId;
      role: 'PLAYER' | 'TABLE_DISPLAY';
    }): Promise<ActionResponse<JoinRoomResponseData>> => {
      const socket = socketRef.current;
      if (!socket) return { ok: false, error: 'SESSION_INVALID' };
      const res = await socket.emitWithAck('room:join', payload);
      if (res.ok && res.data) {
        const nextSession: StoredSession = {
          roomCode: res.data.roomCode,
          sessionToken: res.data.sessionToken,
          playerId: res.data.playerId,
          deviceRole: res.data.deviceRole,
        };
        saveStoredSession(nextSession);
        setSession(nextSession);
        setLastError(null);
      } else if (res.error) {
        setLastError(res.error);
      }
      return res;
    },
    []
  );

  const leaveRoom = useCallback(async () => {
    const socket = socketRef.current;
    if (socket) {
      await socket.emitWithAck('room:leave');
    }
    clearStoredSession();
    setSession(null);
    setView(null);
    setLastError(null);
  }, []);

  const updateConfig = useCallback(async (patch: Partial<RoomConfig>) => {
    const res = await socketRef.current?.emitWithAck('room:updateConfig', patch);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const reorderTable = useCallback(async (newOrder: string[]) => {
    const res = await socketRef.current?.emitWithAck('room:reorderTable', newOrder);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const kickPlayer = useCallback(async (playerId: string) => {
    const res = await socketRef.current?.emitWithAck('room:kickPlayer', playerId);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const startGame = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:start');
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const selectConstraint = useCallback(async (constraintId: string) => {
    const res = await socketRef.current?.emitWithAck('game:selectConstraint', constraintId);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const confirmRole = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:confirmRole');
    return res;
  }, []);

  const beginRound1 = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:beginRound1');
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const submitClue = useCallback(async (word: string) => {
    const res = await socketRef.current?.emitWithAck('game:submitClue', word);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const setReady = useCallback(async (ready: boolean) => {
    const res = await socketRef.current?.emitWithAck('game:setReady', ready);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const submitVote = useCallback(async (targets: [string, string]) => {
    const res = await socketRef.current?.emitWithAck('game:submitVote', targets);
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const nextRound = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:nextRound');
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const nextInPersonRound = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:nextInPersonRound');
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  const restartGame = useCallback(async () => {
    const res = await socketRef.current?.emitWithAck('game:restart');
    if (res && !res.ok && res.error) setLastError(res.error);
    return res;
  }, []);

  return {
    connected,
    reconnecting,
    view,
    session,
    lastError,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    updateConfig,
    reorderTable,
    kickPlayer,
    startGame,
    selectConstraint,
    confirmRole,
    beginRound1,
    submitClue,
    setReady,
    submitVote,
    nextRound,
    nextInPersonRound,
    restartGame,
  };
}
