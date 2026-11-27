export const SCORE_LIMIT = 5;
export const NAME_LIMIT = 24;

export function normalizeName(value) {
  if (typeof value !== 'string') return null;
  const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  return name.length <= NAME_LIMIT && /[\p{L}\p{N}]/u.test(name) && /^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(name)
    ? name
    : null;
}

export function isScore(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 24 * 60 * 60 * 100;
}

export function rankScores(entries) {
  return [...entries].sort((a, b) => b.time - a.time).slice(0, SCORE_LIMIT);
}

export function qualifies(time, scores) {
  return isScore(time) && (scores.length < SCORE_LIMIT || time > scores.at(-1).time);
}

export function formatScore(time) {
  const pad = (value) => String(value).padStart(2, '0');
  return pad(Math.floor(time / 6000)) + ':' + pad(Math.floor(time / 100) % 60) + '.' + pad(time % 100);
}
