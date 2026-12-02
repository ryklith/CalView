import IcalExpander from 'ical-expander';
import { fromZonedTime } from 'date-fns-tz';
import { DISPLAY_TZ } from '../lib/config';

// Turns the raw calendar into display events for a date window, expanding
// recurring series lazily. The expander (which parses the whole calendar) is
// reused as long as the same ICS text is passed in.

let cachedExpander = null;
let cachedIcsRef = null;

function getExpander(ics) {
  if (cachedExpander && cachedIcsRef === ics) return cachedExpander;
  cachedExpander = new IcalExpander({ ics, maxIterations: 1000 });
  cachedIcsRef = ics;
  return cachedExpander;
}

const pad = (n) => String(n).padStart(2, '0');

// The instant an ICAL.Time stands for. ical.js reads dates (all-day) and
// floating times (no time zone) in the browser's zone; this calendar means
// DISPLAY_TZ, so a viewer abroad still sees the same days and times.
function toInstant(time) {
  if (!time.isDate && time.zone && time.zone.tzid !== 'floating') return time.toJSDate();
  const wallClock =
    `${time.year}-${pad(time.month)}-${pad(time.day)}T` +
    (time.isDate ? '00:00:00' : `${pad(time.hour)}:${pad(time.minute)}:${pad(time.second)}`);
  return fromZonedTime(wallClock, DISPLAY_TZ);
}

function normalize(item, startDate, endDate, recurring) {
  const start = toInstant(startDate);
  return {
    id: `${item.uid}__${start.getTime()}`,
    uid: item.uid,
    title: item.summary || '(ohne Titel)',
    start,
    end: toInstant(endDate),
    allDay: startDate.isDate === true,
    location: item.location || '',
    description: item.description || '',
    recurring,
  };
}

export function expandEventsBetween(ics, start, end) {
  const { events, occurrences } = getExpander(ics).between(start, end);

  const out = [];
  // `events` holds single events and moved/changed occurrences of a series
  // (recurrence exceptions); `occurrences` holds regular series instances.
  for (const e of events) {
    out.push(normalize(e, e.startDate, e.endDate, e.isRecurrenceException()));
  }
  for (const o of occurrences) {
    out.push(normalize(o.item, o.startDate, o.endDate, true));
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}
