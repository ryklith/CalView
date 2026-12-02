const { test, expect } = require('@playwright/test');
const { CALENDAR, dav, resetCalendar, itemWithUid, berlinDay, iso } = require('../radicale');

const PASSWORD = 'editor-secret';

test.beforeEach(async () => {
  await resetCalendar();
});

async function unlock(page, password = PASSWORD) {
  await page.getByRole('button', { name: 'Bearbeiten freischalten' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bearbeiten freischalten' });
  await dialog.getByLabel('Passwort').fill(password);
  await dialog.getByRole('button', { name: 'Freischalten' }).click();
  return dialog;
}

const row = (page, title) => page.getByText(title, { exact: true });

test('public visitors can read but see no way to edit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Testkalender' })).toBeVisible();
  await expect(page).toHaveTitle('Testkalender');
  await expect(row(page, 'Sommerfest')).toBeVisible();
  // 19:00 Berlin, although the browser runs in New York.
  await expect(page.getByText('19:00').first()).toBeVisible();

  await expect(page.getByRole('button', { name: 'Neuer Termin' })).toHaveCount(0);
  await row(page, 'Sommerfest').click();
  const sheet = page.getByRole('dialog', { name: 'Sommerfest' });
  await expect(sheet.getByText('19:00 – 20:30 Uhr')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Bearbeiten' })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: 'Löschen' })).toHaveCount(0);
});

test('a wrong password is refused, the right one unlocks and is remembered', async ({ page }) => {
  await page.goto('/');
  const dialog = await unlock(page, 'falsch');
  await expect(dialog.getByRole('alert')).toHaveText('Passwort falsch oder nicht mehr gültig.');
  await expect(page.getByRole('button', { name: 'Neuer Termin' })).toHaveCount(0);

  await dialog.getByLabel('Passwort').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Freischalten' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Neuer Termin' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Neuer Termin' })).toBeVisible();

  await page.getByRole('button', { name: 'Bearbeitungsmodus' }).click();
  await page.getByRole('button', { name: 'Bearbeitungsmodus beenden' }).click();
  await expect(page.getByRole('button', { name: 'Neuer Termin' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Bearbeiten freischalten' })).toBeVisible();
});

test('create an event', async ({ page }) => {
  await page.goto('/');
  await unlock(page);
  await page.getByRole('button', { name: 'Neuer Termin' }).click();
  const form = page.getByRole('dialog', { name: 'Neuer Termin' });

  // Saving without a title is refused in the form.
  await form.getByRole('button', { name: 'Speichern' }).click();
  await expect(form.getByText('Bitte einen Titel eingeben.')).toBeVisible();

  const day = iso(berlinDay(2));
  await form.getByLabel('Titel').fill('Hoffest');
  await form.getByLabel('Beginn', { exact: true }).fill(day);
  await form.getByLabel('Beginn Uhrzeit').fill('16:00');
  // Moving the start kept the one-hour duration.
  await expect(form.getByLabel('Ende Uhrzeit')).toHaveValue('17:00');
  await form.getByLabel('Ende Uhrzeit').fill('22:30');
  await form.getByLabel('Ort').fill('Innenhof');
  await form.getByLabel('Beschreibung').fill('Mit Musik\nund Essen');
  await form.getByRole('button', { name: 'Speichern' }).click();

  await expect(form).toHaveCount(0);
  await expect(row(page, 'Hoffest')).toBeVisible();

  const stored = (await dav('GET', CALENDAR)).text;
  expect(stored).toContain('SUMMARY:Hoffest');
  expect(stored).toContain(`DTSTART;TZID=Europe/Berlin:${berlinDay(2)}T160000`);
  expect(stored).toContain(`DTEND;TZID=Europe/Berlin:${berlinDay(2)}T223000`);
  expect(stored).toContain('DESCRIPTION:Mit Musik\\nund Essen');
});

test('edit an event: only the edited properties change', async ({ page }) => {
  await page.goto('/');
  await unlock(page);
  await row(page, 'Sommerfest').click();
  await page.getByRole('button', { name: 'Bearbeiten' }).click();

  const form = page.getByRole('dialog', { name: 'Termin bearbeiten' });
  await expect(form.getByLabel('Titel')).toHaveValue('Sommerfest');
  await expect(form.getByLabel('Beginn Uhrzeit')).toHaveValue('19:00');
  await form.getByLabel('Titel').fill('Sommerfest 2026');
  await form.getByLabel('Beginn Uhrzeit').fill('18:00');
  await form.getByLabel('Ort').fill('');
  await form.getByRole('button', { name: 'Speichern' }).click();

  await expect(form).toHaveCount(0);
  await expect(row(page, 'Sommerfest 2026')).toBeVisible();
  await expect(row(page, 'Sommerfest')).toHaveCount(0);

  const { ics } = await itemWithUid('seed-sommerfest');
  expect(ics).toContain('SUMMARY:Sommerfest 2026');
  expect(ics).toContain(`DTSTART;TZID=Europe/Berlin:${berlinDay(1)}T180000`);
  expect(ics).toContain(`DTEND;TZID=Europe/Berlin:${berlinDay(1)}T193000`);
  expect(ics).not.toContain('LOCATION');
  expect(ics).toContain('X-SEED-CLIENT:bleibt erhalten');
  expect(ics).toContain('BEGIN:VALARM');
});

test('edit a series: text for all, dates locked, deliberate exceptions kept', async ({ page }) => {
  await page.goto('/');
  await unlock(page);
  await page.getByText('Plenum', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Bearbeiten' }).click();

  const form = page.getByRole('dialog', { name: 'Termin bearbeiten' });
  await expect(form.getByText(/Änderungen gelten für alle Termine der Serie/)).toBeVisible();
  await expect(form.getByText(/^18:00 – 20:00 Uhr, seit /)).toBeVisible();
  await expect(form.getByLabel('Beginn', { exact: true })).toHaveCount(0);
  await form.getByLabel('Titel').fill('Hausplenum');
  await form.getByLabel('Ort').fill('Aula');
  await form.getByRole('button', { name: 'Speichern' }).click();
  await expect(form).toHaveCount(0);

  await expect(page.getByText('Plenum', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Hausplenum', { exact: true }).first()).toBeVisible();
  // The moved occurrence kept its own location.
  await expect(page.getByText('Küche')).toBeVisible();
  await expect(page.getByText('Aula').first()).toBeVisible();

  const { ics } = await itemWithUid('seed-plenum');
  expect(ics).toContain('RRULE:FREQ=WEEKLY;COUNT=20');
  expect(ics.match(/SUMMARY:Hausplenum/g)).toHaveLength(2);
  expect(ics).toContain('LOCATION:Küche');
});

test('delete an event after confirming', async ({ page }) => {
  await page.goto('/');
  await unlock(page);
  await row(page, 'Putztag').click();
  const sheet = page.getByRole('dialog', { name: 'Putztag' });
  await sheet.getByRole('button', { name: 'Löschen' }).click();
  await expect(sheet.getByText('Termin löschen?')).toBeVisible();
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();
  await sheet.getByRole('button', { name: 'Löschen' }).click();
  await sheet.getByRole('button', { name: 'Löschen' }).click();

  await expect(sheet).toHaveCount(0);
  await expect(row(page, 'Putztag')).toHaveCount(0);
  expect(await itemWithUid('seed-putztag')).toBeNull();
});

test('a concurrent change is not overwritten', async ({ page }) => {
  await page.goto('/');
  await unlock(page);
  await row(page, 'Sommerfest').click();
  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  const form = page.getByRole('dialog', { name: 'Termin bearbeiten' });
  await form.getByLabel('Titel').fill('Meine Version');

  // Someone else changes the event meanwhile.
  const item = await itemWithUid('seed-sommerfest');
  const theirs = item.ics.replace('SUMMARY:Sommerfest', 'SUMMARY:Ihre Version');
  const put = await dav('PUT', new URL(item.href, CALENDAR).toString(), {
    body: theirs,
    headers: { 'Content-Type': 'text/calendar' },
  });
  expect(put.status).toBe(204);

  await form.getByRole('button', { name: 'Speichern' }).click();
  await expect(form.getByRole('alert')).toContainText('inzwischen von jemand anderem geändert');
  expect((await itemWithUid('seed-sommerfest')).ics).toContain('SUMMARY:Ihre Version');
});

test('a changed password asks again and keeps what was typed', async ({ page }) => {
  await page.goto('/');
  // An editor whose stored password is no longer valid.
  await page.evaluate(() => {
    localStorage.setItem(
      `calview:editor:${window.CALVIEW_CONFIG.calendarUrl}`,
      JSON.stringify({ username: 'editor', password: 'altes-passwort' })
    );
  });
  await page.reload();

  await page.getByRole('button', { name: 'Neuer Termin' }).click();
  const form = page.getByRole('dialog', { name: 'Neuer Termin' });
  await form.getByLabel('Titel').fill('Nach Passwortwechsel');
  await form.getByRole('button', { name: 'Speichern' }).click();

  const login = page.getByRole('dialog', { name: 'Bearbeiten freischalten' });
  await expect(login.getByText(/Passwort wurde geändert/)).toBeVisible();
  await login.getByLabel('Passwort').fill(PASSWORD);
  await login.getByRole('button', { name: 'Freischalten' }).click();
  await expect(login).toHaveCount(0);

  await expect(form.getByLabel('Titel')).toHaveValue('Nach Passwortwechsel');
  await form.getByRole('button', { name: 'Speichern' }).click();
  await expect(form).toHaveCount(0);
  await expect(row(page, 'Nach Passwortwechsel')).toBeVisible();
});
