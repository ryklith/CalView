import { formatInTimeZone } from 'date-fns-tz';
import { DISPLAY_TZ } from '../lib/config';

// Pure wall-clock arithmetic for the event form. Values are the strings the
// form inputs use ('yyyy-MM-dd', 'HH:mm'); computing through UTC keeps the
// arithmetic free of the viewer's time zone and DST.

const MINUTE = 60 * 1000;

const toMs = (date, time) => Date.parse(`${date}T${time || '00:00'}:00Z`);
const fromMs = (ms) => {
  const iso = new Date(ms).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
};

// Form state <-> event fields (see ical/eventFields.js).
export function toFormState(fields) {
  const [startDate, startTime = ''] = fields.start.split('T');
  const [endDate, endTime = ''] = fields.end.split('T');
  return {
    title: fields.title,
    location: fields.location,
    description: fields.description,
    allDay: fields.allDay,
    startDate,
    startTime: startTime || '18:00',
    endDate,
    endTime: endTime || '19:00',
  };
}

export function toFields(state) {
  return {
    title: state.title,
    location: state.location,
    description: state.description,
    allDay: state.allDay,
    start: state.allDay ? state.startDate : `${state.startDate}T${state.startTime}`,
    end: state.allDay ? state.endDate : `${state.endDate}T${state.endTime}`,
  };
}

// A new event on `day` (default: today), starting at the next full hour if
// that is still today, else at 18:00; one hour long.
export function newEventFields(now = new Date(), day = null) {
  const today = formatInTimeZone(now, DISPLAY_TZ, 'yyyy-MM-dd');
  const date = day || today;
  const nextHour = Number(formatInTimeZone(now, DISPLAY_TZ, 'H')) + 1;
  const startHour = date === today && nextHour <= 23 ? nextHour : 18;
  const start = toMs(date, `${String(startHour).padStart(2, '0')}:00`);
  const end = fromMs(start + 60 * MINUTE);
  return {
    title: '',
    location: '',
    description: '',
    allDay: false,
    start: `${date}T${String(startHour).padStart(2, '0')}:00`,
    end: `${end.date}T${end.time}`,
  };
}

// Moving the start keeps the event's duration, as calendar apps do.
export function moveStart(state, startDate, startTime) {
  const oldStart = toMs(state.startDate, state.allDay ? '00:00' : state.startTime);
  const oldEnd = toMs(state.endDate, state.allDay ? '00:00' : state.endTime);
  const newStart = toMs(startDate, state.allDay ? '00:00' : startTime);
  const next = { ...state, startDate, startTime };
  if ([oldStart, oldEnd, newStart].some(Number.isNaN) || oldEnd < oldStart) return next;
  const end = fromMs(newStart + (oldEnd - oldStart));
  return { ...next, endDate: end.date, endTime: state.allDay ? state.endTime : end.time };
}
