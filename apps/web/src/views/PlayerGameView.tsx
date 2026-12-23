import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Ghost,
  LogOut,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  GHOST_PLAYER_ID,
  type GameErrorCode,
  type PlayerClientView,
} from '@linq/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { LangToggle } from '../components/LangToggle.js';
import { HoldToRevealCard } from '../components/HoldToRevealCard.js';
import { TableMap } from '../components/TableMap.js';
import { AVATAR_META, initialsFromName } from '../utils/avatars.js';

interface PlayerGameViewProps {
  view: PlayerClientView;
  error: GameErrorCode | null;
  onClearError: () => void;
  onSelectConstraint: (id: string) => Promise<unknown>;
  onConfirmRole: () => Promise<unknown>;
  onBeginRound1: () => Promise<unknown>;
  onSubmitClue: (word: string) => Promise<{ ok: boolean } | undefined>;
  onSetReady: (ready: boolean) => Promise<unknown>;
  onSubmitVote: (targets: [string, string]) => Promise<unknown>;
  onNextRound: () => Promise<unknown>;
  onNextInPersonRound: () => Promise<unknown>;
  onRestart: () => Promise<unknown>;
  onLeave: () => Promise<void>;
}

export function PlayerGameView({
  view,
  error,
  onClearError,
  onSelectConstraint,
  onConfirmRole,
  onBeginRound1,
  onSubmitClue,
  onSetReady,
  onSubmitVote,
  onNextRound,
  onNextInPersonRound,
  onRestart,
  onLeave,
}: PlayerGameViewProps) {
  const { locale, t } = useI18n();
  const [clue, setClue] = useState('');
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);

  const self = view.players[view.selfId];
  const isMyTurn = view.activePlayerId === view.selfId;
  const isSpy = view.selfRole === 'SPY';
  const innocentHintName = view.selfInnocentHintPlayerId
    ? (view.players[view.selfInnocentHintPlayerId]?.name ?? null)
    : null;

  // Reset vote selection when entering voting phase
  useEffect(() => {
    if (view.phase === 'VOTING') {
      if (view.selfVoteTargets) {
        setSelectedTargets([...view.selfVoteTargets]);
      } else if (isSpy) {
        setSelectedTargets([view.selfId]);
      } else {
        setSelectedTargets([]);
      }
    }
  }, [view.phase, view.roundNumber, isSpy, view.selfId, view.selfVoteTargets]);

  // Turn countdown timer
  useEffect(() => {
    if (!view.turnDeadlineAt) {
      setRemainingSec(null);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((view.turnDeadlineAt! - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [view.turnDeadlineAt]);

  const handleClueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const res = await onSubmitClue(clue);
    if (res?.ok) {
      setClue('');
    }
  };

  const toggleTarget = (targetId: string) => {
    if (self?.hasVoted) return;
    onClearError();
    if (isSpy && targetId === view.selfId) {
      // Spy must keep self selected
      return;
    }
    setSelectedTargets((prev) => {
      if (prev.includes(targetId)) {
        return prev.filter((id) => id !== targetId);
      }
      if (isSpy) {
        return [view.selfId, targetId];
      }
      if (prev.length >= 2) {
        return [prev[1]!, targetId];
      }
      return [...prev, targetId];
    });
  };

  const handleVoteConfirm = async () => {
    if (selectedTargets.length !== 2) return;
    await onSubmitVote([selectedTargets[0]!, selectedTargets[1]!]);
  };

  const candidates = [
    ...view.tableOrder,
    ...(view.players[GHOST_PLAYER_ID] ? [GHOST_PLAYER_ID] : []),
  ];

  const sortedPlayers = [...view.tableOrder]
    .map((id) => view.players[id]!)
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  const constraintText = view.missionConstraint
    ? view.missionConstraint[view.config.locale]
    : null;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-4 px-4 py-4 pb-10">
      {/* Compact top bar */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-amber-400">
            {view.roomCode}
          </span>
          <span className="text-xs font-medium text-slate-400">
            {t.roundLabel} {view.roundNumber} · {t.phaseLabels[view.phase]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LangToggle />
          <button
            type="button"
            onClick={() => void onLeave()}
            aria-label={t.leaveRoom}
            className="rounded-lg border border-obsidian-700 bg-obsidian-850 p-1.5 text-slate-400 hover:text-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Active Mission Chief Constraint Banner */}
      {constraintText && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            {t.missionConstraintLabel}
          </span>
          <span className="font-semibold text-amber-100">{constraintText}</span>
        </div>
      )}

      {/* Persistent Hold-to-Reveal Card during active round */}
      {(view.phase === 'ROLE_REVEAL' ||
        view.phase === 'WORD_ROUND_1' ||
        view.phase === 'WORD_ROUND_2' ||
        view.phase === 'READY_CHECK' ||
        view.phase === 'VOTING') && (
        <HoldToRevealCard
          role={view.selfRole}
          secretWord={view.selfSecretWord}
          innocentHintName={innocentHintName}
          onFirstReveal={() => void onConfirmRole()}
        />
      )}

      {/* ROLE_REVEAL controls */}
      {view.phase === 'ROLE_REVEAL' && (
        <section className="surface-panel space-y-4 rounded-3xl p-5">
          {view.missionConstraintOptions && view.missionConstraintOptions.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-amber-300">{t.chooseConstraint}</p>
              <div className="grid gap-2">
                {view.missionConstraintOptions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void onSelectConstraint(c.id)}
                    className="rounded-xl border border-obsidian-600 bg-obsidian-900 px-4 py-3 text-left text-sm font-medium text-slate-100 transition-colors hover:border-amber-400"
                  >
                    {c[locale]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {view.isHost ? (
            <button
              id="begin-round1-btn"
              type="button"
              onClick={() => void onBeginRound1()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-obsidian-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              {t.beginRound1}
            </button>
          ) : (
            <p className="text-center text-sm text-slate-400">{t.waitingConstraint}</p>
          )}
        </section>
      )}

      {/* WORD ROUNDS */}
      {(view.phase === 'WORD_ROUND_1' || view.phase === 'WORD_ROUND_2') && (
        <>
          <section
            className={`surface-panel rounded-3xl p-4 ${
              isMyTurn ? 'border-amber-500/70' : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <p
                className={`font-display text-base font-bold ${
                  isMyTurn ? 'text-amber-300' : 'text-slate-200'
                }`}
              >
                {isMyTurn
                  ? t.yourTurn
                  : `${t.waitingForPlayer} ${
                      view.activePlayerId ? (view.players[view.activePlayerId]?.name ?? '') : ''
                    }`}
              </p>
              {remainingSec !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs tabular-nums ${
                    remainingSec <= 5
                      ? 'animate-pulse border border-rose-500/60 bg-rose-950/70 text-rose-300'
                      : 'bg-obsidian-900 text-amber-300'
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {remainingSec}s
                </span>
              )}
            </div>

            {isMyTurn && (
              <div className="space-y-2">
                <form onSubmit={handleClueSubmit} className="flex gap-2">
                  <input
                    id="clue-input"
                    type="text"
                    value={clue}
                    onChange={(e) => {
                      setClue(e.target.value);
                      if (error) onClearError();
                    }}
                    placeholder={t.cluePlaceholder}
                    autoFocus
                    className="min-w-0 flex-1 rounded-xl border border-obsidian-600 bg-obsidian-900 px-4 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    id="submit-clue-btn"
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-obsidian-950 hover:bg-amber-400"
                  >
                    <Send className="h-4 w-4" />
                    {t.sendClue}
                  </button>
                </form>
                {(view.config.allowOralClues || view.config.inPersonMode) && (
                  <button
                    type="button"
                    onClick={() => void onSubmitClue('')}
                    className="w-full rounded-xl border border-obsidian-600 bg-obsidian-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-200"
                  >
                    {view.config.locale === 'fr'
                      ? '🗣️ Mot dit à l’oral (passer l’écrit)'
                      : '🗣️ Said orally (skip typing)'}
                  </button>
                )}
              </div>
            )}

            {view.config.inPersonMode && view.isHost && (
              <button
                type="button"
                onClick={() => void onNextInPersonRound()}
                className="mt-3 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                {view.config.locale === 'fr'
                  ? '🔄 Manche suivante (nouveau mot, élimination gérée entre nous)'
                  : '🔄 Next round (new word, oral elimination)'}
              </button>
            )}
          </section>

          <section className="surface-panel rounded-3xl p-4">
            <TableMap
              tableOrder={view.tableOrder}
              players={view.players}
              activePlayerId={view.activePlayerId}
              firstPlayerId={view.firstPlayerId}
              compact={view.hasCenterScreen}
              showPhaseCenter={t.phaseLabels[view.phase]}
            />
          </section>
        </>
      )}

      {/* READY CHECK */}
      {view.phase === 'READY_CHECK' && (
        <section className="surface-panel space-y-4 rounded-3xl p-5 text-center">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">{t.readyTitle}</h2>
            <p className="mt-1 text-sm text-slate-400">{t.readySub}</p>
          </div>
          <p className="font-mono text-sm text-emerald-300 tabular-nums">
            {view.readyCount} / {view.humanPlayerCount}
          </p>
          <button
            id="ready-btn"
            type="button"
            onClick={() => void onSetReady(!self?.readyToVote)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
              self?.readyToVote
                ? 'border border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500 text-obsidian-950 hover:bg-amber-400'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {self?.readyToVote ? t.readyDone : t.imReady}
          </button>

          <TableMap
            tableOrder={view.tableOrder}
            players={view.players}
            activePlayerId={null}
            firstPlayerId={view.firstPlayerId}
            compact
          />
        </section>
      )}

      {/* VOTING */}
      {view.phase === 'VOTING' && (
        <section className="surface-panel space-y-4 rounded-3xl p-5">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">{t.voteTitle}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {isSpy ? t.voteSpyInstruction : t.voteInnocentInstruction}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {candidates.map((id) => {
              const p = view.players[id];
              if (!p) return null;
              const isSelected = selectedTargets.includes(id);
              const meta = AVATAR_META[p.avatar];
              const isLockedSelf = isSpy && id === view.selfId;

              return (
                <button
                  key={id}
                  id={`vote-target-${id}`}
                  type="button"
                  disabled={self?.hasVoted}
                  onClick={() => toggleTarget(id)}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                    isSelected
                      ? isSpy
                        ? 'border-rose-500 bg-rose-950/50 text-rose-100'
                        : 'border-cyan-400 bg-cyan-950/50 text-cyan-100'
                      : 'border-obsidian-700 bg-obsidian-900/70 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${meta.bg} ${meta.text} ${meta.border}`}
                  >
                    {p.isGhost ? <Ghost className="h-4 w-4" /> : initialsFromName(p.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {p.isGhost ? t.ghostLabel : p.name}
                    </p>
                    {isLockedSelf && (
                      <p className="text-[10px] font-medium text-rose-300">Auto</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {t.selectedTargets}: {selectedTargets.length} / 2
            </span>
            <span className="font-mono tabular-nums">
              {t.waitingForVotes}: {view.votedCount}/{view.humanPlayerCount}
            </span>
          </div>

          {self?.hasVoted ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-sm font-medium text-emerald-300">
              {t.voteSubmitted}
            </div>
          ) : (
            <button
              id="submit-vote-btn"
              type="button"
              disabled={selectedTargets.length !== 2}
              onClick={() => void handleVoteConfirm()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-obsidian-950 hover:bg-amber-400 disabled:opacity-40"
            >
              <ShieldAlert className="h-4 w-4" />
              {t.submitVote}
            </button>
          )}
        </section>
      )}

      {/* ROUND RESULTS & GAME OVER */}
      {(view.phase === 'ROUND_RESULTS' || view.phase === 'GAME_OVER') && view.lastRoundResult && (
        <div className="space-y-4">
          {view.phase === 'GAME_OVER' && (
            <section className="rounded-3xl border border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-obsidian-900 p-5 text-center">
              <Trophy className="mx-auto h-9 w-9 text-amber-400" />
              <h2 className="mt-2 font-display text-2xl font-bold text-amber-200">
                {t.gameOverTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-200">
                {t.winnersLabel}:{' '}
                <span className="font-bold text-white">
                  {view.winnerIds.map((id) => view.players[id]?.name ?? id).join(', ')}
                </span>
              </p>
            </section>
          )}

          <section className="surface-panel rounded-3xl p-5 text-center">
            <p className="text-xs uppercase tracking-widest text-slate-400">{t.secretWordWas}</p>
            <p className="mt-1 font-display text-3xl font-bold text-rose-300">
              {view.lastRoundResult.secretWord}
            </p>
            <p className="mt-2 text-sm text-slate-200">
              {view.lastRoundResult.spiesMatched && !view.lastRoundResult.anyInnocentFoundBoth
                ? t.spiesMatchedWin
                : view.lastRoundResult.spiesMatched && view.lastRoundResult.anyInnocentFoundBoth
                  ? t.spiesBlocked
                  : view.lastRoundResult.anyInnocentFoundBoth
                    ? t.spiesMissed
                    : t.innocentsSabotage}
            </p>
          </section>

          <section className="surface-panel rounded-3xl p-4">
            <TableMap
              tableOrder={view.tableOrder}
              players={view.players}
              activePlayerId={null}
              firstPlayerId={view.firstPlayerId}
              lastRoundResult={view.lastRoundResult}
            />
          </section>

          <section className="surface-panel rounded-3xl p-4">
            <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-slate-300">
              {t.scoreboard}
            </h3>
            <ul className="space-y-2">
              {sortedPlayers.map((p) => {
                const outcome = view.lastRoundResult?.players[p.id];
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-obsidian-700/80 bg-obsidian-900/70 px-3 py-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">{p.name}</span>
                        {outcome && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              outcome.role === 'SPY'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-cyan-500/20 text-cyan-300'
                            }`}
                          >
                            {outcome.role}
                          </span>
                        )}
                      </div>
                      {outcome && (
                        <p className="text-[11px] text-slate-400">
                          {t.reasonLabels[outcome.reasonCode]}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      {outcome && outcome.pointsDelta > 0 && (
                        <span className="text-xs font-bold text-emerald-300">
                          +{outcome.pointsDelta}
                        </span>
                      )}
                      <span className="rounded-lg bg-obsidian-700 px-2.5 py-1 text-sm font-bold text-amber-300">
                        {p.score}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {view.isHost && (
            <button
              id="next-round-btn"
              type="button"
              onClick={() =>
                void (view.phase === 'GAME_OVER' ? onRestart() : onNextRound())
              }
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-4 font-display text-sm font-bold uppercase tracking-wider text-obsidian-950 hover:bg-amber-400"
            >
              {view.phase === 'GAME_OVER' ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  {t.playAgain}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  {t.nextRound}
                </>
              )}
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200"
        >
          {t.errors[error]}
        </div>
      )}
    </div>
  );
}
