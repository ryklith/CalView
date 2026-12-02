import ICAL from 'ical.js';
import {
  readEventFields,
  applyEventFields,
  createEventIcs,
  validateEventFields,
  itemHasUid,
  newUid,
} from './eventFields';

const NOW = new Date('2026-12-02T10:00:00Z');
const CRLF = (lines) => lines.join('\r\n') + '\r\n';

const timedUtc = CRLF([
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Other//Client//EN',
  'BEGIN:VEVENT',
  'UID:single-1',
  'DTSTAMP:20260101T000000Z',
  'DTSTART:20260701T170000Z',
  'DTEND:20260701T183000Z',
  'SUMMARY:Sommerfest',
  'LOCATION:Hof',
  'ATTENDEE;CN=Anna:mailto:anna@example.org',
  'X-OTHER-CLIENT:keep me',
  'SEQUENCE:3',
  'BEGIN:VALARM',
  'ACTION:DISPLAY',
  'DESCRIPTION:Erinnerung',
  'TRIGGER:-PT15M',
  'END:VALARM',
  'END:VEVENT',
  'END:VCALENDAR',
]);

const allDayMultiDay = CRLF([
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Other//Client//EN',
  'BEGIN:VEVENT',
  'UID:allday-1',
  'DTSTAMP:20260101T000000Z',
  'DTSTART;VALUE=DATE:20261224',
  'DTEND;VALUE=DATE:20261227',
  'SUMMARY:Weihnachten',
  'END:VEVENT',
  'END:VCALENDAR',
]);

const series = CRLF([
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Other//Client//EN',
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
  'BEGIN:VEVENT',
  'UID:series-1',
  'DTSTAMP:20260101T000000Z',
  'DTSTART;TZID=Europe/Berlin:20261201T190000',
  'DTEND;TZID=Europe/Berlin:20261201T210000',
  'RRULE:FREQ=WEEKLY',
  'SUMMARY:Plenum',
  'LOCATION:Saal',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:series-1',
  'DTSTAMP:20260101T000000Z',
  'RECURRENCE-ID;TZID=Europe/Berlin:20261208T190000',
  'DTSTART;TZID=Europe/Berlin:20261208T200000',
  'DTEND;TZID=Europe/Berlin:20261208T220000',
  'SUMMARY:Plenum',
  'LOCATION:Küche',
  'END:VEVENT',
  'END:VCALENDAR',
]);

function vevents(ics) {
  return new ICAL.Component(ICAL.parse(ics)).getAllSubcomponents('vevent');
}

describe('readEventFields', () => {
  test('converts UTC times to Berlin wall clock (summer time)', () => {
    const { fields, recurring } = readEventFields(timedUtc, 'single-1');
    expect(recurring).toBe(false);
    expect(fields).toEqual({
      title: 'Sommerfest',
      location: 'Hof',
      description: '',
      allDay: false,
      start: '2026-07-01T19:00',
      end: '2026-07-01T20:30',
    });
  });

  test('shows the inclusive last day of an all-day event', () => {
    const { fields } = readEventFields(allDayMultiDay, 'allday-1');
    expect(fields).toMatchObject({ allDay: true, start: '2026-12-24', end: '2026-12-26' });
  });

  test('reads the series master, not an override', () => {
    const { fields, recurring } = readEventFields(series, 'series-1');
    expect(recurring).toBe(true);
    expect(fields).toMatchObject({ start: '2026-12-01T19:00', end: '2026-12-01T21:00', location: 'Saal' });
  });

  test('throws for an unknown UID', () => {
    expect(() => readEventFields(timedUtc, 'nope')).toThrow();
  });
});

describe('applyEventFields', () => {
  test('changes only edited properties and keeps everything else', () => {
    const { fields } = readEventFields(timedUtc, 'single-1');
    const out = applyEventFields(
      timedUtc,
      'single-1',
      { ...fields, title: 'Sommerfest 2026', start: '2026-07-01T18:00', end: '2026-07-01T23:00', location: '' },
      NOW
    );
    const [ev] = vevents(out);
    expect(ev.getFirstPropertyValue('summary')).toBe('Sommerfest 2026');
    expect(ev.hasProperty('location')).toBe(false);
    expect(ev.getFirstPropertyValue('attendee')).toBe('mailto:anna@example.org');
    expect(ev.getFirstPropertyValue('x-other-client')).toBe('keep me');
    expect(ev.getFirstSubcomponent('valarm')).not.toBeNull();
    expect(ev.getFirstPropertyValue('sequence')).toBe(4);
    expect(out).toContain('DTSTART;TZID=Europe/Berlin:20260701T180000');
    expect(out).toContain('DTEND;TZID=Europe/Berlin:20260701T230000');
    expect(out).toContain('DTSTAMP:20261202T100000Z');
    expect(out).toContain('BEGIN:VTIMEZONE');
    expect(readEventFields(out, 'single-1').fields).toMatchObject({ start: '2026-07-01T18:00', end: '2026-07-01T23:00' });
  });

  test('turns a timed event into an all-day event with an exclusive DTEND', () => {
    const { fields } = readEventFields(timedUtc, 'single-1');
    const out = applyEventFields(timedUtc, 'single-1', { ...fields, allDay: true, start: '2026-07-01', end: '2026-07-02' }, NOW);
    expect(out).toContain('DTSTART;VALUE=DATE:20260701');
    expect(out).toContain('DTEND;VALUE=DATE:20260703');
    expect(readEventFields(out, 'single-1').fields).toMatchObject({ allDay: true, start: '2026-07-01', end: '2026-07-02' });
  });

  test('keeps multi-line descriptions intact', () => {
    const { fields } = readEventFields(allDayMultiDay, 'allday-1');
    const description = 'Zeile 1\nZeile 2; mit, Sonderzeichen\\';
    const out = applyEventFields(allDayMultiDay, 'allday-1', { ...fields, description }, NOW);
    expect(readEventFields(out, 'allday-1').fields.description).toBe(description);
  });

  test('series: text changes reach overrides that had the old text only', () => {
    const { fields } = readEventFields(series, 'series-1');
    const out = applyEventFields(series, 'series-1', { ...fields, title: 'Großes Plenum', location: 'Aula' }, NOW);
    const [master, override] = vevents(out);
    expect(master.getFirstPropertyValue('summary')).toBe('Großes Plenum');
    expect(master.getFirstPropertyValue('location')).toBe('Aula');
    expect(master.getFirstPropertyValue('rrule').toString()).toBe('FREQ=WEEKLY');
    expect(override.getFirstPropertyValue('summary')).toBe('Großes Plenum');
    expect(override.getFirstPropertyValue('location')).toBe('Küche');
    expect(out).toContain('RECURRENCE-ID;TZID=Europe/Berlin:20261208T190000');
    expect(out).toContain('DTSTART;TZID=Europe/Berlin:20261208T200000');
  });

  test('series: refuses to change dates or times', () => {
    const { fields } = readEventFields(series, 'series-1');
    expect(() => applyEventFields(series, 'series-1', { ...fields, start: '2026-12-01T18:00' }, NOW)).toThrow(
      /Serie/
    );
  });

  test('does not touch other events in the same item', () => {
    const two = timedUtc.replace('END:VCALENDAR', allDayMultiDay.split('PRODID:-//Other//Client//EN\r\n')[1].replace('BEGIN:VCALENDAR\r\n', '').replace('END:VCALENDAR\r\n', '') + 'END:VCALENDAR');
    const { fields } = readEventFields(two, 'single-1');
    const out = applyEventFields(two, 'single-1', { ...fields, title: 'X' }, NOW);
    expect(readEventFields(out, 'allday-1').fields.title).toBe('Weihnachten');
  });
});

describe('createEventIcs', () => {
  test('creates a valid timed event in Berlin time', () => {
    const fields = { title: 'Neu', location: 'Ort', description: '', allDay: false, start: '2026-03-29T01:30', end: '2026-03-29T04:00' };
    const out = createEventIcs('uid-1', fields, NOW);
    expect(out).toContain('PRODID:-//CalView//CalView//DE');
    expect(out).toContain('UID:uid-1');
    expect(out).toContain('BEGIN:VTIMEZONE');
    expect(out).not.toContain('DESCRIPTION');
    expect(itemHasUid(out, 'uid-1')).toBe(true);
    expect(readEventFields(out, 'uid-1')).toEqual({ recurring: false, fields: { ...fields } });
    // 01:30 CET is 00:30Z; 04:00 CEST (after the DST switch) is 02:00Z.
    const ev = new ICAL.Event(vevents(out)[0]);
    expect(ev.startDate.toJSDate().toISOString()).toBe('2026-03-29T00:30:00.000Z');
    expect(ev.endDate.toJSDate().toISOString()).toBe('2026-03-29T02:00:00.000Z');
  });

  test('creates an all-day event without a VTIMEZONE', () => {
    const fields = { title: 'Tag', location: '', description: '', allDay: true, start: '2026-12-31', end: '2026-12-31' };
    const out = createEventIcs('uid-2', fields, NOW);
    expect(out).toContain('DTSTART;VALUE=DATE:20261231');
    expect(out).toContain('DTEND;VALUE=DATE:20270101');
    expect(out).not.toContain('VTIMEZONE');
  });
});

describe('validateEventFields', () => {
  const ok = { title: 'T', allDay: false, start: '2026-01-01T10:00', end: '2026-01-01T11:00' };

  test('accepts valid fields', () => {
    expect(validateEventFields(ok)).toEqual({});
    expect(validateEventFields({ ...ok, allDay: true, start: '2026-01-01', end: '2026-01-01' })).toEqual({});
  });

  test('requires a title and an end after the start', () => {
    expect(validateEventFields({ ...ok, title: '  ' })).toHaveProperty('title');
    expect(validateEventFields({ ...ok, end: '2026-01-01T10:00' })).toHaveProperty('end');
    expect(validateEventFields({ ...ok, allDay: true, start: '2026-01-02', end: '2026-01-01' })).toHaveProperty('end');
    expect(validateEventFields({ ...ok, start: '' })).toHaveProperty('start');
  });
});

test('newUid returns distinct v4 UUIDs', () => {
  const a = newUid();
  expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(newUid()).not.toBe(a);
});
