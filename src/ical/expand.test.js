import { expandEventsBetween } from './expand';
import { eventDayKeys } from '../lib/eventDays';

// Viewers outside Berlin must see the same days and times as viewers in it.
// The suite runs in America/New_York (scripts/jest-global-setup.js).

const ics = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//t//t//EN',
  'BEGIN:VEVENT',
  'UID:allday',
  'DTSTAMP:20260101T000000Z',
  'DTSTART;VALUE=DATE:20261205',
  'DTEND;VALUE=DATE:20261206',
  'SUMMARY:Putztag',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:floating',
  'DTSTAMP:20260101T000000Z',
  'DTSTART:20261207T190000',
  'DTEND:20261207T200000',
  'SUMMARY:Ohne Zeitzone',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:weekly-allday',
  'DTSTAMP:20260101T000000Z',
  'DTSTART;VALUE=DATE:20261201',
  'DTEND;VALUE=DATE:20261202',
  'RRULE:FREQ=WEEKLY;COUNT=2',
  'SUMMARY:Woche',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('a viewer outside Berlin', () => {
  test('runs in a non-Berlin time zone', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/New_York');
  });

  const events = expandEventsBetween(ics, new Date('2026-11-25T00:00:00Z'), new Date('2026-12-31T00:00:00Z'));

  const find = (uid) => events.filter((e) => e.uid === uid);

  test('all-day events cover exactly their Berlin days', () => {
    const [putztag] = find('allday');
    expect(putztag.allDay).toBe(true);
    expect(putztag.start.toISOString()).toBe('2026-12-04T23:00:00.000Z');
    expect(eventDayKeys(putztag)).toEqual(['2026-12-05']);
    expect(find('weekly-allday').map(eventDayKeys)).toEqual([['2026-12-01'], ['2026-12-08']]);
  });

  test('floating times are read as Berlin wall clock', () => {
    const [ev] = find('floating');
    expect(ev.start.toISOString()).toBe('2026-12-07T18:00:00.000Z');
    expect(ev.end.toISOString()).toBe('2026-12-07T19:00:00.000Z');
  });
});
