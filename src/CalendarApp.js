import React, { useState, useEffect, useMemo, useCallback } from 'react';
import styled from 'styled-components';
import Header from './components/Header';
import Calendar from './components/Calendar';
import UpcomingList from './components/UpcomingList';
import EventSheet from './components/EventSheet';
import EventForm from './components/EventForm';
import LoginDialog from './components/LoginDialog';
import EditorDialog from './components/EditorDialog';
import { Modal, ModalHeader, CloseButton, ErrorBanner } from './components/ui';
import { createCalDavClient } from './caldav/client';
import { ErrorKind } from './caldav/errors';
import { expandEventsBetween } from './ical/expand';
import { useCalendarEditor } from './editing/useCalendarEditor';
import { newEventFields } from './editing/formTime';
import { getCachedIcs, setCachedIcs } from './lib/cache';
import { WINDOW_DAYS, LOOKBACK_DAYS } from './lib/config';
import { addDays, dayKeyToDate, pickerDayKey, startOfBerlinDay } from './lib/tz';

const Page = styled.div`
  min-height: 100vh;
  background: #121212;
  color: white;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Container = styled.div`
  width: 100%;
  max-width: 720px;
  padding: 16px;
  box-sizing: border-box;

  @media (min-width: 700px) {
    padding: 32px 24px;
  }
`;

const LoadError = styled(ErrorBanner)`
  margin-bottom: 16px;
`;

const LoadingHint = styled.div`
  text-align: center;
  color: #888;
  padding: 48px 16px;
`;

const GridTitle = styled.div`
  font-size: 1rem;
  font-weight: 600;
  color: #ddd;
  padding: 0 4px;
`;

const RELOGIN_NOTICE = 'Das Passwort wurde geändert oder ist nicht mehr gültig. Bitte das aktuelle Passwort eingeben.';

function CalendarApp({ config }) {
  const { calendarUrl } = config;
  const client = useMemo(() => createCalDavClient(calendarUrl), [calendarUrl]);
  const editor = useCalendarEditor(client, calendarUrl);

  const today = useMemo(() => startOfBerlinDay(new Date()), []);

  // The last known calendar renders immediately; a fresh copy follows.
  const [rawIcs, setRawIcs] = useState(() => getCachedIcs(calendarUrl));
  const [loading, setLoading] = useState(() => rawIcs === null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [rangeStart, setRangeStart] = useState(() => addDays(today, -LOOKBACK_DAYS));
  const [rangeEnd, setRangeEnd] = useState(() => addDays(today, WINDOW_DAYS));

  const [gridOpen, setGridOpen] = useState(false);
  const [gridActiveDate, setGridActiveDate] = useState(today);
  const [scrollToDayKey, setScrollToDayKey] = useState(null);

  // The one open sheet: { kind: 'view', event } | { kind: 'create', fields }
  // | { kind: 'edit', edit }. Dialogs about editor access stack above it.
  const [sheet, setSheet] = useState(null);
  const [accessDialog, setAccessDialog] = useState(null); // { kind: 'login', notice } | { kind: 'editor' }

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const ics = await client.fetchCalendar();
      setCachedIcs(calendarUrl, ics);
      setRawIcs((prev) => (prev === ics ? prev : ics));
      setLoadError(null);
    } catch (e) {
      console.error('Failed to fetch calendar:', e);
      setLoadError('Kalender konnte nicht geladen werden.');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [client, calendarUrl]);

  useEffect(() => {
    reload();
  }, [reload]);

  const events = useMemo(
    () => (rawIcs ? expandEventsBetween(rawIcs, rangeStart, rangeEnd) : []),
    [rawIcs, rangeStart, rangeEnd]
  );

  // ---- range navigation ----------------------------------------------------

  const handleExtendBackward = useCallback(() => setRangeStart((prev) => addDays(prev, -WINDOW_DAYS)), []);
  const handleExtendForward = useCallback(() => setRangeEnd((prev) => addDays(prev, WINDOW_DAYS)), []);

  const handleGridMonthChange = useCallback(
    (newActiveDate) => {
      setGridActiveDate(newActiveDate);
      const monthStart = new Date(newActiveDate.getFullYear(), newActiveDate.getMonth(), 1);
      const monthEnd = new Date(newActiveDate.getFullYear(), newActiveDate.getMonth() + 1, 0, 23, 59, 59);
      if (monthStart < rangeStart) setRangeStart(monthStart);
      if (monthEnd > rangeEnd) setRangeEnd(monthEnd);
    },
    [rangeStart, rangeEnd]
  );

  const handleGridSelectDate = useCallback(
    (date) => {
      const dayKey = pickerDayKey(date);
      const dayStart = startOfBerlinDay(dayKeyToDate(dayKey));
      if (dayStart < rangeStart) setRangeStart(dayStart);
      if (dayStart > rangeEnd) setRangeEnd(addDays(dayStart, 1));
      setScrollToDayKey(dayKey);
      setGridOpen(false);
    },
    [rangeStart, rangeEnd]
  );

  useEffect(() => {
    if (!scrollToDayKey) return;
    const t = setTimeout(() => setScrollToDayKey(null), 1500);
    return () => clearTimeout(t);
  }, [scrollToDayKey]);

  // ---- editing -------------------------------------------------------------

  // Every write goes through here: a rejected password ends editor mode
  // (the hook does that) and asks for the current one, keeping the open
  // sheet and whatever was typed in it.
  const write = useCallback(async (action) => {
    try {
      return await action();
    } catch (e) {
      if (e.kind === ErrorKind.UNAUTHORIZED) setAccessDialog({ kind: 'login', notice: RELOGIN_NOTICE });
      if (e.kind === ErrorKind.CONFLICT || e.kind === ErrorKind.NOT_FOUND) reload();
      throw e;
    }
  }, [reload]);

  const handleEdit = useCallback(
    (event) =>
      write(async () => {
        const edit = await editor.loadForEdit(event.uid);
        setSheet({ kind: 'edit', edit });
      }),
    [editor, write]
  );

  const handleDelete = useCallback(
    (event) =>
      write(async () => {
        await editor.deleteEvent(event.uid);
        setSheet(null);
        await reload();
      }),
    [editor, write, reload]
  );

  const handleSave = useCallback(
    (fields) =>
      write(async () => {
        if (sheet.kind === 'create') await editor.createEvent(fields);
        else await editor.updateEvent(sheet.edit, fields);
        setSheet(null);
        await reload();
      }),
    [editor, write, reload, sheet]
  );

  const handleLogin = useCallback(
    async (username, password) => {
      await editor.login(username, password);
      setAccessDialog(null);
    },
    [editor]
  );

  const handleLogout = useCallback(() => {
    editor.logout();
    setAccessDialog(null);
  }, [editor]);

  const handleLock = useCallback(() => {
    setAccessDialog(editor.isEditor ? { kind: 'editor' } : { kind: 'login', notice: null });
  }, [editor.isEditor]);

  const handleCreate = useCallback(() => {
    setSheet({ kind: 'create', fields: newEventFields() });
  }, []);

  const closeSheet = useCallback(() => setSheet(null), []);

  return (
    <Page>
      <Container>
        <Header
          title={config.title}
          refreshing={refreshing}
          onRefresh={reload}
          onOpenGrid={() => setGridOpen(true)}
          editingEnabled={config.editing}
          isEditor={editor.isEditor}
          onLock={handleLock}
          onCreate={handleCreate}
        />

        {loadError && (
          <LoadError role="alert">
            {loadError}
            {rawIcs && ' Angezeigt wird der zuletzt geladene Stand.'}
          </LoadError>
        )}

        {loading ? (
          <LoadingHint>Lade Termine…</LoadingHint>
        ) : (
          <UpcomingList
            events={events}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            onSelectEvent={(event) => setSheet({ kind: 'view', event })}
            onExtendBackward={handleExtendBackward}
            onExtendForward={handleExtendForward}
            loading={refreshing}
            scrollToDayKey={scrollToDayKey}
          />
        )}
      </Container>

      {gridOpen && (
        <Modal onClose={() => setGridOpen(false)} maxWidth={520} compact label="Datum wählen">
          <ModalHeader>
            <GridTitle>Datum wählen</GridTitle>
            <CloseButton onClick={() => setGridOpen(false)} />
          </ModalHeader>
          <Calendar
            events={events}
            activeStartDate={gridActiveDate}
            onActiveStartDateChange={handleGridMonthChange}
            onSelectDate={handleGridSelectDate}
          />
        </Modal>
      )}

      {sheet?.kind === 'view' && (
        <EventSheet
          event={sheet.event}
          onClose={closeSheet}
          canEdit={editor.isEditor}
          onEdit={() => handleEdit(sheet.event)}
          onDelete={() => handleDelete(sheet.event)}
        />
      )}

      {sheet?.kind === 'create' && (
        <EventForm mode="create" initialFields={sheet.fields} onSubmit={handleSave} onClose={closeSheet} />
      )}

      {sheet?.kind === 'edit' && (
        <EventForm
          mode="edit"
          initialFields={sheet.edit.fields}
          recurring={sheet.edit.recurring}
          onSubmit={handleSave}
          onClose={closeSheet}
        />
      )}

      {accessDialog?.kind === 'login' && (
        <LoginDialog
          presetUsername={config.editorUsername}
          notice={accessDialog.notice}
          onLogin={handleLogin}
          onClose={() => setAccessDialog(null)}
          layer={1}
        />
      )}

      {accessDialog?.kind === 'editor' && (
        <EditorDialog username={editor.username} onLogout={handleLogout} onClose={() => setAccessDialog(null)} />
      )}
    </Page>
  );
}

export default CalendarApp;
