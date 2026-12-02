// Static app settings. Per-instance settings (which calendar, whether editing
// is offered) are read at runtime from window.CALVIEW_CONFIG, which
// public/config.js defines. The Docker image writes that file from
// environment variables on container start (docker/write-config.sh), so one
// image serves any number of calendars.

export const DISPLAY_TZ = 'Europe/Berlin';

export const WINDOW_DAYS = 30;
export const LOOKBACK_DAYS = 1;

const DEFAULT_TITLE = 'Kalender';

// Returns { config } or { error }. Never throws: a broken config must render
// as a readable setup error, not a blank page.
export function parseConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Keine Konfiguration gefunden (config.js fehlt).' };
  }

  const { calendarUrl, title, editing, editorUsername } = raw;

  if (typeof calendarUrl !== 'string' || calendarUrl.trim() === '') {
    return { error: 'calendarUrl ist nicht gesetzt.' };
  }
  let url;
  try {
    url = new URL(calendarUrl.trim());
  } catch {
    return { error: `calendarUrl ist keine gültige URL: ${calendarUrl}` };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { error: `calendarUrl muss http(s) sein: ${calendarUrl}` };
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';

  if (editing !== undefined && typeof editing !== 'boolean') {
    return { error: 'editing muss true oder false sein.' };
  }
  if (editorUsername != null && typeof editorUsername !== 'string') {
    return { error: 'editorUsername muss ein Text sein.' };
  }

  return {
    config: {
      calendarUrl: url.toString(),
      title: typeof title === 'string' && title.trim() ? title.trim() : DEFAULT_TITLE,
      editing: editing === true,
      editorUsername: editorUsername && editorUsername.trim() ? editorUsername.trim() : null,
    },
  };
}

const parsed = parseConfig(typeof window !== 'undefined' ? window.CALVIEW_CONFIG : undefined);

export const CONFIG = parsed.config || null;
export const CONFIG_ERROR = parsed.error || null;
