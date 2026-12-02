// The Radicale rights the README recommends, checked over plain HTTP: the
// shared editor login can change events, but never the calendar itself.
const { test, expect } = require('@playwright/test');
const { CALENDAR, resetCalendar } = require('../radicale');

const editor = 'Basic ' + Buffer.from('editor:editor-secret').toString('base64');
const event = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//t//t//EN',
  'BEGIN:VEVENT',
  'UID:rights-probe',
  'DTSTAMP:20260101T000000Z',
  'DTSTART:20261210T180000Z',
  'DTEND:20261210T190000Z',
  'SUMMARY:Probe',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

async function status(method, url, { auth, body, headers = {} } = {}) {
  const res = await fetch(url, {
    method,
    body,
    headers: { ...(auth ? { Authorization: auth } : {}), 'Content-Type': 'text/calendar', ...headers },
  });
  return res.status;
}

test.beforeEach(async () => {
  await resetCalendar();
});

test('anonymous visitors can read but not write', async () => {
  expect(await status('GET', CALENDAR)).toBe(200);
  expect(await status('PUT', `${CALENDAR}rights-probe.ics`, { body: event })).toBe(401);
  expect(await status('DELETE', `${CALENDAR}sommerfest.ics`)).toBe(401);
});

test('the editor can write events but not touch the calendar itself', async () => {
  expect(await status('PUT', `${CALENDAR}rights-probe.ics`, { auth: editor, body: event })).toBe(201);
  expect(await status('DELETE', `${CALENDAR}rights-probe.ics`, { auth: editor })).toBe(200);

  expect(await status('DELETE', CALENDAR, { auth: editor })).toBe(403);
  expect(await status('PUT', CALENDAR, { auth: editor, body: event })).toBe(403);
  expect(
    await status('PROPPATCH', CALENDAR, {
      auth: editor,
      headers: { 'Content-Type': 'application/xml' },
      body: '<?xml version="1.0"?><d:propertyupdate xmlns:d="DAV:"><d:set><d:prop><d:displayname>x</d:displayname></d:prop></d:set></d:propertyupdate>',
    })
  ).toBe(403);
  expect(await status('MKCALENDAR', CALENDAR.replace('/public/', '/other/'), { auth: editor })).toBe(403);
  expect(await status('GET', CALENDAR)).toBe(200);
});
