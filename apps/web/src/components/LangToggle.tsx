import { useI18n } from '../i18n/I18nContext.js';

export function LangToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <div
      className="inline-flex items-center rounded-lg border border-obsidian-600/80 bg-obsidian-850 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language"
    >
      <button
        id="lang-btn-fr"
        type="button"
        onClick={() => setLocale('fr')}
        className={`rounded-md px-2.5 py-1 transition-colors ${
          locale === 'fr'
            ? 'bg-amber-500 text-obsidian-950'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        FR
      </button>
      <button
        id="lang-btn-en"
        type="button"
        onClick={() => setLocale('en')}
        className={`rounded-md px-2.5 py-1 transition-colors ${
          locale === 'en'
            ? 'bg-amber-500 text-obsidian-950'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        EN
      </button>
    </div>
  );
}
