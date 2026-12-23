import type { ClientView, RoomConfig, Viewer } from '../types/index.js';

/**
 * Minimal abstraction allowing RoomManager to host LINQ today and other
 * turn-based party games later without coupling room transport to rules.
 */
export interface GameModule<TState> {
  readonly id: string;
  createInitialState(roomCode: string, config: RoomConfig): TState;
  getClientView(state: TState, viewer: Viewer): ClientView;
}
