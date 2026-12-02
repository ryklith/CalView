import { createCalDavClient } from './client';
import { CalDavError, ErrorKind } from './errors';

const CAL = 'https://cal.example.org/group/cal/';
const credentials = { username: 'editör', password: 'pä:ss' };

function respond(status, body = '') {
  return Promise.resolve(new Response(body, { status }));
}

function itemXml(href, etag, uid) {
  return `<?xml version="1.0"?><multistatus xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><response><href>${href}</href>
<propstat><prop><getetag>${etag}</getetag><C:calendar-data>BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:${uid}
DTSTART:20260101T100000Z
END:VEVENT
END:VCALENDAR
</C:calendar-data></prop><status>HTTP/1.1 200 OK</status></propstat></response></multistatus>`;
}

let client;
beforeEach(() => {
  global.fetch = jest.fn();
  client = createCalDavClient(CAL);
});

test('sends UTF-8 Basic auth and never ambient credentials', async () => {
  fetch.mockReturnValue(respond(204));
  await client.deleteItem({ url: `${CAL}a.ics`, etag: '"e1"' }, credentials);
  const [url, init] = fetch.mock.calls[0];
  expect(url).toBe(`${CAL}a.ics`);
  expect(init.method).toBe('DELETE');
  expect(init.credentials).toBe('omit');
  expect(init.headers['If-Match']).toBe('"e1"');
  const decoded = new TextDecoder().decode(
    Uint8Array.from(atob(init.headers.Authorization.replace('Basic ', '')), (c) => c.charCodeAt(0))
  );
  expect(decoded).toBe('editör:pä:ss');
});

test('findItemByUid resolves the href and keeps only the exact UID', async () => {
  const xml = itemXml('/group/cal/x.ics', '"e9"', 'abc-123');
  fetch.mockReturnValue(respond(207, xml));
  const item = await client.findItemByUid('abc-123', credentials);
  expect(item).toMatchObject({ url: 'https://cal.example.org/group/cal/x.ics', etag: '"e9"' });
  expect(fetch.mock.calls[0][1].body).toContain('<c:text-match collation="i;octet">abc-123</c:text-match>');

  fetch.mockReturnValue(respond(207, itemXml('/group/cal/y.ics', '"e1"', 'abc-1234')));
  await expect(client.findItemByUid('abc-123', credentials)).rejects.toMatchObject({ kind: ErrorKind.NOT_FOUND });
});

test('createItem refuses to overwrite and updateItem guards with the ETag', async () => {
  fetch.mockReturnValue(respond(201));
  await client.createItem('new uid', 'ICS', credentials);
  expect(fetch.mock.calls[0][0]).toBe(`${CAL}new%20uid.ics`);
  expect(fetch.mock.calls[0][1].headers['If-None-Match']).toBe('*');

  fetch.mockReturnValue(respond(412));
  await expect(client.updateItem({ url: `${CAL}a.ics`, etag: '"old"' }, 'ICS', credentials)).rejects.toMatchObject({
    kind: ErrorKind.CONFLICT,
  });
  expect(fetch.mock.calls[1][1].headers['If-Match']).toBe('"old"');
});

test('verifyWriteAccess distinguishes wrong password from missing rights', async () => {
  fetch.mockReturnValue(respond(401));
  await expect(client.verifyWriteAccess(credentials)).rejects.toMatchObject({ kind: ErrorKind.UNAUTHORIZED });

  const readOnly = `<?xml version="1.0"?><multistatus xmlns="DAV:"><response><href>/group/cal/</href><propstat><prop>
<current-user-privilege-set><privilege><read/></privilege></current-user-privilege-set></prop>
<status>HTTP/1.1 200 OK</status></propstat></response></multistatus>`;
  fetch.mockReturnValue(respond(207, readOnly));
  await expect(client.verifyWriteAccess(credentials)).rejects.toMatchObject({ kind: ErrorKind.FORBIDDEN });

  fetch.mockReturnValue(respond(207, readOnly.replace('<read/>', '<read/></privilege><privilege><write-content/>')));
  await expect(client.verifyWriteAccess(credentials)).resolves.toBeUndefined();
});

test('network failures (including CORS rejections) become NETWORK errors', async () => {
  fetch.mockReturnValue(Promise.reject(new TypeError('Failed to fetch')));
  const error = await client.fetchCalendar().catch((e) => e);
  expect(error).toBeInstanceOf(CalDavError);
  expect(error.kind).toBe(ErrorKind.NETWORK);
});
