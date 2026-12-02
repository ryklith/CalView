# CalView

A lightweight, mobile-first viewer and editor for a Radicale CalDAV calendar.
Anyone with the link can read the calendar.
People who know the shared editor password can create, edit and delete events.

> Continuation of the archived [Eidenz/CalView](https://github.com/Eidenz/CalView), substantially rewritten.
> Original work © Eidenz, MIT-licensed.

## Features

- Public, anonymous read access: "what's coming up?", grouped by day, with lazy expansion of recurring events.
- Optional editing behind a shared password: create, edit and delete events, no personal accounts needed.
- Radicale enforces who may write: CalView itself holds no secrets and needs no server-side code.
- Edits change only what the form shows and keep everything else other calendar clients stored (alarms, attendees, custom properties).
- Concurrent edits are detected (ETag preconditions): nobody silently overwrites someone else's change.
- One Docker image for any number of calendars, configured at container start.
- All times in `Europe/Berlin`, UI in German, independent of the viewer's own time zone.

## How editing works

Visitors see a lock icon in the header.
Tapping it asks for the editor password; CalView checks it against Radicale and, if it grants write access, switches to editor mode.
The password stays in that browser's local storage until the editor leaves editor mode.
Editors then see a "+" button and "Bearbeiten" / "Löschen" on every event.

Recurring events are edited as a whole series: title, location and description can change, date and time of a series cannot.
Occurrences that were deliberately changed in another client keep their own values.

CalView sends the credentials only on write requests, as an explicit `Authorization` header.
Whether a request is allowed is decided by Radicale alone, so the security of the calendar is exactly the security of the Radicale configuration below.

> **Trade-off:** everyone with the shared password can change and delete every event in that calendar, and changes cannot be traced to a person.
> If the password leaks or someone leaves the group, change it in Radicale's htpasswd file; editors are asked for the new one on their next save.

## Configuration

The image writes `config.js` from these environment variables on every container start:

| Variable | Required | Meaning |
| --- | --- | --- |
| `CALVIEW_CALENDAR_URL` | yes | Public URL of the Radicale calendar collection, e.g. `https://cal.example.org/group/2f6c…/` |
| `CALVIEW_TITLE` | no | Page heading and browser tab title (default `Kalender`) |
| `CALVIEW_EDITING` | no | `true` shows the editor login (default `false`: read-only) |
| `CALVIEW_EDITOR_USERNAME` | no | Shared editor username; if set, editors only type the password, otherwise they type both |

No password ever goes into the configuration.

### Several calendars

Run one container per calendar, each with its own variables and port (or virtual host).
See [`docker-compose.yml`](docker-compose.yml) for an example service.
Browser data (cache, stored password) is kept per calendar URL, so instances can share a domain.

## Radicale setup

Each calendar needs three things on its Radicale server.
The permission flags below need Radicale 3.3.0 or newer (`d`, `o`) and 3.8.4 or newer (`l`); check with `radicale --version`.

### 1. An editor user

Add a dedicated user to Radicale's htpasswd file, one per calendar or group, for example with:

```
htpasswd -B /etc/radicale/users group-editor
```

Use the hash type your server's `htpasswd_encryption` setting expects.

Do not hand out the calendar owner's own login: the owner usually reaches more than this calendar and can delete the calendar itself.

### 2. Rights

With `[rights] type = from_file`, add sections like these to the rights file.
The first matching section wins, so put them above broader rules.

```ini
# Shared editor login: read and write the events of one calendar.
# d: may not delete the calendar itself, o: may not overwrite it as a whole,
# l: may not change its properties (name, color).
[group-editor]
user: group-editor
collection: owner/2f6c0d4e-0000-0000-0000-000000000000
permissions: rwdol

# Everyone else, including anonymous visitors: read only.
[group-public-read]
user: .*
collection: owner/2f6c0d4e-0000-0000-0000-000000000000
permissions: r
```

`rw` alone is not enough: with Radicale's default `permit_delete_collection = True` and `permit_overwrite_collection = True`, a user with `w` on a calendar can also delete or replace the whole calendar.
The flags `d`, `o` and `l` take exactly those rights away again.

### 3. CORS headers

The browser talks to Radicale directly, from CalView's origin, so Radicale must allow the methods and headers CalView uses.
In Radicale's config:

```ini
[headers]
Access-Control-Allow-Origin = *
Access-Control-Allow-Methods = GET, HEAD, PUT, DELETE, PROPFIND, REPORT, OPTIONS
Access-Control-Allow-Headers = Authorization, Content-Type, Depth, If-Match, If-None-Match
Access-Control-Expose-Headers = ETag
```

`Access-Control-Allow-Origin = *` is safe here because CalView never relies on cookies: every write carries the password explicitly, which other websites do not know.
If a reverse proxy in front of Radicale sets its own CORS headers, configure them there instead and make sure they are not sent twice.
A rate limit on failed logins at the proxy (for example nginx `limit_req`) makes guessing the password harder.

### Checking the setup

These requests change nothing:

```
CAL=https://cal.example.org/owner/2f6c…/

# Anonymous writes must be refused: expect 401
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE "${CAL}does-not-exist.ics"

# The editor login must work and allow writing: expect write-content in the output
curl -s -u group-editor -X PROPFIND -H 'Depth: 0' \
  --data '<propfind xmlns="DAV:"><prop><current-user-privilege-set/></prop></propfind>' "$CAL"

# The browser must be allowed to send writes: expect the headers from step 3
curl -s -i -X OPTIONS -H 'Origin: https://calview.example.org' \
  -H 'Access-Control-Request-Method: PUT' "$CAL" | grep -i access-control
```

That the editor cannot delete, replace or rename the calendar itself has no harmless test against a live server.
The end-to-end tests check it against the same rights on a throwaway Radicale (`e2e/radicale/rights`).

## Development

```
npm install
CALVIEW_CALENDAR_URL=https://… CALVIEW_EDITING=true npm run config   # writes public/config.js (needs jq)
npm start
```

Opens at http://localhost:3000.
`public/config.js` is ignored by git.

### Tests

Unit tests (run in the `America/New_York` time zone on purpose, so display logic cannot depend on the viewer's zone):

```
npm test
```

End-to-end tests run the real CalView image against a real Radicale (configured as recommended above) on a second origin, in Chromium at mobile and desktop sizes:

```
docker compose -f e2e/docker-compose.yml up --build -d
npx playwright install chromium
npm run test:e2e
docker compose -f e2e/docker-compose.yml down
```

## Project layout

```
src/
  App.js, CalendarApp.js   config gate, state and wiring
  components/              UI (list, grid, event sheet, form, dialogs, shared ui.js)
  caldav/                  CalDAV HTTP client, multistatus parsing, error kinds
  ical/                    expanding the calendar for display, reading and editing single events
  editing/                 editor session, edit actions, form helpers, German error messages
  lib/                     config, time zone helpers, browser storage
docker/write-config.sh     turns CALVIEW_* variables into config.js
e2e/                       Playwright tests, test Radicale
```

## License

MIT, see [LICENSE](LICENSE).
