import { scopedKey, readJson, writeJson } from './storage';

// The last calendar we saw, shown instantly on the next visit while a fresh
// copy loads in the background. Older copies are not worth showing.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const key = (calendarUrl) => scopedKey('ics:v2', calendarUrl);

export function getCachedIcs(calendarUrl) {
  const entry = readJson(key(calendarUrl));
  if (!entry || typeof entry.ics !== 'string' || typeof entry.ts !== 'number') return null;
  if (Date.now() - entry.ts > MAX_AGE_MS) return null;
  return entry.ics;
}

export function setCachedIcs(calendarUrl, ics) {
  writeJson(key(calendarUrl), { ics, ts: Date.now() });
}
