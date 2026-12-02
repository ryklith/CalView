import { parseConfig } from './config';

test('accepts a minimal config and fills defaults', () => {
  expect(parseConfig({ calendarUrl: 'https://cal.example.org/group/abc' })).toEqual({
    config: {
      calendarUrl: 'https://cal.example.org/group/abc/',
      title: 'Kalender',
      editing: false,
      editorUsername: null,
    },
  });
});

test('takes title, editing and editor username', () => {
  const { config } = parseConfig({
    calendarUrl: 'https://cal.example.org/g/c/',
    title: ' Hausplenum ',
    editing: true,
    editorUsername: ' editor ',
  });
  expect(config).toEqual({
    calendarUrl: 'https://cal.example.org/g/c/',
    title: 'Hausplenum',
    editing: true,
    editorUsername: 'editor',
  });
});

test('treats null and empty optional values as unset', () => {
  const { config } = parseConfig({ calendarUrl: 'https://x.org/c/', title: null, editorUsername: '' });
  expect(config).toMatchObject({ title: 'Kalender', editorUsername: null });
});

test.each([
  [undefined, /config.js/],
  [{}, /calendarUrl/],
  [{ calendarUrl: 'not a url' }, /gültige URL/],
  [{ calendarUrl: 'ftp://x.org/c/' }, /http/],
  [{ calendarUrl: 'https://x.org/c/', editing: 'yes' }, /editing/],
])('rejects %p', (raw, message) => {
  const result = parseConfig(raw);
  expect(result.config).toBeUndefined();
  expect(result.error).toMatch(message);
});
