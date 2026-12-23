import type { AvatarId } from '@linq/shared';

export interface AvatarMeta {
  id: AvatarId;
  bg: string;
  text: string;
  border: string;
  glyph: string;
}

export const AVATAR_META: Record<AvatarId, AvatarMeta> = {
  amber_fox: {
    id: 'amber_fox',
    bg: 'bg-amber-500/20',
    text: 'text-amber-300',
    border: 'border-amber-400/50',
    glyph: 'AF',
  },
  cyan_owl: {
    id: 'cyan_owl',
    bg: 'bg-cyan-500/20',
    text: 'text-cyan-300',
    border: 'border-cyan-400/50',
    glyph: 'CO',
  },
  emerald_lynx: {
    id: 'emerald_lynx',
    bg: 'bg-emerald-500/20',
    text: 'text-emerald-300',
    border: 'border-emerald-400/50',
    glyph: 'EL',
  },
  crimson_raven: {
    id: 'crimson_raven',
    bg: 'bg-rose-500/20',
    text: 'text-rose-300',
    border: 'border-rose-400/50',
    glyph: 'CR',
  },
  slate_wolf: {
    id: 'slate_wolf',
    bg: 'bg-slate-500/25',
    text: 'text-slate-200',
    border: 'border-slate-400/45',
    glyph: 'SW',
  },
  gold_falcon: {
    id: 'gold_falcon',
    bg: 'bg-yellow-500/20',
    text: 'text-yellow-300',
    border: 'border-yellow-400/50',
    glyph: 'GF',
  },
  teal_viper: {
    id: 'teal_viper',
    bg: 'bg-teal-500/20',
    text: 'text-teal-300',
    border: 'border-teal-400/50',
    glyph: 'TV',
  },
  coral_moth: {
    id: 'coral_moth',
    bg: 'bg-orange-500/20',
    text: 'text-orange-300',
    border: 'border-orange-400/50',
    glyph: 'CM',
  },
};

export function initialsFromName(name: string): string {
  const clean = name.trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
