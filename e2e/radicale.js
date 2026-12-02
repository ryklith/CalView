// Direct access to the test Radicale, as the calendar owner, for seeding and
// for checking what CalView actually stored.
const RADICALE = process.env.RADICALE_URL || 'http://localhost:5232';
const CALENDAR = `${RADICALE}/owner/public/`;
const OWNER = 'Basic ' + Buffer.from('owner:owner-secret').toString('base64');

async function dav(method, url, { body, headers = {} } = {}) {
  const res = await fetch(url, { method, body, headers: { Authorization: OWNER, ...headers } });
  return { status: res.status, etag: res.headers.get('etag'), text: await res.text() };
}

// Today in Berlin as 'yyyyMMdd', shifted by `days`.
function berlinDay(days = 0) {
  const d = new Date(Date.now() + days * 86400000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d).replaceAll('-', '');
}

function iso(day) {
  return `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
}

const VTZ = `BEGIN:VTIMEZONE
TZID:Europe/Berlin
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;

const wrap = (body) => `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Seed//Seed//EN\n${VTZ}\n${body}\nEND:VCALENDAR\n`.replace(/\n/g, '\r\n');

function fixtures() {
  const tomorrow = berlinDay(1);
  const weekAgo = berlinDay(-7);
  const nextOccurrence = berlinDay(7);
  return {
    'sommerfest.ics': wrap(`BEGIN:VEVENT
UID:seed-sommerfest
DTSTAMP:20260101T000000Z
DTSTART;TZID=Europe/Berlin:${tomorrow}T190000
DTEND;TZID=Europe/Berlin:${tomorrow}T203000
SUMMARY:Sommerfest
LOCATION:Hof
X-SEED-CLIENT:bleibt erhalten
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Erinnerung
TRIGGER:-PT30M
END:VALARM
END:VEVENT`),
    'plenum.ics': wrap(`BEGIN:VEVENT
UID:seed-plenum
DTSTAMP:20260101T000000Z
DTSTART;TZID=Europe/Berlin:${weekAgo}T180000
DTEND;TZID=Europe/Berlin:${weekAgo}T200000
RRULE:FREQ=WEEKLY;COUNT=20
SUMMARY:Plenum
LOCATION:Saal
END:VEVENT
BEGIN:VEVENT
UID:seed-plenum
DTSTAMP:20260101T000000Z
RECURRENCE-ID;TZID=Europe/Berlin:${nextOccurrence}T180000
DTSTART;TZID=Europe/Berlin:${nextOccurrence}T190000
DTEND;TZID=Europe/Berlin:${nextOccurrence}T210000
SUMMARY:Plenum
LOCATION:Küche
END:VEVENT`),
    'putztag.ics': wrap(`BEGIN:VEVENT
UID:seed-putztag
DTSTAMP:20260101T000000Z
DTSTART;VALUE=DATE:${berlinDay(3)}
DTEND;VALUE=DATE:${berlinDay(4)}
SUMMARY:Putztag
END:VEVENT`),
  };
}

async function resetCalendar() {
  await dav('PROPFIND', `${RADICALE}/owner/`, { headers: { Depth: '0' } }); // creates the owner's home
  await dav('DELETE', CALENDAR);
  const mk = await dav('MKCALENDAR', CALENDAR);
  if (mk.status !== 201) throw new Error(`MKCALENDAR failed: ${mk.status} ${mk.text}`);
  for (const [name, ics] of Object.entries(fixtures())) {
    const put = await dav('PUT', CALENDAR + name, { body: ics, headers: { 'Content-Type': 'text/calendar' } });
    if (put.status !== 201) throw new Error(`Seeding ${name} failed: ${put.status} ${put.text}`);
  }
}

// All stored items as { href, ics }.
async function listItems() {
  const res = await dav('REPORT', CALENDAR, {
    headers: { Depth: '1', 'Content-Type': 'application/xml' },
    body:
      '<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">' +
      '<d:prop><d:getetag/><c:calendar-data/></d:prop>' +
      '<c:filter><c:comp-filter name="VCALENDAR"/></c:filter></c:calendar-query>',
  });
  const items = [];
  const re = /<href>([^<]+)<\/href>[\s\S]*?<C:calendar-data>([\s\S]*?)<\/C:calendar-data>/g;
  let m;
  while ((m = re.exec(res.text))) items.push({ href: m[1], ics: m[2].replace(/&#13;/g, '\r') });
  return items;
}

async function itemWithUid(uid) {
  return (await listItems()).find((i) => i.ics.includes(`UID:${uid}\r`)) || null;
}

module.exports = { RADICALE, CALENDAR, dav, resetCalendar, listItems, itemWithUid, berlinDay, iso };
