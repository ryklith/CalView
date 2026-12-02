// Parsing of WebDAV 207 Multi-Status bodies (RFC 4918), namespace-aware so
// any server prefix choice works.
const DAV = 'DAV:';
const CALDAV = 'urn:ietf:params:xml:ns:caldav';

function firstText(parent, ns, localName) {
  const el = parent.getElementsByTagNameNS(ns, localName)[0];
  return el ? el.textContent : null;
}

// Only properties reported with a 2xx propstat count; servers list missing
// properties under a 404 propstat.
function okProps(response) {
  return Array.from(response.getElementsByTagNameNS(DAV, 'propstat')).filter((ps) => {
    const status = firstText(ps, DAV, 'status') || '';
    return /\s2\d\d\s/.test(` ${status} `);
  });
}

function parse(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Invalid multistatus XML');
  }
  return Array.from(doc.getElementsByTagNameNS(DAV, 'response'));
}

// calendar-query / calendar-multiget responses: one entry per item.
export function parseCalendarItems(xml) {
  return parse(xml).flatMap((response) => {
    const href = firstText(response, DAV, 'href');
    let etag = null;
    let data = null;
    for (const ps of okProps(response)) {
      etag = etag ?? firstText(ps, DAV, 'getetag');
      data = data ?? firstText(ps, CALDAV, 'calendar-data');
    }
    if (!href || !data) return [];
    return [{ href, etag, data }];
  });
}

// PROPFIND current-user-privilege-set: the privilege names (local names) the
// authenticated user holds on the requested resource.
export function parsePrivileges(xml) {
  const names = new Set();
  for (const response of parse(xml)) {
    for (const ps of okProps(response)) {
      for (const set of Array.from(ps.getElementsByTagNameNS(DAV, 'current-user-privilege-set'))) {
        for (const priv of Array.from(set.getElementsByTagNameNS(DAV, 'privilege'))) {
          for (const child of Array.from(priv.children)) names.add(child.localName);
        }
      }
    }
  }
  return names;
}
