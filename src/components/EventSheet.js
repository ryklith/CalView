import React, { useState } from 'react';
import styled from 'styled-components';
import { formatTime, formatFullDate, formatDayKey } from '../lib/tz';
import { errorMessage } from '../editing/messages';
import { Modal, ModalHeader, ModalTitle, CloseButton, Button, ButtonRow, ErrorBanner, Hint } from './ui';

const Meta = styled.div`
  color: #ccc;
  font-size: 0.95rem;
  margin-bottom: 6px;
`;

const Divider = styled.hr`
  border: 0;
  border-top: 1px solid #333;
  margin: 16px 0;
`;

const FieldLabel = styled.div`
  color: #888;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 4px;
`;

const FieldValue = styled.div`
  color: #eee;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  font-size: 0.95rem;
  line-height: 1.45;

  a {
    color: #4ea8ff;
    word-break: break-all;
  }
`;

const Actions = styled(ButtonRow)`
  justify-content: space-between;
  align-items: center;
`;

const ConfirmText = styled.div`
  color: #f5b8b8;
  font-size: 0.95rem;
  font-weight: 600;
`;

const ConfirmButtons = styled.div`
  display: flex;
  gap: 8px;
`;

const SeriesHint = styled(Hint)`
  margin-top: 8px;
  text-align: right;
`;

const SheetError = styled(ErrorBanner)`
  margin-top: 16px;
`;

const urlRegex = /(https?:\/\/[^\s]+)/g;

function linkify(text) {
  if (!text) return null;
  return text.split(urlRegex).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function formatTimeRange(event) {
  if (event.allDay) {
    const lastDay = new Date(event.end.getTime() - 1);
    if (formatDayKey(event.start) === formatDayKey(lastDay)) return 'Ganztägig';
    return `Ganztägig (${formatFullDate(event.start)} – ${formatFullDate(lastDay)})`;
  }
  if (formatDayKey(event.start) === formatDayKey(event.end)) {
    return `${formatTime(event.start)} – ${formatTime(event.end)} Uhr`;
  }
  return `${formatFullDate(event.start)} ${formatTime(event.start)} – ${formatFullDate(event.end)} ${formatTime(event.end)}`;
}

// `onEdit` and `onDelete` return promises; on success the parent replaces or
// closes this sheet, on failure the error is shown here.
function EventSheet({ event, onClose, canEdit, onEdit, onDelete }) {
  const [busy, setBusy] = useState(null); // 'edit' | 'delete' | null
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState(null);

  const run = async (kind, action) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  };

  return (
    <Modal onClose={onClose} label={event.title}>
      <ModalHeader>
        <ModalTitle>{event.title}</ModalTitle>
        <CloseButton onClick={onClose} />
      </ModalHeader>
      <Meta>{formatFullDate(event.start)}</Meta>
      <Meta>{formatTimeRange(event)}</Meta>
      {event.recurring && <Meta>Wiederkehrender Termin</Meta>}
      {event.location && (
        <>
          <Divider />
          <FieldLabel>Ort</FieldLabel>
          <FieldValue>{linkify(event.location)}</FieldValue>
        </>
      )}
      {event.description && (
        <>
          <Divider />
          <FieldLabel>Beschreibung</FieldLabel>
          <FieldValue>{linkify(event.description)}</FieldValue>
        </>
      )}

      {error && <SheetError role="alert">{error}</SheetError>}

      {canEdit &&
        (confirmingDelete ? (
          <>
            <Actions>
              <ConfirmText>{event.recurring ? 'Gesamte Serie löschen?' : 'Termin löschen?'}</ConfirmText>
              <ConfirmButtons>
                <Button type="button" onClick={() => setConfirmingDelete(false)} disabled={busy !== null}>
                  Abbrechen
                </Button>
                <Button type="button" $variant="danger" onClick={() => run('delete', onDelete)} disabled={busy !== null}>
                  {busy === 'delete' ? 'Lösche…' : 'Löschen'}
                </Button>
              </ConfirmButtons>
            </Actions>
            {event.recurring && <SeriesHint>Alle Termine dieser Serie werden gelöscht.</SeriesHint>}
          </>
        ) : (
          <Actions>
            <Button type="button" $variant="danger" onClick={() => setConfirmingDelete(true)} disabled={busy !== null}>
              Löschen
            </Button>
            <Button type="button" $variant="primary" onClick={() => run('edit', onEdit)} disabled={busy !== null}>
              {busy === 'edit' ? 'Lade…' : 'Bearbeiten'}
            </Button>
          </Actions>
        ))}
    </Modal>
  );
}

export default EventSheet;
