import { motion } from 'framer-motion';
import { Ghost, Check, WifiOff } from 'lucide-react';
import {
  GHOST_PLAYER_ID,
  type PublicPlayerView,
  type RoundResult,
} from '@linq/shared';
import { AVATAR_META, initialsFromName } from '../utils/avatars.js';
import { useI18n } from '../i18n/I18nContext.js';

interface TableMapProps {
  tableOrder: string[];
  players: Record<string, PublicPlayerView>;
  activePlayerId: string | null;
  firstPlayerId: string | null;
  lastRoundResult?: RoundResult | null;
  compact?: boolean;
  large?: boolean;
  showPhaseCenter?: string;
}

interface Point {
  x: number;
  y: number;
}

function getSeatPosition(index: number, total: number, radiusPct: number): Point {
  const angle = -Math.PI / 2 + (index / Math.max(1, total)) * Math.PI * 2;
  return {
    x: 50 + Math.cos(angle) * radiusPct,
    y: 50 + Math.sin(angle) * radiusPct,
  };
}

export function TableMap({
  tableOrder,
  players,
  activePlayerId,
  firstPlayerId,
  lastRoundResult = null,
  compact = false,
  large = false,
  showPhaseCenter,
}: TableMapProps) {
  const { t } = useI18n();
  const hasGhost = Boolean(players[GHOST_PLAYER_ID]);
  const radiusPct = compact ? 37 : large ? 38 : 37;

  const positions = new Map<string, Point>();
  tableOrder.forEach((id, idx) => {
    positions.set(id, getSeatPosition(idx, tableOrder.length, radiusPct));
  });
  if (hasGhost) {
    positions.set(GHOST_PLAYER_ID, { x: 50, y: 50 });
  }

  const spySet = new Set(lastRoundResult?.spyIds ?? []);

  return (
    <div
      className={`relative mx-auto w-full ${
        large ? 'max-w-[720px] aspect-square max-h-[68vh]' : compact ? 'max-w-[340px] aspect-square' : 'max-w-[420px] aspect-square'
      }`}
    >
      {/* Subtle table ring */}
      <div className="pointer-events-none absolute inset-[13%] rounded-full border border-obsidian-600/60 bg-obsidian-850/45 shadow-inner" />
      <div className="pointer-events-none absolute inset-[23%] rounded-full border border-dashed border-obsidian-700/70" />

      {/* Animated SVG accusation arrows during reveal */}
      {lastRoundResult && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <defs>
            <marker
              id="arrow-spy"
              markerWidth="4"
              markerHeight="4"
              refX="3.2"
              refY="2"
              orient="auto"
            >
              <path d="M0,0 L4,2 L0,4 Z" fill="#F43F5E" />
            </marker>
            <marker
              id="arrow-innocent"
              markerWidth="4"
              markerHeight="4"
              refX="3.2"
              refY="2"
              orient="auto"
            >
              <path d="M0,0 L4,2 L0,4 Z" fill="#22D3EE" />
            </marker>
          </defs>
          {Object.values(lastRoundResult.players).flatMap((outcome) => {
            if (!outcome.voteTargets) return [];
            const from = positions.get(outcome.id);
            if (!from) return [];
            return outcome.voteTargets
              .filter((targetId) => targetId !== outcome.id)
              .map((targetId) => {
                const to = positions.get(targetId);
                if (!to) return null;
                const isSpy = outcome.role === 'SPY';
                return (
                  <motion.path
                    key={`${outcome.id}-${targetId}`}
                    d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                    stroke={isSpy ? '#F43F5E' : '#22D3EE'}
                    strokeOpacity={isSpy ? 0.85 : 0.45}
                    strokeWidth={isSpy ? 0.9 : 0.55}
                    strokeDasharray={isSpy ? 'none' : '1.6 1.2'}
                    markerEnd={isSpy ? 'url(#arrow-spy)' : 'url(#arrow-innocent)'}
                    fill="none"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                  />
                );
              });
          })}
        </svg>
      )}

      {/* Center slot: either Ghost player or status text */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
        {hasGhost ? (
          <div
            className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-2 ${
              spySet.has(GHOST_PLAYER_ID)
                ? 'border-rose-500/70 bg-rose-950/70'
                : 'border-obsidian-600/80 bg-obsidian-800/90'
            }`}
          >
            <Ghost className={`${large ? 'h-7 w-7' : 'h-5 w-5'} text-slate-300`} />
            <span className="text-[11px] font-semibold text-slate-200">{t.ghostLabel}</span>
          </div>
        ) : showPhaseCenter ? (
          <div className="px-3 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-500">
              {showPhaseCenter}
            </p>
          </div>
        ) : null}
      </div>

      {/* Player seats */}
      {tableOrder.map((id, idx) => {
        const player = players[id];
        if (!player) return null;
        const pos = getSeatPosition(idx, tableOrder.length, radiusPct);
        const avatar = AVATAR_META[player.avatar];
        const isActive = activePlayerId === id;
        const isFirst = firstPlayerId === id;
        const isRevealedSpy = lastRoundResult ? spySet.has(id) : false;
        const outcome = lastRoundResult?.players[id];

        return (
          <motion.div
            key={id}
            layout
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          >
            <div className="flex flex-col items-center">
              <div className="relative">
                <div
                  className={`flex items-center justify-center rounded-full border-2 font-display font-bold transition-all ${
                    large ? 'h-16 w-16 text-lg' : compact ? 'h-10 w-10 text-xs' : 'h-12 w-12 text-sm'
                  } ${avatar.bg} ${avatar.text} ${
                    isRevealedSpy
                      ? 'border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                      : isActive
                        ? 'border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.5)] scale-105'
                        : avatar.border
                  }`}
                >
                  {initialsFromName(player.name)}
                </div>

                {isFirst && (
                  <span className="absolute -right-2 -top-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-obsidian-950">
                    {t.firstPlayerBadge}
                  </span>
                )}

                {player.readyToVote && !lastRoundResult && (
                  <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-obsidian-950">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}

                {!player.connected && (
                  <span className="absolute -bottom-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-white">
                    <WifiOff className="h-2.5 w-2.5" />
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-1 whitespace-nowrap">
                <span className={`${large ? 'text-sm' : 'text-xs'} font-semibold text-slate-100`}>
                  {player.name}
                </span>
                <span className="rounded bg-obsidian-700/90 px-1 font-mono text-[10px] text-amber-300 tabular-nums">
                  {player.score}
                </span>
                {outcome && outcome.pointsDelta > 0 && (
                  <span className="rounded bg-emerald-500/20 px-1 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
                    +{outcome.pointsDelta}
                  </span>
                )}
              </div>

              {/* Clue words */}
              {player.words.length > 0 && (
                <div className="mt-1 flex flex-col items-center gap-0.5">
                  {player.words.map((word, wIdx) => (
                    <span
                      key={wIdx}
                      className={`rounded-md border px-1.5 py-0.5 font-medium ${
                        large ? 'text-xs' : 'text-[10px]'
                      } ${
                        isRevealedSpy
                          ? 'border-rose-500/40 bg-rose-950/60 text-rose-100'
                          : 'border-obsidian-600/80 bg-obsidian-800/95 text-slate-200'
                      }`}
                    >
                      {word}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
