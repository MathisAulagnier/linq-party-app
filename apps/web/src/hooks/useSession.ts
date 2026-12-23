import type { DeviceRole } from '@linq/shared';

const SESSION_KEY = 'linq_session_v1';

export interface StoredSession {
  roomCode: string;
  sessionToken: string;
  playerId: string | null;
  deviceRole: DeviceRole;
}

export function loadStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.sessionToken === 'string' &&
      (parsed.deviceRole === 'HOST_PLAYER' ||
        parsed.deviceRole === 'PLAYER' ||
        parsed.deviceRole === 'TABLE_DISPLAY')
    ) {
      return {
        roomCode: parsed.roomCode,
        sessionToken: parsed.sessionToken,
        playerId: typeof parsed.playerId === 'string' ? parsed.playerId : null,
        deviceRole: parsed.deviceRole,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}

export function saveStoredSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}
