import { useState } from 'react';
import { motion } from 'framer-motion';
import { Monitor, Plus, ArrowRight, Radio } from 'lucide-react';
import { AVATAR_IDS, type AvatarId, type GameErrorCode, type Locale } from '@linq/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { LangToggle } from '../components/LangToggle.js';
import { AVATAR_META } from '../utils/avatars.js';

interface HomeViewProps {
  connected: boolean;
  error: GameErrorCode | null;
  onClearError: () => void;
  onCreate: (payload: { name: string; avatar: AvatarId; locale: Locale }) => Promise<void>;
  onJoinPlayer: (payload: { roomCode: string; name: string; avatar: AvatarId }) => Promise<void>;
  onJoinDisplay: (roomCode: string) => Promise<void>;
}

type HomeTab = 'create' | 'join' | 'display';

function getInitialRoomCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase().slice(0, 4);
  } catch {
    return '';
  }
}

export function HomeView({
  connected,
  error,
  onClearError,
  onCreate,
  onJoinPlayer,
  onJoinDisplay,
}: HomeViewProps) {
  const { locale, t } = useI18n();
  const initialCode = getInitialRoomCode();
  const [tab, setTab] = useState<HomeTab>(initialCode ? 'join' : 'create');
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState(initialCode);
  const [avatar, setAvatar] = useState<AvatarId>(AVATAR_IDS[0]!);
  const [roomLocale, setRoomLocale] = useState<Locale>(locale);
  const [hostRole, setHostRole] = useState<'HOST_PLAYER' | 'TABLE_DISPLAY'>('HOST_PLAYER');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    setSubmitting(true);
    try {
      if (tab === 'create') {
        await onCreate(
          hostRole === 'TABLE_DISPLAY'
            ? { locale: roomLocale, role: 'TABLE_DISPLAY' }
            : { name, avatar, locale: roomLocale, role: 'HOST_PLAYER' }
        );
      } else if (tab === 'join') {
        await onJoinPlayer({ roomCode: roomCode.toUpperCase(), name, avatar });
      } else {
        await onJoinDisplay(roomCode.toUpperCase());
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Radio className={`h-3.5 w-3.5 ${connected ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{connected ? 'Live' : t.connecting}</span>
        </div>
        <LangToggle />
      </header>

      <main className="my-auto py-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-8 text-center"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-obsidian-600/80 bg-obsidian-850 shadow-lg">
            <svg viewBox="0 0 64 64" className="h-9 w-9" fill="none" aria-hidden="true">
              <circle cx="22" cy="32" r="10" stroke="#F59E0B" strokeWidth="4.5" />
              <circle cx="42" cy="32" r="10" stroke="#22D3EE" strokeWidth="4.5" />
              <line x1="29" y1="32" x2="35" y2="32" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="font-display text-5xl font-bold tracking-[0.14em] text-slate-50">
            {t.appName}
          </h1>
          <p className="mt-2 text-sm text-slate-400">{t.tagline}</p>
        </motion.div>

        <div className="surface-panel overflow-hidden rounded-3xl p-5">
          {/* Tabs */}
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-obsidian-700 bg-obsidian-900/90 p-1 text-xs font-semibold">
            {(
              [
                { id: 'create', label: t.createRoom, icon: Plus },
                { id: 'join', label: t.joinRoom, icon: ArrowRight },
                { id: 'display', label: t.joinAsDisplay, icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`home-tab-${id}`}
                type="button"
                onClick={() => {
                  setTab(id);
                  onClearError();
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 transition-colors ${
                  tab === id
                    ? 'bg-amber-500 text-obsidian-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab !== 'create' && (
              <div>
                <label
                  htmlFor="input-room-code"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                >
                  {t.roomCodeLabel}
                </label>
                <input
                  id="input-room-code"
                  type="text"
                  maxLength={4}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder={t.roomCodePlaceholder}
                  autoCapitalize="characters"
                  className="w-full rounded-xl border border-obsidian-600 bg-obsidian-900 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-amber-300 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
            )}

            {tab === 'create' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHostRole('HOST_PLAYER')}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                    hostRole === 'HOST_PLAYER'
                      ? 'border-amber-500/70 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-obsidian-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {locale === 'fr' ? '🎮 Host + Joueur' : '🎮 Host + Player'}
                </button>
                <button
                  type="button"
                  onClick={() => setHostRole('TABLE_DISPLAY')}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                    hostRole === 'TABLE_DISPLAY'
                      ? 'border-amber-500/70 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-obsidian-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {locale === 'fr' ? '📺 Écran central seul' : '📺 Center Screen Only'}
                </button>
              </div>
            )}

            {(tab === 'join' || (tab === 'create' && hostRole === 'HOST_PLAYER')) && (
              <>
                <div>
                  <label
                    htmlFor="input-player-name"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    {t.playerNameLabel}
                  </label>
                  <input
                    id="input-player-name"
                    type="text"
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.playerNamePlaceholder}
                    className="w-full rounded-xl border border-obsidian-600 bg-obsidian-900 px-4 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                    {t.avatarLabel}
                  </span>
                  <div className="grid grid-cols-8 gap-1.5">
                    {AVATAR_IDS.map((id) => {
                      const meta = AVATAR_META[id];
                      const selected = avatar === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setAvatar(id)}
                          aria-label={id}
                          className={`flex h-9 w-full items-center justify-center rounded-lg border text-[11px] font-bold transition-transform ${
                            meta.bg
                          } ${meta.text} ${
                            selected
                              ? 'scale-105 border-amber-400 ring-2 ring-amber-400/40'
                              : `${meta.border} opacity-65 hover:opacity-100`
                          }`}
                        >
                          {meta.glyph}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {tab === 'create' && (
              <div className="flex items-center justify-between rounded-xl border border-obsidian-700 bg-obsidian-900/70 px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-300">{t.roomLanguageLabel}</span>
                <div className="inline-flex gap-1 rounded-lg bg-obsidian-800 p-0.5 text-xs font-semibold">
                  {(['fr', 'en'] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setRoomLocale(l)}
                      className={`rounded-md px-2.5 py-1 uppercase transition-colors ${
                        roomLocale === l
                          ? 'bg-cyan-500/20 text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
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

            <button
              id="home-submit-btn"
              type="submit"
              disabled={!connected || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-obsidian-950 transition-all hover:bg-amber-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {tab === 'create'
                ? t.createRoom
                : tab === 'join'
                  ? t.joinRoom
                  : t.joinAsDisplay}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-500">
        {t.minPlayersHint}
      </footer>
    </div>
  );
}
