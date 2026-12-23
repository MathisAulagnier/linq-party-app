export type Locale = 'fr' | 'en';

export type DeviceRole = 'HOST_PLAYER' | 'PLAYER' | 'TABLE_DISPLAY';

export type RoomPhase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'WORD_ROUND_1'
  | 'WORD_ROUND_2'
  | 'READY_CHECK'
  | 'VOTING'
  | 'ROUND_RESULTS'
  | 'GAME_OVER';

export type SecretRole = 'SPY' | 'INNOCENT';

export type AvatarId =
  | 'amber_fox'
  | 'cyan_owl'
  | 'emerald_lynx'
  | 'crimson_raven'
  | 'slate_wolf'
  | 'gold_falcon'
  | 'teal_viper'
  | 'coral_moth';

export const AVATAR_IDS: readonly AvatarId[] = [
  'amber_fox',
  'cyan_owl',
  'emerald_lynx',
  'crimson_raven',
  'slate_wolf',
  'gold_falcon',
  'teal_viper',
  'coral_moth',
] as const;

export const GHOST_PLAYER_ID = 'ghost';

export interface MissionConstraint {
  id: string;
  fr: string;
  en: string;
}

export interface RoomConfig {
  minPlayers: number;
  maxPlayers: number;
  targetScore: number;
  maxRounds: number | null;
  locale: Locale;
  enableMissionChief: boolean;
  enableSevenEightHint: boolean;
  turnTimerSec: number; // 0 = disabled
  allowOralClues: boolean;
  inPersonMode: boolean;
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  minPlayers: 3,
  maxPlayers: 8,
  targetScore: 3,
  maxRounds: null,
  locale: 'fr',
  enableMissionChief: true,
  enableSevenEightHint: true,
  turnTimerSec: 0,
  allowOralClues: false,
  inPersonMode: false,
};

export interface PublicPlayerView {
  id: string;
  name: string;
  avatar: AvatarId;
  score: number;
  words: string[];
  connected: boolean;
  readyToVote: boolean;
  hasVoted: boolean;
  isHost: boolean;
  isGhost: boolean;
  roleConfirmed: boolean;
}

export interface PlayerRecord extends PublicPlayerView {
  secretRole: SecretRole | null;
  innocentHintPlayerId: string | null;
  voteTargets: [string, string] | null;
}

export interface RoundOutcomePlayer {
  id: string;
  name: string;
  isGhost: boolean;
  role: SecretRole;
  voteTargets: [string, string] | null;
  pointsDelta: number;
  reasonCode:
    | 'SPY_MATCH_WIN'
    | 'SPY_MATCH_BLOCKED'
    | 'SPY_NO_MATCH'
    | 'INNOCENT_FOUND_BOTH'
    | 'INNOCENT_SABOTAGE'
    | 'INNOCENT_MISSED'
    | 'GHOST';
}

export interface RoundResult {
  roundNumber: number;
  secretWord: string;
  spyIds: [string, string];
  spiesMatched: boolean;
  anyInnocentFoundBoth: boolean;
  players: Record<string, RoundOutcomePlayer>;
  winnerIds: string[];
}

export interface LinqGameState {
  roomCode: string;
  config: RoomConfig;
  phase: RoomPhase;
  tableOrder: string[];
  hasCenterScreen: boolean;
  roundNumber: number;
  firstPlayerIndex: number;
  activeTurnIndex: number;
  turnDeadlineAt: number | null;
  missionConstraint: MissionConstraint | null;
  missionConstraintOptions: MissionConstraint[];
  secretWord: string | null;
  spyIds: [string, string] | null;
  usedWords: string[];
  usedConstraintIds: string[];
  players: Record<string, PlayerRecord>;
  lastRoundResult: RoundResult | null;
  roundHistory: RoundResult[];
  winnerIds: string[];
}

export type Viewer =
  | { kind: 'PLAYER'; playerId: string }
  | { kind: 'TABLE_DISPLAY'; isHost?: boolean };

export interface BaseClientView {
  roomCode: string;
  config: RoomConfig;
  phase: RoomPhase;
  tableOrder: string[];
  hasCenterScreen: boolean;
  roundNumber: number;
  firstPlayerIndex: number;
  activeTurnIndex: number;
  activePlayerId: string | null;
  firstPlayerId: string | null;
  turnDeadlineAt: number | null;
  missionConstraint: MissionConstraint | null;
  players: Record<string, PublicPlayerView>;
  votedCount: number;
  readyCount: number;
  humanPlayerCount: number;
  lastRoundResult: RoundResult | null;
  winnerIds: string[];
}

export interface PlayerClientView extends BaseClientView {
  viewerKind: 'PLAYER';
  selfId: string;
  isHost: boolean;
  selfRole: SecretRole | null;
  selfSecretWord: string | null;
  selfInnocentHintPlayerId: string | null;
  selfVoteTargets: [string, string] | null;
  missionConstraintOptions: MissionConstraint[] | null;
}

export interface TableDisplayClientView extends BaseClientView {
  viewerKind: 'TABLE_DISPLAY';
  isHost: boolean;
}

export type ClientView = PlayerClientView | TableDisplayClientView;

export type WordValidationError =
  | 'WORD_EMPTY'
  | 'WORD_TOO_LONG'
  | 'WORD_MULTIPLE'
  | 'WORD_INVALID_CHARS'
  | 'WORD_CONTAINS_SECRET';

export interface WordValidationResult {
  valid: boolean;
  normalized: string;
  error?: WordValidationError;
}

export type GameErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'INVALID_PLAYER_NAME'
  | 'NOT_HOST'
  | 'GAME_ALREADY_STARTED'
  | 'NOT_ENOUGH_PLAYERS'
  | 'INVALID_PHASE'
  | 'NOT_YOUR_TURN'
  | 'INVALID_CONSTRAINT'
  | 'INVALID_VOTE'
  | 'MUST_SELECT_SELF_AS_SPY'
  | 'CANNOT_VOTE_SAME_TWICE'
  | 'PLAYER_NOT_FOUND'
  | 'SESSION_INVALID'
  | WordValidationError;

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: GameErrorCode;
  data?: T;
}

export interface CreateRoomPayload {
  name?: string;
  avatar?: AvatarId;
  locale: Locale;
  role?: 'HOST_PLAYER' | 'TABLE_DISPLAY';
}

export interface JoinRoomPayload {
  roomCode: string;
  name?: string;
  avatar?: AvatarId;
  role: 'PLAYER' | 'TABLE_DISPLAY';
  sessionToken?: string;
}

export interface JoinRoomResponseData {
  roomCode: string;
  sessionToken: string;
  playerId: string | null;
  deviceRole: DeviceRole;
}

export interface ReconnectPayload {
  roomCode: string;
  sessionToken: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: CreateRoomPayload,
    ack: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    ack: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:reconnect': (
    payload: ReconnectPayload,
    ack: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:leave': (ack?: (res: ActionResponse) => void) => void;
  'room:updateConfig': (
    patch: Partial<RoomConfig>,
    ack?: (res: ActionResponse) => void
  ) => void;
  'room:reorderTable': (
    newOrder: string[],
    ack?: (res: ActionResponse) => void
  ) => void;
  'room:kickPlayer': (
    playerId: string,
    ack?: (res: ActionResponse) => void
  ) => void;
  'game:start': (ack?: (res: ActionResponse) => void) => void;
  'game:selectConstraint': (
    constraintId: string,
    ack?: (res: ActionResponse) => void
  ) => void;
  'game:confirmRole': (ack?: (res: ActionResponse) => void) => void;
  'game:beginRound1': (ack?: (res: ActionResponse) => void) => void;
  'game:submitClue': (
    word: string,
    ack?: (res: ActionResponse) => void
  ) => void;
  'game:setReady': (
    ready: boolean,
    ack?: (res: ActionResponse) => void
  ) => void;
  'game:submitVote': (
    targets: [string, string],
    ack?: (res: ActionResponse) => void
  ) => void;
  'game:nextRound': (ack?: (res: ActionResponse) => void) => void;
  'game:nextInPersonRound': (ack?: (res: ActionResponse) => void) => void;
  'game:restart': (ack?: (res: ActionResponse) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (view: ClientView) => void;
  'room:kicked': () => void;
  'room:error': (code: GameErrorCode) => void;
  'game:sound': (cue: 'round_start' | 'clue_submitted' | 'voting_open' | 'reveal' | 'game_over') => void;
}
