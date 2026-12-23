import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Crown,
  LogOut,
  Monitor,
  Play,
  Settings2,
  UserX,
} from 'lucide-react';
import type { GameErrorCode, PlayerClientView, RoomConfig } from '@linq/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { LangToggle } from '../components/LangToggle.js';
import { AVATAR_META, initialsFromName } from '../utils/avatars.js';
import { useJoinUrl } from '../hooks/useJoinUrl.js';

interface LobbyViewProps {
  view: PlayerClientView;
  error: GameErrorCode | null;
  onUpdateConfig: (patch: Partial<RoomConfig>) => Promise<unknown>;
  onReorderTable: (order: string[]) => Promise<unknown>;
  onKickPlayer: (playerId: string) => Promise<unknown>;
  onStartGame: () => Promise<unknown>;
  onLeave: () => Promise<void>;
}

export function LobbyView({
  view,
  error,
  onUpdateConfig,
  onReorderTable,
  onKickPlayer,
  onStartGame,
  onLeave,
}: LobbyViewProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const { joinUrl } = useJoinUrl(view.roomCode);
  const canStart = view.isHost && view.humanPlayerCount >= view.config.minPlayers;

  const handleCopy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(view.roomCode);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = view.roomCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const moveSeat = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= view.tableOrder.length) return;
    const next = [...view.tableOrder];
    const tmp = next[index]!;
    next[index] = next[target]!;
    next[target] = tmp;
    void onReorderTable(next);
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-5 px-4 py-5 pb-10">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => void onLeave()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500"
        >
          <LogOut className="h-3.5 w-3.5" />
          {t.leaveRoom}
        </button>
        <div className="flex items-center gap-2">
          {view.hasCenterScreen && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <Monitor className="h-3 w-3" />
              {t.centerScreenLabel}
            </span>
          )}
          <LangToggle />
        </div>
      </header>

      {/* Room code & QR card */}
      <section className="surface-panel flex items-center justify-between gap-4 rounded-3xl p-5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-slate-400">
            {t.roomCodeLabel}
          </p>
          <p
            id="lobby-room-code"
            className="mt-1 font-mono text-4xl font-bold tracking-[0.22em] text-amber-400"
          >
            {view.roomCode}
          </p>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-obsidian-600 bg-obsidian-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/60"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t.copied : t.copyCode}
          </button>
          <p className="mt-2 truncate font-mono text-[11px] text-slate-400">
            {joinUrl}
          </p>
        </div>

        <div className="shrink-0 rounded-2xl bg-white p-2.5 shadow-md">
          <QRCodeSVG value={joinUrl} size={96} level="M" />
        </div>
      </section>

      {/* Seating order list */}
      <section className="surface-panel rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              {t.tableOrderTitle} ({view.humanPlayerCount}/{view.config.maxPlayers})
            </h2>
            <p className="text-xs text-slate-400">{t.tableOrderHint}</p>
          </div>
        </div>

        <ul className="space-y-2">
          {view.tableOrder.map((id, idx) => {
            const p = view.players[id];
            if (!p) return null;
            const meta = AVATAR_META[p.avatar];
            return (
              <li
                key={id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-obsidian-700/80 bg-obsidian-900/70 px-3 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-center font-mono text-xs text-slate-500">
                    {idx + 1}
                  </span>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${meta.bg} ${meta.text} ${meta.border}`}
                  >
                    {initialsFromName(p.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-100">
                        {p.name}
                      </span>
                      {p.isHost && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          <Crown className="h-2.5 w-2.5" />
                          {t.hostBadge}
                        </span>
                      )}
                      {!p.connected && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          {t.offlineBadge}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {view.isHost && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSeat(idx, -1)}
                      disabled={idx === 0}
                      aria-label={t.moveUp}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-700 hover:text-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSeat(idx, 1)}
                      disabled={idx === view.tableOrder.length - 1}
                      aria-label={t.moveDown}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-700 hover:text-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {id !== view.selfId && (
                      <button
                        type="button"
                        onClick={() => void onKickPlayer(id)}
                        aria-label={t.kick}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-950/60 hover:text-rose-200"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Host settings */}
      <section className="surface-panel rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Settings2 className="h-4 w-4 text-amber-400" />
          <h2>{t.hostSettings}</h2>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">{t.roomLanguageLabel}</span>
            <div className="inline-flex gap-1 rounded-lg bg-obsidian-900 p-0.5 text-xs font-semibold">
              {(['fr', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={!view.isHost}
                  onClick={() => void onUpdateConfig({ locale: l })}
                  className={`rounded-md px-2.5 py-1 uppercase ${
                    view.config.locale === l
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-400'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300">{t.targetScore}</span>
            <div className="inline-flex gap-1 rounded-lg bg-obsidian-900 p-0.5 text-xs font-semibold">
              {[3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  disabled={!view.isHost}
                  onClick={() => void onUpdateConfig({ targetScore: score })}
                  className={`rounded-md px-3 py-1 tabular-nums ${
                    view.config.targetScore === score
                      ? 'bg-amber-500 text-obsidian-950'
                      : 'text-slate-400'
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300">{t.turnTimer}</span>
            <div className="inline-flex gap-1 rounded-lg bg-obsidian-900 p-0.5 text-xs font-semibold">
              {[0, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!view.isHost}
                  onClick={() => void onUpdateConfig({ turnTimerSec: sec })}
                  className={`rounded-md px-2 py-1 tabular-nums ${
                    view.config.turnTimerSec === sec
                      ? 'bg-amber-500 text-obsidian-950'
                      : 'text-slate-400'
                  }`}
                >
                  {sec === 0 ? t.timerOff : `${sec}s`}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between py-1">
            <span className="text-slate-300">{t.missionChiefOption}</span>
            <input
              type="checkbox"
              disabled={!view.isHost}
              checked={view.config.enableMissionChief}
              onChange={(e) => void onUpdateConfig({ enableMissionChief: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-1">
            <span className="text-slate-300">{t.sevenEightHintOption}</span>
            <input
              type="checkbox"
              disabled={!view.isHost}
              checked={view.config.enableSevenEightHint}
              onChange={(e) => void onUpdateConfig({ enableSevenEightHint: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-1">
            <span className="text-slate-300">
              {view.config.locale === 'fr'
                ? 'Indices à l’oral possibles (pas obligé d’écrire)'
                : 'Allow oral clues (typing optional)'}
            </span>
            <input
              type="checkbox"
              disabled={!view.isHost}
              checked={view.config.allowOralClues}
              onChange={(e) => void onUpdateConfig({ allowOralClues: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-1">
            <span className="text-slate-300">
              {view.config.locale === 'fr'
                ? 'Mode présentiel (autour d’une table, élimination entre nous)'
                : 'In-person mode (around a table, oral elimination)'}
            </span>
            <input
              type="checkbox"
              disabled={!view.isHost}
              checked={view.config.inPersonMode}
              onChange={(e) =>
                void onUpdateConfig({
                  inPersonMode: e.target.checked,
                  allowOralClues: e.target.checked ? true : view.config.allowOralClues,
                })
              }
              className="h-4 w-4 accent-amber-500"
            />
          </label>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200"
        >
          {t.errors[error]}
        </div>
      )}

      {view.isHost ? (
        <button
          id="lobby-start-btn"
          type="button"
          disabled={!canStart}
          onClick={() => void onStartGame()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-4 font-display text-base font-bold uppercase tracking-wider text-obsidian-950 shadow-lg transition-all hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-4 w-4 fill-current" />
          {t.startGame}
        </button>
      ) : (
        <p className="text-center text-sm text-slate-400">{t.waitingForHost}</p>
      )}
    </div>
  );
}
