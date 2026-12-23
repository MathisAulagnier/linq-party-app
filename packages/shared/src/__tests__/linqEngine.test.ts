import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROOM_CONFIG,
  GHOST_PLAYER_ID,
  addPlayer,
  beginWordRound1,
  createInitialLinqState,
  getClientView,
  selectMissionConstraint,
  setReadyToVote,
  startGame,
  startNextRound,
  submitClue,
  submitVote,
  type LinqGameState,
  type PlayerClientView,
} from '../index.js';

function makeRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const v = values[idx % values.length] ?? 0.5;
    idx += 1;
    return v;
  };
}

function setupStartedGame(playerCount: number, overrides: Partial<typeof DEFAULT_ROOM_CONFIG> = {}, rngValues = [0.1, 0.4, 0.7, 0.2]): LinqGameState {
  let state = createInitialLinqState('ABCD', {
    ...DEFAULT_ROOM_CONFIG,
    ...overrides,
  });
  for (let i = 1; i <= playerCount; i += 1) {
    const res = addPlayer(state, {
      id: `p${i}`,
      name: `Player ${i}`,
      avatar: 'amber_fox',
      isHost: i === 1,
    });
    expect(res.ok).toBe(true);
    state = res.state;
  }
  const started = startGame(state, makeRng(rngValues));
  expect(started.ok).toBe(true);
  return started.state;
}

function playTwoWordRounds(state: LinqGameState): LinqGameState {
  let next = beginWordRound1(state, 1000, makeRng([0.2])).state;
  const totalClues = next.tableOrder.length * 2;
  for (let i = 0; i < totalClues; i += 1) {
    const activeId = next.tableOrder[next.activeTurnIndex]!;
    const res = submitClue(next, activeId, `indice${i}`, 1000 + i * 100);
    expect(res.ok).toBe(true);
    next = res.state;
  }
  expect(next.phase).toBe('READY_CHECK');
  for (const id of next.tableOrder) {
    const res = setReadyToVote(next, id, true);
    expect(res.ok).toBe(true);
    next = res.state;
  }
  expect(next.phase).toBe('VOTING');
  return next;
}

describe('LinqGameEngine scoring matrix', () => {
  it('awards +2 to spies and 0 to innocents when spies match and no innocent finds both', () => {
    let state = playTwoWordRounds(setupStartedGame(4));
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);

    // Spies find each other
    state = submitVote(state, s1, [s1, s2]).state;
    state = submitVote(state, s2, [s2, s1]).state;
    // Innocents miss (only 1 spy or wrong pair)
    state = submitVote(state, innocents[0]!, [s1, innocents[1]!]).state;
    state = submitVote(state, innocents[1]!, [s2, innocents[0]!]).state;

    expect(state.phase).toBe('ROUND_RESULTS');
    expect(state.lastRoundResult?.spiesMatched).toBe(true);
    expect(state.lastRoundResult?.anyInnocentFoundBoth).toBe(false);
    expect(state.players[s1]?.score).toBe(2);
    expect(state.players[s2]?.score).toBe(2);
    expect(state.players[innocents[0]!]?.score).toBe(0);
    expect(state.players[innocents[1]!]?.score).toBe(0);
  });

  it('blocks spies (0 pts) and awards +2 only to innocents who found both spies', () => {
    let state = playTwoWordRounds(setupStartedGame(5));
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);

    state = submitVote(state, s1, [s1, s2]).state;
    state = submitVote(state, s2, [s2, s1]).state;
    state = submitVote(state, innocents[0]!, [s2, s1]).state; // finds both!
    state = submitVote(state, innocents[1]!, [s1, innocents[2]!]).state; // only 1 spy
    state = submitVote(state, innocents[2]!, [innocents[0]!, innocents[1]!]).state;

    expect(state.lastRoundResult?.spiesMatched).toBe(true);
    expect(state.lastRoundResult?.anyInnocentFoundBoth).toBe(true);
    expect(state.players[s1]?.score).toBe(0);
    expect(state.players[s2]?.score).toBe(0);
    expect(state.players[innocents[0]!]?.score).toBe(2);
    expect(state.players[innocents[1]!]?.score).toBe(0);
    expect(state.players[innocents[2]!]?.score).toBe(0);
  });

  it('awards +1 to all innocents on sabotage (spies miss each other and nobody finds both)', () => {
    let state = playTwoWordRounds(setupStartedGame(4));
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);

    // One spy finds partner, the other misses
    state = submitVote(state, s1, [s1, s2]).state;
    state = submitVote(state, s2, [s2, innocents[0]!]).state;
    state = submitVote(state, innocents[0]!, [s1, innocents[1]!]).state;
    state = submitVote(state, innocents[1]!, [s2, innocents[0]!]).state;

    expect(state.lastRoundResult?.spiesMatched).toBe(false);
    expect(state.lastRoundResult?.anyInnocentFoundBoth).toBe(false);
    expect(state.players[s1]?.score).toBe(0);
    expect(state.players[s2]?.score).toBe(0);
    expect(state.players[innocents[0]!]?.score).toBe(1);
    expect(state.players[innocents[1]!]?.score).toBe(1);
  });

  it('requires spies to include themselves in their vote', () => {
    const state = playTwoWordRounds(setupStartedGame(4));
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);
    const bad = submitVote(state, s1, [s2, innocents[0]!]);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('MUST_SELECT_SELF_AS_SPY');
  });

  it('reaches GAME_OVER and shares victory on ties', () => {
    let state = setupStartedGame(4, { targetScore: 2 });
    state = playTwoWordRounds(state);
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);

    state = submitVote(state, s1, [s1, s2]).state;
    state = submitVote(state, s2, [s2, s1]).state;
    state = submitVote(state, innocents[0]!, [s1, innocents[1]!]).state;
    state = submitVote(state, innocents[1]!, [s2, innocents[0]!]).state;

    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerIds.sort()).toEqual([s1, s2].sort());
  });
});

describe('anti-cheat getClientView', () => {
  it('never leaks secretWord, spy identities, or votes to innocents or TABLE_DISPLAY before ROUND_RESULTS', () => {
    let state = setupStartedGame(4);
    const [s1, s2] = state.spyIds!;
    const innocentId = state.tableOrder.find((id) => id !== s1 && id !== s2)!;

    // During ROLE_REVEAL
    const tableView = getClientView(state, { kind: 'TABLE_DISPLAY' });
    expect(tableView.viewerKind).toBe('TABLE_DISPLAY');
    expect(JSON.stringify(tableView)).not.toContain(state.secretWord!);
    expect(tableView.lastRoundResult).toBeNull();

    const innocentView = getClientView(state, { kind: 'PLAYER', playerId: innocentId }) as PlayerClientView;
    expect(innocentView.selfRole).toBe('INNOCENT');
    expect(innocentView.selfSecretWord).toBeNull();
    expect(JSON.stringify(innocentView)).not.toContain(state.secretWord!);

    const spyView = getClientView(state, { kind: 'PLAYER', playerId: s1 }) as PlayerClientView;
    expect(spyView.selfRole).toBe('SPY');
    expect(spyView.selfSecretWord).toBe(state.secretWord);

    // During VOTING after one player has voted
    state = playTwoWordRounds(state);
    state = submitVote(state, s1, [s1, s2]).state;
    const votingTableView = getClientView(state, { kind: 'TABLE_DISPLAY' });
    expect(votingTableView.votedCount).toBe(1);
    expect(votingTableView.lastRoundResult).toBeNull();
    expect(JSON.stringify(votingTableView)).not.toContain(state.secretWord!);
  });
});

describe('official variants', () => {
  it('3-player Ghost variant adds ghost player with at most 1 spy on ghost', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const state = setupStartedGame(3, {}, [seed / 20, 0.1, 0.5, 0.8]);
      expect(state.players[GHOST_PLAYER_ID]?.isGhost).toBe(true);
      expect(state.tableOrder).not.toContain(GHOST_PLAYER_ID);
      const ghostSpyCount = state.spyIds!.filter((id) => id === GHOST_PLAYER_ID).length;
      expect(ghostSpyCount).toBeLessThanOrEqual(1);
    }

    // Play a round where ghost is spy (rng[2] < 0.33 triggers ghost spy)
    let state = setupStartedGame(3, {}, [0.0, 0.1, 0.1, 0.2]);
    expect(state.spyIds).toContain(GHOST_PLAYER_ID);
    const humanSpy = state.spyIds!.find((id) => id !== GHOST_PLAYER_ID)!;
    const innocents = state.tableOrder.filter((id) => id !== humanSpy);

    state = playTwoWordRounds(state);
    state = submitVote(state, humanSpy, [humanSpy, GHOST_PLAYER_ID]).state;
    state = submitVote(state, innocents[0]!, [innocents[0]!, innocents[1]!]).state;
    state = submitVote(state, innocents[1]!, [innocents[0]!, humanSpy]).state;

    expect(state.lastRoundResult?.spiesMatched).toBe(true);
    expect(state.players[humanSpy]?.score).toBe(2);
  });

  it('7-8 player variant gives each innocent a guaranteed innocent hint', () => {
    const state = setupStartedGame(7, { enableSevenEightHint: true });
    const spySet = new Set(state.spyIds!);
    const innocents = state.tableOrder.filter((id) => !spySet.has(id));

    for (const id of innocents) {
      const hintId = state.players[id]?.innocentHintPlayerId;
      expect(hintId).toBeTruthy();
      expect(hintId).not.toBe(id);
      expect(spySet.has(hintId!)).toBe(false);
    }
    for (const spyId of spySet) {
      expect(state.players[spyId]?.innocentHintPlayerId).toBeNull();
    }
  });

  it('Mission Chief lets first player pick a constraint and rotates firstPlayerIndex next round', () => {
    let state = setupStartedGame(4, { enableMissionChief: true, targetScore: 5 });
    const firstId = state.tableOrder[state.firstPlayerIndex]!;
    const firstIndex = state.firstPlayerIndex;
    const view = getClientView(state, { kind: 'PLAYER', playerId: firstId }) as PlayerClientView;
    expect(view.missionConstraintOptions?.length).toBe(3);

    const chosenId = view.missionConstraintOptions![0]!.id;
    const selected = selectMissionConstraint(state, firstId, chosenId);
    expect(selected.ok).toBe(true);
    expect(selected.state.missionConstraint?.id).toBe(chosenId);

    state = playTwoWordRounds(selected.state);
    const [s1, s2] = state.spyIds!;
    const innocents = state.tableOrder.filter((id) => id !== s1 && id !== s2);
    state = submitVote(state, s1, [s1, s2]).state;
    state = submitVote(state, s2, [s2, s1]).state;
    state = submitVote(state, innocents[0]!, [s1, innocents[1]!]).state;
    state = submitVote(state, innocents[1]!, [s2, innocents[0]!]).state;

    expect(state.phase).toBe('ROUND_RESULTS');
    const next = startNextRound(state, makeRng([0.3])).state;
    expect(next.roundNumber).toBe(2);
    expect(next.firstPlayerIndex).toBe((firstIndex + 1) % 4);
  });
});
