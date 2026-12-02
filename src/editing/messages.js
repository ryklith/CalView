import { CalDavError, ErrorKind } from '../caldav/errors';

// German, user-facing text for anything an edit can run into.
export function errorMessage(error) {
  if (!(error instanceof CalDavError)) {
    return error && error.message ? error.message : 'Unbekannter Fehler.';
  }
  switch (error.kind) {
    case ErrorKind.UNAUTHORIZED:
      return 'Passwort falsch oder nicht mehr gültig.';
    case ErrorKind.FORBIDDEN:
      return 'Dieser Zugang darf den Kalender nicht bearbeiten.';
    case ErrorKind.NOT_FOUND:
      return 'Den Termin gibt es nicht mehr. Er wurde vermutlich inzwischen gelöscht.';
    case ErrorKind.CONFLICT:
      return 'Der Termin wurde inzwischen von jemand anderem geändert. Bitte schließen und erneut öffnen.';
    case ErrorKind.NETWORK:
      return 'Kalender-Server nicht erreichbar.';
    default:
      return `Der Kalender-Server hat die Anfrage abgelehnt (${error.status ?? 'unbekannt'}).`;
  }
}
