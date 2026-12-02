import React, { useState } from 'react';
import styled from 'styled-components';
import { validateEventFields } from '../ical/eventFields';
import { toFormState, toFields, moveStart } from '../editing/formTime';
import { errorMessage } from '../editing/messages';
import { dayKeyToDate, formatFullDate } from '../lib/tz';
import {
  Modal,
  ModalHeader,
  ModalTitle,
  CloseButton,
  Button,
  ButtonRow,
  Field,
  Label,
  Input,
  TextArea,
  FieldError,
  Hint,
  ErrorBanner,
} from './ui';

const DateTimeRow = styled.div`
  display: grid;
  grid-template-columns: ${({ $withTime }) => ($withTime ? 'minmax(0, 3fr) minmax(0, 2fr)' : '1fr')};
  gap: 8px;
`;

const Toggle = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  color: #ddd;
  font-size: 0.95rem;
  cursor: pointer;
  user-select: none;

  input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: #4ea8ff;
    cursor: inherit;
  }

  &[aria-disabled='true'] {
    color: #777;
    cursor: not-allowed;
  }
`;

const SeriesTime = styled.div`
  color: #eee;
  font-size: 1rem;
  line-height: 1.45;
`;

// A series keeps its dates and times; show them as text instead of locked
// inputs, which would show the first occurrence and invite editing.
function seriesTimeText(state) {
  const since = `seit ${formatFullDate(dayKeyToDate(state.startDate))}`;
  if (state.allDay) return `Ganztägig, ${since}`;
  return `${state.startTime} – ${state.endTime} Uhr, ${since}`;
}

const FormError = styled(ErrorBanner)`
  margin-top: 8px;
`;

// mode: 'create' | 'edit'. `onSubmit(fields)` returns a promise; on success
// the parent closes the form. For a series (`recurring`), date and time are
// shown but not editable: the edit applies to the whole series.
function EventForm({ mode, initialFields, recurring = false, onSubmit, onClose }) {
  const [state, setState] = useState(() => toFormState(initialFields));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (patch) => setState((s) => ({ ...s, ...patch }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fields = toFields(state);
    const errors = validateEventFields(fields);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setSubmitError(null);
    try {
      await onSubmit(fields);
    } catch (err) {
      setSubmitError(errorMessage(err));
      setBusy(false);
    }
  };

  const heading = mode === 'create' ? 'Neuer Termin' : 'Termin bearbeiten';

  return (
    <Modal onClose={onClose} label={heading} closeOnBackdrop={false}>
      <form onSubmit={handleSubmit} noValidate>
        <ModalHeader>
          <ModalTitle>{heading}</ModalTitle>
          <CloseButton onClick={onClose} />
        </ModalHeader>

        <Field>
          <Label htmlFor="ev-title">Titel</Label>
          <Input
            id="ev-title"
            value={state.title}
            onChange={(e) => set({ title: e.target.value })}
            $invalid={!!fieldErrors.title}
            disabled={busy}
            autoFocus={mode === 'create'}
          />
          {fieldErrors.title && <FieldError>{fieldErrors.title}</FieldError>}
        </Field>

        {recurring ? (
          <Field>
            <Label as="div">Wiederkehrender Termin</Label>
            <SeriesTime>{seriesTimeText(state)}</SeriesTime>
            <Hint>
              Änderungen gelten für alle Termine der Serie. Datum und Uhrzeit einer Serie lassen sich hier nicht ändern.
            </Hint>
          </Field>
        ) : (
          <>
            <Toggle aria-disabled={busy}>
              <input
                type="checkbox"
                checked={state.allDay}
                onChange={(e) => set({ allDay: e.target.checked })}
                disabled={busy}
              />
              Ganztägig
            </Toggle>

            <Field>
              <Label htmlFor="ev-start-date">Beginn</Label>
              <DateTimeRow $withTime={!state.allDay}>
                <Input
                  id="ev-start-date"
                  type="date"
                  value={state.startDate}
                  onChange={(e) => setState((s) => moveStart(s, e.target.value, s.startTime))}
                  $invalid={!!fieldErrors.start}
                  disabled={busy}
                />
                {!state.allDay && (
                  <Input
                    type="time"
                    aria-label="Beginn Uhrzeit"
                    value={state.startTime}
                    onChange={(e) => setState((s) => moveStart(s, s.startDate, e.target.value))}
                    $invalid={!!fieldErrors.start}
                    disabled={busy}
                  />
                )}
              </DateTimeRow>
              {fieldErrors.start && <FieldError>{fieldErrors.start}</FieldError>}
            </Field>

            <Field>
              <Label htmlFor="ev-end-date">Ende</Label>
              <DateTimeRow $withTime={!state.allDay}>
                <Input
                  id="ev-end-date"
                  type="date"
                  value={state.endDate}
                  onChange={(e) => set({ endDate: e.target.value })}
                  $invalid={!!fieldErrors.end}
                  disabled={busy}
                />
                {!state.allDay && (
                  <Input
                    type="time"
                    aria-label="Ende Uhrzeit"
                    value={state.endTime}
                    onChange={(e) => set({ endTime: e.target.value })}
                    $invalid={!!fieldErrors.end}
                    disabled={busy}
                  />
                )}
              </DateTimeRow>
              {fieldErrors.end && <FieldError>{fieldErrors.end}</FieldError>}
            </Field>
          </>
        )}

        <Field>
          <Label htmlFor="ev-location">Ort</Label>
          <Input
            id="ev-location"
            value={state.location}
            onChange={(e) => set({ location: e.target.value })}
            disabled={busy}
          />
        </Field>

        <Field>
          <Label htmlFor="ev-description">Beschreibung</Label>
          <TextArea
            id="ev-description"
            value={state.description}
            onChange={(e) => set({ description: e.target.value })}
            disabled={busy}
          />
        </Field>

        {submitError && <FormError role="alert">{submitError}</FormError>}

        <ButtonRow>
          <Button type="button" onClick={onClose} disabled={busy}>
            Abbrechen
          </Button>
          <Button type="submit" $variant="primary" disabled={busy}>
            {busy ? 'Speichere…' : 'Speichern'}
          </Button>
        </ButtonRow>
      </form>
    </Modal>
  );
}

export default EventForm;
