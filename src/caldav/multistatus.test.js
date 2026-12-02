import { parseCalendarItems, parsePrivileges } from './multistatus';

test('parses calendar-query responses, ignoring 404 propstats', () => {
  const xml = `<?xml version="1.0"?>
<multistatus xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <response>
    <href>/group/cal/a.ics</href>
    <propstat><prop><getetag>"e1"</getetag><C:calendar-data>BEGIN:VCALENDAR&#13;
END:VCALENDAR&#13;
</C:calendar-data></prop><status>HTTP/1.1 200 OK</status></propstat>
    <propstat><prop><C:other/></prop><status>HTTP/1.1 404 Not Found</status></propstat>
  </response>
  <response>
    <href>/group/cal/no-data.ics</href>
    <propstat><prop><getetag>"e2"</getetag></prop><status>HTTP/1.1 200 OK</status></propstat>
  </response>
</multistatus>`;
  expect(parseCalendarItems(xml)).toEqual([
    { href: '/group/cal/a.ics', etag: '"e1"', data: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n' },
  ]);
});

test('parses privileges regardless of namespace prefix', () => {
  const xml = `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:response><d:href>/c/</d:href>
<d:propstat><d:prop><d:current-user-privilege-set>
<d:privilege><d:read/></d:privilege><d:privilege><c:read-free-busy/></d:privilege><d:privilege><d:write-content/></d:privilege>
</d:current-user-privilege-set></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>`;
  expect(parsePrivileges(xml)).toEqual(new Set(['read', 'read-free-busy', 'write-content']));
});

test('throws on malformed XML', () => {
  expect(() => parseCalendarItems('<nope')).toThrow();
});
