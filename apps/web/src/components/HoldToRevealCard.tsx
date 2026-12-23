import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ShieldCheck, Fingerprint } from 'lucide-react';
import type { SecretRole } from '@linq/shared';
import { useI18n } from '../i18n/I18nContext.js';

interface HoldToRevealCardProps {
  role: SecretRole | null;
  secretWord: string | null;
  innocentHintName: string | null;
  onFirstReveal?: () => void;
}

export function HoldToRevealCard({
  role,
  secretWord,
  innocentHintName,
  onFirstReveal,
}: HoldToRevealCardProps) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  const handleDown = () => {
    setRevealed(true);
    if (!hasOpened) {
      setHasOpened(true);
      onFirstReveal?.();
    }
  };

  const handleUp = () => setRevealed(false);

  const isSpy = role === 'SPY';

  return (
    <motion.button
      id="hold-to-reveal-card"
      type="button"
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerLeave={handleUp}
      onPointerCancel={handleUp}
      whileTap={{ scale: 0.985 }}
      className={`no-select relative w-full overflow-hidden rounded-2xl border p-6 text-center transition-colors duration-200 ${
        revealed
          ? isSpy
            ? 'border-rose-500/70 bg-gradient-to-b from-rose-950/60 to-obsidian-900'
            : 'border-cyan-400/70 bg-gradient-to-b from-cyan-950/50 to-obsidian-900'
          : 'border-obsidian-600/80 bg-obsidian-800/90 hover:border-amber-500/50'
      }`}
    >
      {!revealed ? (
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
            <Fingerprint className="h-7 w-7" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold text-slate-100">
              {t.holdToRevealTitle}
            </p>
            <p className="mt-1 text-sm text-slate-400">{t.holdToRevealSub}</p>
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
            <Eye className="h-3.5 w-3.5" />
            <span>{t.holdToRevealSub}</span>
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.14 }}
          className="flex flex-col items-center gap-3 py-3"
        >
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-bold tracking-[0.18em] ${
              isSpy
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                : 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
            }`}
          >
            {isSpy ? <Eye className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            {isSpy ? t.youAreSpy : t.youAreInnocent}
          </div>

          {isSpy ? (
            <>
              <p className="mt-1 text-xs uppercase tracking-widest text-rose-200/70">
                {t.secretWordLabel}
              </p>
              <p className="font-display text-4xl font-bold tracking-tight text-white">
                {secretWord ?? '—'}
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-slate-300">
                {t.spyInstruction}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-slate-200">
                {t.innocentInstruction}
              </p>
              {innocentHintName && (
                <div className="mt-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
                  <span className="font-semibold">{t.innocentHintLabel}:</span> {innocentHintName}
                </div>
              )}
            </>
          )}

          <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
            <EyeOff className="h-3 w-3" />
            <span>{t.releaseToHide}</span>
          </div>
        </motion.div>
      )}
    </motion.button>
  );
}
