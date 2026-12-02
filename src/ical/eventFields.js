import ICAL from 'ical.js';
import { formatInTimeZone } from 'date-fns-tz';
import { DISPLAY_TZ } from '../lib/config';
import { VTIMEZONE_EUROPE_BERLIN } from './timezone';

// The editable part of an event, as the form shows it. Times are wall-clock
// strings in DISPLAY_TZ, never Date objects, so no conversion happens between
// what the editor typed and what gets stored.
//
//   { title, location, description, allDay,
//     start, end }  // all-day: 'yyyy-MM-dd', end is the last day (inclusive)
//                   // timed:   'yyyy-MM-ddTHH:mm'
//
// Edits change only these properties on the stored item and keep everything
// else (alarms, attendees, categories, other clients' X- properties, ...).

export const PRODID = '-//CalView//CalView//DE';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const berlin = new ICAL.Component(ICAL.parse(VTIMEZONE_EUROPE_BERLIN));
if (!ICAL.TimezoneService.has(DISPLAY_TZ)) ICAL.TimezoneService.register(berlin);

function parseCalendar(ics) {
  const cal = new ICAL.Component(ICAL.parse(ics));
  // Lets times carrying a TZID resolve to real instants. Our own definition
  // of DISPLAY_TZ stays authoritative.
  for (const vtz of cal.getAllSubcomponents('vtimezone')) {
    const tzid = vtz.getFirstPropertyValue('tzid');
    if (tzid && !ICAL.TimezoneService.has(tzid)) ICAL.TimezoneService.register(vtz);
  }
  return cal;
}

function eventsWithUid(cal, uid) {
  return cal.getAllSubcomponents('vevent').filter((ev) => ev.getFirstPropertyValue('uid') === uid);
}

function splitSeries(cal, uid) {
  const all = eventsWithUid(cal, uid);
  const master = all.find((ev) => !ev.hasProperty('recurrence-id'));
  if (!master) throw new Error(`Kein Termin mit UID ${uid} im Eintrag`);
  const overrides = all.filter((ev) => ev !== master);
  return { master, overrides };
}

function isSeries(master, overrides) {
  return master.hasProperty('rrule') || master.hasProperty('rdate') || overrides.length > 0;
}

const pad = (n) => String(n).padStart(2, '0');

function toWallClock(time) {
  if (time.isDate) return `${time.year}-${pad(time.month)}-${pad(time.day)}`;
  // Floating times (or an unknown TZID) are read as DISPLAY_TZ wall clock.
  if (time.zone === ICAL.Timezone.localTimezone) {
    return `${time.year}-${pad(time.month)}-${pad(time.day)}T${pad(time.hour)}:${pad(time.minute)}`;
  }
  return formatInTimeZone(time.toJSDate(), DISPLAY_TZ, "yyyy-MM-dd'T'HH:mm");
}

function timesOf(vevent) {
  const event = new ICAL.Event(vevent);
  const start = event.startDate;
  const end = event.endDate.clone();
  if (start.isDate) {
    // DTEND of an all-day event is exclusive; the form shows the last day.
    end.adjust(-1, 0, 0, 0);
    if (end.compare(start) < 0) return { allDay: true, start: toWallClock(start), end: toWallClock(start) };
  }
  return { allDay: start.isDate, start: toWallClock(start), end: toWallClock(end) };
}

export function itemHasUid(ics, uid) {
  try {
    return eventsWithUid(parseCalendar(ics), uid).length > 0;
  } catch {
    return false;
  }
}

export function readEventFields(ics, uid) {
  const { master, overrides } = splitSeries(parseCalendar(ics), uid);
  return {
    recurring: isSeries(master, overrides),
    fields: {
      title: master.getFirstPropertyValue('summary') || '',
      location: master.getFirstPropertyValue('location') || '',
      description: master.getFirstPropertyValue('description') || '',
      ...timesOf(master),
    },
  };
}

// Field name -> German message; empty when the fields can be saved.
export function validateEventFields(fields) {
  const errors = {};
  if (!fields.title || !fields.title.trim()) errors.title = 'Bitte einen Titel eingeben.';
  const re = fields.allDay ? DATE_RE : DATETIME_RE;
  if (!re.test(fields.start || '')) errors.start = 'Bitte einen gültigen Beginn eingeben.';
  if (!re.test(fields.end || '')) errors.end = 'Bitte ein gültiges Ende eingeben.';
  if (!errors.start && !errors.end) {
    // Same-format ISO strings compare chronologically.
    if (fields.allDay ? fields.end < fields.start : fields.end <= fields.start) {
      errors.end = 'Das Ende muss nach dem Beginn liegen.';
    }
  }
  return errors;
}

function setText(vevent, name, value) {
  const text = (value || '').trim();
  if (text) vevent.updatePropertyWithValue(name, text);
  else vevent.removeAllProperties(name);
}

function setTime(vevent, name, value, allDay) {
  vevent.removeAllProperties(name);
  const prop = new ICAL.Property(name);
  if (allDay) {
    prop.resetType('date');
    prop.setValue(ICAL.Time.fromDateString(value));
  } else {
    prop.setValue(ICAL.Time.fromDateTimeString(`${value}:00`));
    prop.setParameter('tzid', DISPLAY_TZ);
  }
  vevent.addProperty(prop);
}

function setTimes(vevent, fields) {
  vevent.removeAllProperties('duration');
  setTime(vevent, 'dtstart', fields.start, fields.allDay);
  if (fields.allDay) {
    const end = ICAL.Time.fromDateString(fields.end);
    end.adjust(1, 0, 0, 0);
    setTime(vevent, 'dtend', end.toString(), true);
  } else {
    setTime(vevent, 'dtend', fields.end, false);
  }
}

function ensureDisplayTimezone(cal) {
  const has = cal
    .getAllSubcomponents('vtimezone')
    .some((vtz) => vtz.getFirstPropertyValue('tzid') === DISPLAY_TZ);
  // RFC 5545 does not prescribe component order, so appending is fine.
  if (!has) cal.addSubcomponent(new ICAL.Component(ICAL.parse(VTIMEZONE_EUROPE_BERLIN)));
}

function touch(vevent, now) {
  const stamp = ICAL.Time.fromJSDate(now, true);
  vevent.updatePropertyWithValue('dtstamp', stamp);
  vevent.updatePropertyWithValue('last-modified', stamp);
  const seq = parseInt(vevent.getFirstPropertyValue('sequence'), 10);
  vevent.updatePropertyWithValue('sequence', Number.isFinite(seq) ? seq + 1 : 1);
}

const TEXT_FIELDS = [
  ['summary', 'title'],
  ['location', 'location'],
  ['description', 'description'],
];

// Returns the updated item. For a series, the edit applies to the whole
// series: text changes also reach overrides that still carried the old text,
// while overrides with deliberately different text keep it. Dates and times
// of a series cannot be changed here, because shifting a series would orphan
// its exceptions.
export function applyEventFields(ics, uid, fields, now = new Date()) {
  const cal = parseCalendar(ics);
  const { master, overrides } = splitSeries(cal, uid);

  if (isSeries(master, overrides)) {
    const current = timesOf(master);
    if (current.allDay !== fields.allDay || current.start !== fields.start || current.end !== fields.end) {
      throw new Error('Datum und Uhrzeit einer Serie können hier nicht geändert werden.');
    }
  } else {
    setTimes(master, fields);
    if (!fields.allDay) ensureDisplayTimezone(cal);
  }

  for (const [prop, field] of TEXT_FIELDS) {
    const before = master.getFirstPropertyValue(prop) || '';
    for (const ov of overrides) {
      if ((ov.getFirstPropertyValue(prop) || '') === before) {
        setText(ov, prop, fields[field]);
      }
    }
    setText(master, prop, fields[field]);
  }

  touch(master, now);
  overrides.forEach((ov) => touch(ov, now));
  return cal.toString();
}

export function createEventIcs(uid, fields, now = new Date()) {
  const cal = new ICAL.Component(['vcalendar', [], []]);
  cal.updatePropertyWithValue('version', '2.0');
  cal.updatePropertyWithValue('prodid', PRODID);
  if (!fields.allDay) cal.addSubcomponent(new ICAL.Component(ICAL.parse(VTIMEZONE_EUROPE_BERLIN)));

  const vevent = new ICAL.Component('vevent');
  const stamp = ICAL.Time.fromJSDate(now, true);
  vevent.updatePropertyWithValue('uid', uid);
  vevent.updatePropertyWithValue('dtstamp', stamp);
  vevent.updatePropertyWithValue('created', stamp);
  vevent.updatePropertyWithValue('last-modified', stamp);
  vevent.updatePropertyWithValue('sequence', 0);
  setText(vevent, 'summary', fields.title);
  setTimes(vevent, fields);
  setText(vevent, 'location', fields.location);
  setText(vevent, 'description', fields.description);
  cal.addSubcomponent(vevent);
  return cal.toString();
}

export function newUid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
