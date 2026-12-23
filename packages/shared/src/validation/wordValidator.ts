import type { WordValidationResult } from '../types/index.js';

const MAX_WORD_LENGTH = 32;
// Allows letters (including accented Latin characters), digits, hyphen, and apostrophe.
const ALLOWED_WORD_REGEX = /^[\p{L}\p{N}'’-]+$/u;

export function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/-/g, '')
    .replace(/\s+/g, '');
}

export function validateClueWord(
  rawWord: string,
  options?: { secretWord?: string | null; isSpy?: boolean }
): WordValidationResult {
  const trimmed = rawWord.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'WORD_EMPTY' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, normalized: normalizeWord(trimmed), error: 'WORD_MULTIPLE' };
  }
  if (trimmed.length > MAX_WORD_LENGTH) {
    return { valid: false, normalized: normalizeWord(trimmed), error: 'WORD_TOO_LONG' };
  }
  if (!ALLOWED_WORD_REGEX.test(trimmed)) {
    return { valid: false, normalized: normalizeWord(trimmed), error: 'WORD_INVALID_CHARS' };
  }

  const normalized = normalizeWord(trimmed);
  if (!normalized) {
    return { valid: false, normalized: '', error: 'WORD_INVALID_CHARS' };
  }

  if (options?.isSpy && options.secretWord) {
    const normalizedSecret = normalizeWord(options.secretWord);
    if (
      normalizedSecret.length > 0 &&
      (normalized === normalizedSecret || normalized.includes(normalizedSecret))
    ) {
      return { valid: false, normalized, error: 'WORD_CONTAINS_SECRET' };
    }
  }

  return { valid: true, normalized };
}
