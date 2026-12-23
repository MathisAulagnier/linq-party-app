import { QRCodeSVG } from 'qrcode.react';
import { LogOut, Sparkles, Sun, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { TableDisplayClientView } from '@linq/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { LangToggle } from '../components/LangToggle.js';
import { TableMap } from '../components/TableMap.js';
import { useWakeLock } from '../hooks/useWakeLock.js';
import { useJoinUrl } from '../hooks/useJoinUrl.js';

interface TableDisplayViewProps {
  view: TableDisplayClientView;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onLeave: () => Promise<void>;
}

export function TableDisplayView({
  view,
  soundEnabled,
  onToggleSound,
  onLeave,
}: TableDisplayViewProps) {
  const { t } = useI18n();
  const wakeLockActive = useWakeLock(true);
  const { joinUrl } = useJoinUrl(view.roomCode);

  const constraintText = view.missionConstraint
    ? view.missionConstraint[view.config.locale]
    : null;

  const sortedPlayers = [...view.tableOrder]
    .map((id) => view.players[id]!)
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  return (
    <div className="flex min-h-screen w-full flex-col justify-between px-4 py-4 sm:px-8 sm:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-2xl font-bold tracking-[0.14em] text-slate-50">
            {t.appName}
          </span>
          <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 font-mono text-lg font-bold tracking-[0.22em] text-amber-300">
            {view.roomCode}
          </span>
          <span className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t.roundLabel} {view.roundNumber} · {t.phaseLabels[view.phase]}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {wakeLockActive && (
            <span className="hidden items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 sm:inline-flex">
              <Sun className="h-3 w-3" />
              {t.wakeLockOn}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? t.soundOn : t.soundOff}
            className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-amber-400" /> : <VolumeX className="h-3.5 w-3.5 text-slate-500" />}
            <span className="hidden sm:inline">{soundEnabled ? t.soundOn : t.soundOff}</span>
          </button>
          <LangToggle />
          <button
            type="button"
            onClick={() => void onLeave()}
            aria-label={t.leaveRoom}
            className="rounded-lg border border-obsidian-700 bg-obsidian-850 p-1.5 text-slate-400 hover:text-slate-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {constraintText && (
        <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/10 px-5 py-2 text-sm font-semibold text-amber-200">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span>{t.missionConstraintLabel}:</span>
          <span className="text-white">{constraintText}</span>
        </div>
      )}

      <main className="my-4 flex flex-1 items-center justify-center">
        {view.phase === 'LOBBY' ? (
          <div className="surface-panel flex flex-col items-center gap-6 rounded-3xl p-8 text-center sm:flex-row sm:gap-10 sm:text-left">
            <div className="rounded-3xl bg-white p-4 shadow-xl">
              <QRCodeSVG value={joinUrl} size={196} level="M" />
            </div>
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
                {t.scanToJoin}
              </p>
              <p className="font-mono text-6xl font-bold tracking-[0.22em] text-amber-400">
                {view.roomCode}
              </p>
              <p className="text-base text-slate-300">
                {t.playersCount}:{' '}
                <span className="font-bold text-white tabular-nums">
                  {view.humanPlayerCount} / {view.config.maxPlayers}
                </span>
              </p>
              <p className="rounded-lg border border-obsidian-700 bg-obsidian-900/70 px-3 py-1.5 font-mono text-xs text-cyan-300">
                {joinUrl}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[1fr_280px]">
            <div className="flex flex-col items-center gap-3">
              {(view.phase === 'ROUND_RESULTS' || view.phase === 'GAME_OVER') &&
                view.lastRoundResult && (
                  <div className="rounded-2xl border border-rose-500/50 bg-rose-950/50 px-6 py-2.5 text-center">
                    <span className="text-xs uppercase tracking-widest text-rose-200/80">
                      {t.secretWordWas}:{' '}
                    </span>
                    <span className="font-display text-2xl font-bold text-white">
                      {view.lastRoundResult.secretWord}
                    </span>
                  </div>
                )}

              <TableMap
                tableOrder={view.tableOrder}
                players={view.players}
                activePlayerId={view.activePlayerId}
                firstPlayerId={view.firstPlayerId}
                lastRoundResult={view.lastRoundResult}
                large
                showPhaseCenter={
                  view.phase === 'VOTING'
                    ? `${view.votedCount}/${view.humanPlayerCount}`
                    : view.phase === 'READY_CHECK'
                      ? `${view.readyCount}/${view.humanPlayerCount}`
                      : t.phaseLabels[view.phase]
                }
              />
            </div>

            <aside className="surface-panel rounded-3xl p-5">
              {view.phase === 'GAME_OVER' && (
                <div className="mb-4 rounded-2xl border border-amber-400/50 bg-amber-500/15 p-3 text-center">
                  <Trophy className="mx-auto h-6 w-6 text-amber-400" />
                  <p className="mt-1 font-display text-sm font-bold text-amber-200">
                    {view.winnerIds.map((id) => view.players[id]?.name ?? id).join(', ')}
                  </p>
                </div>
              )}

              <h2 className="mb-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                {t.scoreboard}
              </h2>
              <ul className="space-y-2">
                {sortedPlayers.map((p) => {
                  const outcome = view.lastRoundResult?.players[p.id];
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-obsidian-700/70 bg-obsidian-900/70 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-100">{p.name}</p>
                        {outcome && (
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              outcome.role === 'SPY' ? 'text-rose-300' : 'text-cyan-300'
                            }`}
                          >
                            {outcome.role}
                          </span>
                        )}
                      </div>
                      <span className="rounded-lg bg-obsidian-700 px-2.5 py-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                        {p.score}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
