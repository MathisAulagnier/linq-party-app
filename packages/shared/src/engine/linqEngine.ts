import {
  GHOST_PLAYER_ID,
  type AvatarId,
  type ClientView,
  type GameErrorCode,
  type LinqGameState,
  type MissionConstraint,
  type PlayerClientView,
  type PlayerRecord,
  type PublicPlayerView,
  type RoomConfig,
  type RoundOutcomePlayer,
  type RoundResult,
  type TableDisplayClientView,
  type Viewer,
} from '../types/index.js';
import { MISSION_CONSTRAINTS } from '../i18n/constraints.js';
import { SECRET_WORDS_BY_LOCALE } from '../i18n/words.js';
import { validateClueWord } from '../validation/wordValidator.js';
import type { GameModule } from './gameModule.js';

export type Rng = () => number;

export interface EngineResult<T = LinqGameState> {
  ok: boolean;
  state: T;
  error?: GameErrorCode;
}

function defaultRng(): number {
  return Math.random();
}

function pickRandomIndex(length: number, rng: Rng): number {
  if (length <= 1) return 0;
  return Math.min(length - 1, Math.floor(rng() * length));
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = pickRandomIndex(i + 1, rng);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function cloneState(state: LinqGameState): LinqGameState {
  return structuredClone(state);
}

export function getHumanPlayerIds(state: LinqGameState): string[] {
  return state.tableOrder.filter((id) => {
    const p = state.players[id];
    return p !== undefined && !p.isGhost;
  });
}

function ensureGhostPlayer(state: LinqGameState, shouldExist: boolean): void {
  const exists = Boolean(state.players[GHOST_PLAYER_ID]);
  if (shouldExist && !exists) {
    state.players[GHOST_PLAYER_ID] = {
      id: GHOST_PLAYER_ID,
      name: state.config.locale === 'fr' ? 'Fantôme' : 'Ghost',
      avatar: 'slate_wolf',
      score: 0,
      words: [],
      connected: true,
      readyToVote: true,
      hasVoted: true,
      isHost: false,
      isGhost: true,
      roleConfirmed: true,
      secretRole: null,
      innocentHintPlayerId: null,
      voteTargets: null,
    };
  } else if (!shouldExist && exists) {
    delete state.players[GHOST_PLAYER_ID];
  }
  // Ghost is never part of turn-taking tableOrder; it sits in the center of the map.
  state.tableOrder = state.tableOrder.filter((id) => id !== GHOST_PLAYER_ID);
}

function getAllRoundCandidateIds(state: LinqGameState): string[] {
  const humans = getHumanPlayerIds(state);
  if (state.players[GHOST_PLAYER_ID]) {
    return [...humans, GHOST_PLAYER_ID];
  }
  return humans;
}

function pickSecretWord(state: LinqGameState, rng: Rng): string {
  const pool = SECRET_WORDS_BY_LOCALE[state.config.locale];
  const unused = pool.filter((w) => !state.usedWords.includes(w));
  const source = unused.length > 0 ? unused : pool;
  if (unused.length === 0) {
    state.usedWords = [];
  }
  const chosen = source[pickRandomIndex(source.length, rng)] ?? 'Chair';
  state.usedWords.push(chosen);
  return chosen;
}

function pickConstraintOptions(state: LinqGameState, rng: Rng, count = 3): MissionConstraint[] {
  const unused = MISSION_CONSTRAINTS.filter((c) => !state.usedConstraintIds.includes(c.id));
  const source = unused.length >= count ? unused : MISSION_CONSTRAINTS;
  if (unused.length < count) {
    state.usedConstraintIds = [];
  }
  return shuffle(source, rng).slice(0, count);
}

export function createInitialLinqState(roomCode: string, config: RoomConfig): LinqGameState {
  return {
    roomCode,
    config: { ...config },
    phase: 'LOBBY',
    tableOrder: [],
    hasCenterScreen: false,
    roundNumber: 0,
    firstPlayerIndex: 0,
    activeTurnIndex: 0,
    turnDeadlineAt: null,
    missionConstraint: null,
    missionConstraintOptions: [],
    secretWord: null,
    spyIds: null,
    usedWords: [],
    usedConstraintIds: [],
    players: {},
    lastRoundResult: null,
    roundHistory: [],
    winnerIds: [],
  };
}

export function addPlayer(
  state: LinqGameState,
  player: { id: string; name: string; avatar: AvatarId; isHost: boolean }
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'LOBBY') {
    return { ok: false, state, error: 'GAME_ALREADY_STARTED' };
  }
  if (getHumanPlayerIds(next).length >= next.config.maxPlayers) {
    return { ok: false, state, error: 'ROOM_FULL' };
  }
  const trimmedName = player.name.trim();
  if (trimmedName.length < 1 || trimmedName.length > 20) {
    return { ok: false, state, error: 'INVALID_PLAYER_NAME' };
  }

  next.players[player.id] = {
    id: player.id,
    name: trimmedName,
    avatar: player.avatar,
    score: 0,
    words: [],
    connected: true,
    readyToVote: false,
    hasVoted: false,
    isHost: player.isHost,
    isGhost: false,
    roleConfirmed: false,
    secretRole: null,
    innocentHintPlayerId: null,
    voteTargets: null,
  };
  next.tableOrder.push(player.id);
  return { ok: true, state: next };
}

export function removePlayer(state: LinqGameState, playerId: string): EngineResult {
  const next = cloneState(state);
  if (!next.players[playerId] || next.players[playerId]?.isGhost) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }
  delete next.players[playerId];
  next.tableOrder = next.tableOrder.filter((id) => id !== playerId);
  if (next.tableOrder.length > 0) {
    next.firstPlayerIndex = next.firstPlayerIndex % next.tableOrder.length;
    next.activeTurnIndex = next.activeTurnIndex % next.tableOrder.length;
  } else {
    next.firstPlayerIndex = 0;
    next.activeTurnIndex = 0;
  }
  return { ok: true, state: next };
}

export function reorderTable(state: LinqGameState, newOrder: string[]): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'LOBBY') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const current = getHumanPlayerIds(next);
  if (newOrder.length !== current.length) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }
  const currentSet = new Set(current);
  const nextSet = new Set(newOrder);
  if (currentSet.size !== nextSet.size || !newOrder.every((id) => currentSet.has(id))) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }
  next.tableOrder = [...newOrder];
  return { ok: true, state: next };
}

export function updateConfig(state: LinqGameState, patch: Partial<RoomConfig>): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'LOBBY') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const targetScore =
    patch.targetScore !== undefined
      ? Math.max(1, Math.min(10, Math.floor(patch.targetScore)))
      : next.config.targetScore;
  const maxRounds =
    patch.maxRounds === null
      ? null
      : patch.maxRounds !== undefined
        ? Math.max(1, Math.min(20, Math.floor(patch.maxRounds)))
        : next.config.maxRounds;
  const turnTimerSec =
    patch.turnTimerSec !== undefined
      ? Math.max(0, Math.min(180, Math.floor(patch.turnTimerSec)))
      : next.config.turnTimerSec;

  next.config = {
    ...next.config,
    ...patch,
    minPlayers: 3,
    maxPlayers: 8,
    targetScore,
    maxRounds,
    turnTimerSec,
  };
  return { ok: true, state: next };
}

function setupRound(next: LinqGameState, rng: Rng): void {
  const humans = getHumanPlayerIds(next);
  const isThreePlayerMode = humans.length === 3;
  ensureGhostPlayer(next, isThreePlayerMode);

  next.roundNumber += 1;
  next.lastRoundResult = null;
  next.missionConstraint = null;
  next.missionConstraintOptions = [];
  next.turnDeadlineAt = null;

  for (const id of Object.keys(next.players)) {
    const p = next.players[id]!;
    p.words = [];
    p.readyToVote = p.isGhost;
    p.hasVoted = p.isGhost;
    p.roleConfirmed = p.isGhost;
    p.secretRole = 'INNOCENT';
    p.innocentHintPlayerId = null;
    p.voteTargets = null;
  }

  // Pick secret word
  next.secretWord = pickSecretWord(next, rng);

  // Assign exactly 2 spies.
  // In 3-player mode, ghost is eligible for AT MOST 1 spy role to keep human tension high.
  let spy1: string;
  let spy2: string;
  if (isThreePlayerMode) {
    const shuffledHumans = shuffle(humans, rng);
    const ghostIsSpy = rng() < 0.33;
    if (ghostIsSpy) {
      spy1 = shuffledHumans[0]!;
      spy2 = GHOST_PLAYER_ID;
    } else {
      spy1 = shuffledHumans[0]!;
      spy2 = shuffledHumans[1]!;
    }
  } else {
    const shuffledHumans = shuffle(humans, rng);
    spy1 = shuffledHumans[0]!;
    spy2 = shuffledHumans[1]!;
  }

  next.spyIds = [spy1, spy2];
  if (next.players[spy1]) next.players[spy1]!.secretRole = 'SPY';
  if (next.players[spy2]) next.players[spy2]!.secretRole = 'SPY';

  // Official 7-8 player variant: "L'Indice" (each Innocent privately knows 1 guaranteed Innocent)
  if (next.config.enableSevenEightHint && humans.length >= 7) {
    const innocents = humans.filter((id) => next.players[id]?.secretRole === 'INNOCENT');
    if (innocents.length >= 2) {
      const shuffledInnocents = shuffle(innocents, rng);
      for (let i = 0; i < shuffledInnocents.length; i += 1) {
        const currentId = shuffledInnocents[i]!;
        const hintId = shuffledInnocents[(i + 1) % shuffledInnocents.length]!;
        if (next.players[currentId]) {
          next.players[currentId]!.innocentHintPlayerId = hintId;
        }
      }
    }
  }

  // Mission Chief constraint options (first player chooses before round 1)
  if (next.config.enableMissionChief) {
    next.missionConstraintOptions = pickConstraintOptions(next, rng, 3);
  }

  next.activeTurnIndex = next.firstPlayerIndex % next.tableOrder.length;
  next.phase = 'ROLE_REVEAL';
}

export function startGame(state: LinqGameState, rng: Rng = defaultRng): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'LOBBY') {
    return { ok: false, state, error: 'GAME_ALREADY_STARTED' };
  }
  const humans = getHumanPlayerIds(next);
  if (humans.length < next.config.minPlayers) {
    return { ok: false, state, error: 'NOT_ENOUGH_PLAYERS' };
  }

  for (const id of Object.keys(next.players)) {
    next.players[id]!.score = 0;
  }
  next.roundNumber = 0;
  next.roundHistory = [];
  next.winnerIds = [];
  next.usedWords = [];
  next.usedConstraintIds = [];
  next.firstPlayerIndex = pickRandomIndex(next.tableOrder.length, rng);

  setupRound(next, rng);
  return { ok: true, state: next };
}

export function restartGame(state: LinqGameState, rng: Rng = defaultRng): EngineResult {
  const next = cloneState(state);
  const humans = getHumanPlayerIds(next);
  if (humans.length < next.config.minPlayers) {
    return { ok: false, state, error: 'NOT_ENOUGH_PLAYERS' };
  }
  ensureGhostPlayer(next, false);
  for (const id of Object.keys(next.players)) {
    next.players[id]!.score = 0;
  }
  next.roundNumber = 0;
  next.roundHistory = [];
  next.winnerIds = [];
  next.usedWords = [];
  next.usedConstraintIds = [];
  next.firstPlayerIndex = pickRandomIndex(next.tableOrder.length, rng);
  setupRound(next, rng);
  return { ok: true, state: next };
}

export function selectMissionConstraint(
  state: LinqGameState,
  playerId: string,
  constraintId: string
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'ROLE_REVEAL') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const firstPlayerId = next.tableOrder[next.firstPlayerIndex];
  if (playerId !== firstPlayerId) {
    return { ok: false, state, error: 'NOT_YOUR_TURN' };
  }
  const chosen = next.missionConstraintOptions.find((c) => c.id === constraintId);
  if (!chosen) {
    return { ok: false, state, error: 'INVALID_CONSTRAINT' };
  }
  next.missionConstraint = chosen;
  next.usedConstraintIds.push(chosen.id);
  next.missionConstraintOptions = [];
  return { ok: true, state: next };
}

export function confirmRoleSeen(state: LinqGameState, playerId: string): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'ROLE_REVEAL') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const player = next.players[playerId];
  if (!player || player.isGhost) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }
  player.roleConfirmed = true;
  return { ok: true, state: next };
}

export function beginWordRound1(
  state: LinqGameState,
  nowMs: number = Date.now(),
  rng: Rng = defaultRng
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'ROLE_REVEAL') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  if (next.config.enableMissionChief && !next.missionConstraint && next.missionConstraintOptions.length > 0) {
    const fallback = next.missionConstraintOptions[pickRandomIndex(next.missionConstraintOptions.length, rng)]!;
    next.missionConstraint = fallback;
    next.usedConstraintIds.push(fallback.id);
    next.missionConstraintOptions = [];
  }
  next.phase = 'WORD_ROUND_1';
  next.activeTurnIndex = next.firstPlayerIndex % next.tableOrder.length;
  next.turnDeadlineAt = next.config.turnTimerSec > 0 ? nowMs + next.config.turnTimerSec * 1000 : null;
  return { ok: true, state: next };
}

export function submitClue(
  state: LinqGameState,
  playerId: string,
  rawWord: string,
  nowMs: number = Date.now()
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'WORD_ROUND_1' && next.phase !== 'WORD_ROUND_2') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const activeId = next.tableOrder[next.activeTurnIndex];
  if (playerId !== activeId) {
    return { ok: false, state, error: 'NOT_YOUR_TURN' };
  }
  const player = next.players[playerId];
  if (!player) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }

  const trimmed = rawWord.trim();
  if ((next.config.allowOralClues || next.config.inPersonMode) && trimmed === '') {
    player.words.push('🗣️');
  } else {
    const validation = validateClueWord(rawWord, {
      secretWord: next.secretWord,
      isSpy: player.secretRole === 'SPY',
    });
    if (!validation.valid) {
      return { ok: false, state, error: validation.error };
    }
    player.words.push(trimmed);
  }

  const requiredWords = next.phase === 'WORD_ROUND_1' ? 1 : 2;
  const allDone = getHumanPlayerIds(next).every((id) => (next.players[id]?.words.length ?? 0) >= requiredWords);

  if (allDone) {
    if (next.phase === 'WORD_ROUND_1') {
      next.phase = 'WORD_ROUND_2';
      next.activeTurnIndex = next.firstPlayerIndex % next.tableOrder.length;
      next.turnDeadlineAt = next.config.turnTimerSec > 0 ? nowMs + next.config.turnTimerSec * 1000 : null;
    } else {
      next.phase = 'READY_CHECK';
      next.turnDeadlineAt = null;
      for (const id of getHumanPlayerIds(next)) {
        next.players[id]!.readyToVote = false;
      }
    }
  } else {
    next.activeTurnIndex = (next.activeTurnIndex + 1) % next.tableOrder.length;
    next.turnDeadlineAt = next.config.turnTimerSec > 0 ? nowMs + next.config.turnTimerSec * 1000 : null;
  }

  return { ok: true, state: next };
}

export function setReadyToVote(
  state: LinqGameState,
  playerId: string,
  ready: boolean
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'READY_CHECK') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const player = next.players[playerId];
  if (!player || player.isGhost) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }
  player.readyToVote = ready;

  const humans = getHumanPlayerIds(next);
  if (humans.length > 0 && humans.every((id) => next.players[id]?.readyToVote)) {
    next.phase = 'VOTING';
    for (const id of humans) {
      next.players[id]!.hasVoted = false;
      next.players[id]!.voteTargets = null;
    }
  }

  return { ok: true, state: next };
}

function samePair(a: [string, string] | null, b: [string, string]): boolean {
  if (!a) return false;
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

export function computeRoundResults(state: LinqGameState): RoundResult {
  if (!state.spyIds || !state.secretWord) {
    throw new Error('Cannot compute round results without spies and secret word');
  }
  const spyIds = state.spyIds;
  const [s1, s2] = spyIds;
  const candidates = getAllRoundCandidateIds(state);

  const spy1IsGhost = s1 === GHOST_PLAYER_ID;
  const spy2IsGhost = s2 === GHOST_PLAYER_ID;

  const spy1Matched = spy1IsGhost ? true : samePair(state.players[s1]?.voteTargets ?? null, spyIds);
  const spy2Matched = spy2IsGhost ? true : samePair(state.players[s2]?.voteTargets ?? null, spyIds);
  const spiesMatched = spy1Matched && spy2Matched && !(spy1IsGhost && spy2IsGhost);

  let anyInnocentFoundBoth = false;
  for (const id of candidates) {
    const p = state.players[id];
    if (!p || p.isGhost || p.secretRole !== 'INNOCENT') continue;
    if (samePair(p.voteTargets, spyIds)) {
      anyInnocentFoundBoth = true;
      break;
    }
  }

  const outcomes: Record<string, RoundOutcomePlayer> = {};
  for (const id of candidates) {
    const p = state.players[id];
    if (!p) continue;
    const role = p.secretRole ?? 'INNOCENT';

    if (p.isGhost) {
      outcomes[id] = {
        id,
        name: p.name,
        isGhost: true,
        role,
        voteTargets: null,
        pointsDelta: 0,
        reasonCode: 'GHOST',
      };
      continue;
    }

    if (role === 'SPY') {
      if (spiesMatched && !anyInnocentFoundBoth) {
        outcomes[id] = {
          id,
          name: p.name,
          isGhost: false,
          role,
          voteTargets: p.voteTargets,
          pointsDelta: 2,
          reasonCode: 'SPY_MATCH_WIN',
        };
      } else {
        outcomes[id] = {
          id,
          name: p.name,
          isGhost: false,
          role,
          voteTargets: p.voteTargets,
          pointsDelta: 0,
          reasonCode: spiesMatched ? 'SPY_MATCH_BLOCKED' : 'SPY_NO_MATCH',
        };
      }
    } else {
      const foundBoth = samePair(p.voteTargets, spyIds);
      if (foundBoth) {
        outcomes[id] = {
          id,
          name: p.name,
          isGhost: false,
          role,
          voteTargets: p.voteTargets,
          pointsDelta: 2,
          reasonCode: 'INNOCENT_FOUND_BOTH',
        };
      } else if (!anyInnocentFoundBoth && !spiesMatched) {
        outcomes[id] = {
          id,
          name: p.name,
          isGhost: false,
          role,
          voteTargets: p.voteTargets,
          pointsDelta: 1,
          reasonCode: 'INNOCENT_SABOTAGE',
        };
      } else {
        outcomes[id] = {
          id,
          name: p.name,
          isGhost: false,
          role,
          voteTargets: p.voteTargets,
          pointsDelta: 0,
          reasonCode: 'INNOCENT_MISSED',
        };
      }
    }
  }

  return {
    roundNumber: state.roundNumber,
    secretWord: state.secretWord,
    spyIds: [spyIds[0], spyIds[1]],
    spiesMatched,
    anyInnocentFoundBoth,
    players: outcomes,
    winnerIds: [],
  };
}

export function submitVote(
  state: LinqGameState,
  playerId: string,
  targets: [string, string]
): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'VOTING') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  const player = next.players[playerId];
  if (!player || player.isGhost) {
    return { ok: false, state, error: 'PLAYER_NOT_FOUND' };
  }

  const [t1, t2] = targets;
  if (t1 === t2) {
    return { ok: false, state, error: 'CANNOT_VOTE_SAME_TWICE' };
  }
  const validCandidates = new Set(getAllRoundCandidateIds(next));
  if (!validCandidates.has(t1) || !validCandidates.has(t2)) {
    return { ok: false, state, error: 'INVALID_VOTE' };
  }
  if (player.secretRole === 'SPY' && t1 !== playerId && t2 !== playerId) {
    return { ok: false, state, error: 'MUST_SELECT_SELF_AS_SPY' };
  }

  player.voteTargets = [t1, t2];
  player.hasVoted = true;

  const humans = getHumanPlayerIds(next);
  if (humans.length > 0 && humans.every((id) => next.players[id]?.hasVoted)) {
    const result = computeRoundResults(next);
    for (const id of humans) {
      const outcome = result.players[id];
      if (outcome && next.players[id]) {
        next.players[id]!.score += outcome.pointsDelta;
      }
    }

    const maxScore = Math.max(...humans.map((id) => next.players[id]!.score));
    const reachedTarget = maxScore >= next.config.targetScore;
    const reachedMaxRounds =
      next.config.maxRounds !== null && next.roundNumber >= next.config.maxRounds;

    if (reachedTarget || reachedMaxRounds) {
      const winners = humans.filter((id) => next.players[id]!.score === maxScore);
      result.winnerIds = winners;
      next.winnerIds = winners;
      next.phase = 'GAME_OVER';
    } else {
      next.phase = 'ROUND_RESULTS';
    }

    next.lastRoundResult = result;
    next.roundHistory.push(result);
  }

  return { ok: true, state: next };
}

export function startNextRound(state: LinqGameState, rng: Rng = defaultRng): EngineResult {
  const next = cloneState(state);
  if (next.phase !== 'ROUND_RESULTS') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  if (next.tableOrder.length > 0) {
    next.firstPlayerIndex = (next.firstPlayerIndex + 1) % next.tableOrder.length;
  }
  setupRound(next, rng);
  return { ok: true, state: next };
}

export function startNextInPersonRound(state: LinqGameState, rng: Rng = defaultRng): EngineResult {
  const next = cloneState(state);
  if (!next.config.inPersonMode || next.phase === 'LOBBY' || next.phase === 'GAME_OVER') {
    return { ok: false, state, error: 'INVALID_PHASE' };
  }
  if (next.tableOrder.length > 0) {
    next.firstPlayerIndex = (next.firstPlayerIndex + 1) % next.tableOrder.length;
  }
  setupRound(next, rng);
  return { ok: true, state: next };
}

function toPublicPlayerView(p: PlayerRecord): PublicPlayerView {
  return {
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    score: p.score,
    words: [...p.words],
    connected: p.connected,
    readyToVote: p.readyToVote,
    hasVoted: p.hasVoted,
    isHost: p.isHost,
    isGhost: p.isGhost,
    roleConfirmed: p.roleConfirmed,
  };
}

/**
 * Strict server-authoritative projection.
 * NEVER leaks secretWord, spy identities, private innocent hints, or individual votes
 * before ROUND_RESULTS / GAME_OVER.
 */
export function getClientView(state: LinqGameState, viewer: Viewer): ClientView {
  const revealed = state.phase === 'ROUND_RESULTS' || state.phase === 'GAME_OVER';
  const publicPlayers: Record<string, PublicPlayerView> = {};
  for (const [id, p] of Object.entries(state.players)) {
    publicPlayers[id] = toPublicPlayerView(p);
  }

  const humans = getHumanPlayerIds(state);
  const votedCount = humans.filter((id) => state.players[id]?.hasVoted).length;
  const readyCount = humans.filter((id) => state.players[id]?.readyToVote).length;
  const firstPlayerId = state.tableOrder[state.firstPlayerIndex] ?? null;
  const activePlayerId =
    state.phase === 'WORD_ROUND_1' || state.phase === 'WORD_ROUND_2'
      ? (state.tableOrder[state.activeTurnIndex] ?? null)
      : null;

  const base = {
    roomCode: state.roomCode,
    config: { ...state.config },
    phase: state.phase,
    tableOrder: [...state.tableOrder],
    hasCenterScreen: state.hasCenterScreen,
    roundNumber: state.roundNumber,
    firstPlayerIndex: state.firstPlayerIndex,
    activeTurnIndex: state.activeTurnIndex,
    activePlayerId,
    firstPlayerId,
    turnDeadlineAt: state.turnDeadlineAt,
    missionConstraint: state.missionConstraint ? { ...state.missionConstraint } : null,
    players: publicPlayers,
    votedCount,
    readyCount,
    humanPlayerCount: humans.length,
    lastRoundResult: revealed && state.lastRoundResult ? structuredClone(state.lastRoundResult) : null,
    winnerIds: [...state.winnerIds],
  };

  if (viewer.kind === 'TABLE_DISPLAY') {
    const tableView: TableDisplayClientView = {
      ...base,
      viewerKind: 'TABLE_DISPLAY',
      isHost: Boolean(viewer.isHost),
    };
    return tableView;
  }

  const self = state.players[viewer.playerId];
  const isFirstPlayer = firstPlayerId === viewer.playerId;
  const selfRole = self?.secretRole ?? null;
  const playerView: PlayerClientView = {
    ...base,
    viewerKind: 'PLAYER',
    selfId: viewer.playerId,
    isHost: Boolean(self?.isHost),
    selfRole,
    selfSecretWord: selfRole === 'SPY' || revealed ? state.secretWord : null,
    selfInnocentHintPlayerId:
      selfRole === 'INNOCENT' ? (self?.innocentHintPlayerId ?? null) : null,
    selfVoteTargets: self?.voteTargets ? [self.voteTargets[0], self.voteTargets[1]] : null,
    missionConstraintOptions:
      state.phase === 'ROLE_REVEAL' && isFirstPlayer && !state.missionConstraint
        ? state.missionConstraintOptions.map((c) => ({ ...c }))
        : null,
  };
  return playerView;
}

export const LinqGameEngine: GameModule<LinqGameState> = {
  id: 'linq',
  createInitialState: createInitialLinqState,
  getClientView,
};
