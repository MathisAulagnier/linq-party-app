import { describe, expect, it } from 'vitest';
import {
  MISSION_CONSTRAINTS,
  SECRET_WORDS_BY_LOCALE,
  normalizeWord,
  validateClueWord,
} from '../index.js';

describe('dictionaries', () => {
  it('provides at least 250 unique words in FR and EN', () => {
    expect(SECRET_WORDS_BY_LOCALE.fr.length).toBeGreaterThanOrEqual(250);
    expect(SECRET_WORDS_BY_LOCALE.en.length).toBeGreaterThanOrEqual(250);
  });

  it('provides at least 20 bilingual Mission Chief constraints', () => {
    expect(MISSION_CONSTRAINTS.length).toBeGreaterThanOrEqual(20);
    for (const c of MISSION_CONSTRAINTS) {
      expect(c.id.length).toBeGreaterThan(0);
      expect(c.fr.length).toBeGreaterThan(0);
      expect(c.en.length).toBeGreaterThan(0);
    }
  });
});

describe('wordValidator', () => {
  it('normalizes accents, case, hyphens and apostrophes', () => {
    expect(normalizeWord('Écoute-moi')).toBe('ecoutemoi');
    expect(normalizeWord("l'Île")).toBe('lile');
    expect(normalizeWord('  ChâTeAu  ')).toBe('chateau');
  });

  it('accepts single words, proper nouns, hyphenated words and apostrophes', () => {
    expect(validateClueWord('Paris').valid).toBe(true);
    expect(validateClueWord('Arc-en-ciel').valid).toBe(true);
    expect(validateClueWord("d'or").valid).toBe(true);
    expect(validateClueWord('Étoile').valid).toBe(true);
  });

  it('rejects empty, multiple words, invalid chars and overly long words', () => {
    expect(validateClueWord('   ')).toMatchObject({ valid: false, error: 'WORD_EMPTY' });
    expect(validateClueWord('deux mots')).toMatchObject({ valid: false, error: 'WORD_MULTIPLE' });
    expect(validateClueWord('foo!bar')).toMatchObject({ valid: false, error: 'WORD_INVALID_CHARS' });
    expect(validateClueWord('a'.repeat(40))).toMatchObject({ valid: false, error: 'WORD_TOO_LONG' });
  });

  it('forbids spies from writing the secret word or a word containing it (accent/case insensitive)', () => {
    expect(validateClueWord('Chaise', { secretWord: 'Chaise', isSpy: true })).toMatchObject({
      valid: false,
      error: 'WORD_CONTAINS_SECRET',
    });
    expect(validateClueWord('chaises', { secretWord: 'Chaise', isSpy: true })).toMatchObject({
      valid: false,
      error: 'WORD_CONTAINS_SECRET',
    });
    expect(validateClueWord('éclaireur', { secretWord: 'Éclair', isSpy: true })).toMatchObject({
      valid: false,
      error: 'WORD_CONTAINS_SECRET',
    });
    // Innocents are not restricted against accidental matches
    expect(validateClueWord('Chaise', { secretWord: 'Chaise', isSpy: false }).valid).toBe(true);
  });
});
