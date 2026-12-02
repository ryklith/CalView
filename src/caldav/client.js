import { CalDavError, ErrorKind, errorFromStatus } from './errors';
import { parseCalendarItems, parsePrivileges } from './multistatus';
import { itemHasUid } from '../ical/eventFields';

// Thin CalDAV client for one calendar collection. Reads are anonymous unless
// credentials are passed; writes always need them. Authorization is never
// ambient (credentials: 'omit'): only requests that explicitly carry the
// editor's password can write, so other sites cannot ride on a session.

function basicAuth({ username, password }) {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return `Basic ${btoa(binary)}`;
}

async function request(url, { method = 'GET', credentials = null, headers = {}, body, cache = 'no-store' }) {
  const allHeaders = { ...headers };
  if (credentials) allHeaders.Authorization = basicAuth(credentials);
  try {
    return await fetch(url, { method, headers: allHeaders, body, credentials: 'omit', cache });
  } catch (e) {
    throw new CalDavError(ErrorKind.NETWORK, `${method} ${url}: ${e.message}`);
  }
}

function xmlEscape(s) {
  return s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function createCalDavClient(calendarUrl) {
  // The whole calendar as one iCalendar document. `cache: 'no-cache'` lets
  // the browser revalidate with the server's ETag, so an unchanged calendar
  // costs a 304 instead of a full download.
  async function fetchCalendar() {
    const res = await request(calendarUrl, { cache: 'no-cache' });
    if (!res.ok) throw errorFromStatus(res.status, 'Kalender laden');
    return res.text();
  }

  // Succeeds only if the credentials are accepted and allow writing events.
  async function verifyWriteAccess(credentials) {
    const res = await request(calendarUrl, {
      method: 'PROPFIND',
      credentials,
      headers: { Depth: '0', 'Content-Type': 'application/xml; charset=utf-8' },
      body:
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<d:propfind xmlns:d="DAV:"><d:prop><d:current-user-privilege-set/></d:prop></d:propfind>',
    });
    if (res.status !== 207) throw errorFromStatus(res.status, 'Zugang prüfen');
    const privileges = parsePrivileges(await res.text());
    if (!['all', 'write', 'write-content'].some((p) => privileges.has(p))) {
      throw new CalDavError(ErrorKind.FORBIDDEN, 'Zugang prüfen: keine Schreibrechte', 403);
    }
  }

  // The stored item (resource) holding the event with this UID, including
  // its recurrence overrides. Hrefs are server-chosen and need not match the
  // UID, hence the query.
  async function findItemByUid(uid, credentials) {
    const res = await request(calendarUrl, {
      method: 'REPORT',
      credentials,
      headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' },
      body:
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">' +
        '<d:prop><d:getetag/><c:calendar-data/></d:prop>' +
        '<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT">' +
        '<c:prop-filter name="UID">' +
        `<c:text-match collation="i;octet">${xmlEscape(uid)}</c:text-match>` +
        '</c:prop-filter></c:comp-filter></c:comp-filter></c:filter>' +
        '</c:calendar-query>',
    });
    if (res.status !== 207) throw errorFromStatus(res.status, 'Termin suchen');
    // text-match is a substring match; keep only the exact UID.
    const item = parseCalendarItems(await res.text()).find((i) => itemHasUid(i.data, uid));
    if (!item) throw new CalDavError(ErrorKind.NOT_FOUND, `Termin ${uid} nicht gefunden`, 404);
    if (!item.etag) throw new CalDavError(ErrorKind.HTTP, 'Termin suchen: Server liefert kein ETag');
    return { url: new URL(item.href, calendarUrl).toString(), etag: item.etag, ics: item.data };
  }

  async function putItem(url, ics, credentials, precondition) {
    const res = await request(url, {
      method: 'PUT',
      credentials,
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...precondition },
      body: ics,
    });
    if (!res.ok) throw errorFromStatus(res.status, 'Termin speichern');
  }

  // New item; fails with CONFLICT rather than overwrite an existing one.
  function createItem(uid, ics, credentials) {
    const url = new URL(`${encodeURIComponent(uid)}.ics`, calendarUrl).toString();
    return putItem(url, ics, credentials, { 'If-None-Match': '*' });
  }

  // Fails with CONFLICT if the item changed since `item` was read.
  function updateItem(item, ics, credentials) {
    return putItem(item.url, ics, credentials, { 'If-Match': item.etag });
  }

  async function deleteItem(item, credentials) {
    const res = await request(item.url, {
      method: 'DELETE',
      credentials,
      headers: { 'If-Match': item.etag },
    });
    if (!res.ok) throw errorFromStatus(res.status, 'Termin löschen');
  }

  return { fetchCalendar, verifyWriteAccess, findItemByUid, createItem, updateItem, deleteItem };
}
