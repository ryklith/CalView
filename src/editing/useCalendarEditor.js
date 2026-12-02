import { useState, useCallback, useMemo } from 'react';
import { ErrorKind } from '../caldav/errors';
import { readEventFields, applyEventFields, createEventIcs, newUid } from '../ical/eventFields';
import { loadCredentials, saveCredentials, clearCredentials } from './editorSession';

// Editor mode for one calendar: who is logged in, and the write operations.
// Radicale alone decides what these credentials may do; this hook only
// carries them. When the server stops accepting them (password changed),
// editor mode ends and the caller is told via the rethrown error.
export function useCalendarEditor(client, calendarUrl) {
  const [credentials, setCredentials] = useState(() => loadCredentials(calendarUrl));

  const logout = useCallback(() => {
    clearCredentials(calendarUrl);
    setCredentials(null);
  }, [calendarUrl]);

  const login = useCallback(
    async (username, password) => {
      const c = { username, password };
      await client.verifyWriteAccess(c);
      saveCredentials(calendarUrl, c);
      setCredentials(c);
    },
    [client, calendarUrl]
  );

  const withCredentials = useCallback(
    async (fn) => {
      if (!credentials) throw new Error('Nicht angemeldet.');
      try {
        return await fn(credentials);
      } catch (e) {
        if (e.kind === ErrorKind.UNAUTHORIZED) logout();
        throw e;
      }
    },
    [credentials, logout]
  );

  // Reads the stored item fresh from the server: the form must start from
  // the version whose ETag guards the later save.
  const loadForEdit = useCallback(
    (uid) =>
      withCredentials(async (c) => {
        const item = await client.findItemByUid(uid, c);
        return { item, uid, ...readEventFields(item.ics, uid) };
      }),
    [client, withCredentials]
  );

  const createEvent = useCallback(
    (fields) =>
      withCredentials((c) => {
        const uid = newUid();
        return client.createItem(uid, createEventIcs(uid, fields), c);
      }),
    [client, withCredentials]
  );

  const updateEvent = useCallback(
    (edit, fields) =>
      withCredentials((c) => client.updateItem(edit.item, applyEventFields(edit.item.ics, edit.uid, fields), c)),
    [client, withCredentials]
  );

  // Removes the whole item: a single event, or a series with all its
  // exceptions.
  const deleteEvent = useCallback(
    (uid) =>
      withCredentials(async (c) => {
        const item = await client.findItemByUid(uid, c);
        await client.deleteItem(item, c);
      }),
    [client, withCredentials]
  );

  return useMemo(
    () => ({
      isEditor: credentials !== null,
      username: credentials ? credentials.username : null,
      login,
      logout,
      loadForEdit,
      createEvent,
      updateEvent,
      deleteEvent,
    }),
    [credentials, login, logout, loadForEdit, createEvent, updateEvent, deleteEvent]
  );
}
