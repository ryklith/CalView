import { scopedKey, readJson, writeJson, remove } from '../lib/storage';

// Editor credentials for one calendar, kept in this browser until the editor
// leaves editing mode or the server rejects them.
const key = (calendarUrl) => scopedKey('editor', calendarUrl);

export function loadCredentials(calendarUrl) {
  const c = readJson(key(calendarUrl));
  if (!c || typeof c.username !== 'string' || typeof c.password !== 'string') return null;
  return { username: c.username, password: c.password };
}

export function saveCredentials(calendarUrl, credentials) {
  writeJson(key(calendarUrl), credentials);
}

export function clearCredentials(calendarUrl) {
  remove(key(calendarUrl));
}
