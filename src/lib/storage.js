// localStorage access scoped to one calendar. Several CalView instances can
// share an origin (or a calendar URL can change), so every key carries the
// calendar URL. All access is best-effort: private mode or a full quota must
// never break the app.

export function scopedKey(name, calendarUrl) {
  return `calview:${name}:${calendarUrl}`;
}

export function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or disabled
  }
}

export function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // storage disabled
  }
}
