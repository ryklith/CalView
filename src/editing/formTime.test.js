import { toFormState, toFields, newEventFields, moveStart } from './formTime';

test('round-trips timed and all-day fields', () => {
  const timed = { title: 'A', location: '', description: '', allDay: false, start: '2026-01-01T10:00', end: '2026-01-02T01:30' };
  expect(toFields(toFormState(timed))).toEqual(timed);
  const allDay = { title: 'B', location: 'x', description: 'y', allDay: true, start: '2026-01-01', end: '2026-01-03' };
  const state = toFormState(allDay);
  expect(state).toMatchObject({ startTime: '18:00', endTime: '19:00' });
  expect(toFields(state)).toEqual(allDay);
});

test('switching an all-day event to timed uses the default times', () => {
  const state = { ...toFormState({ title: '', location: '', description: '', allDay: true, start: '2026-05-01', end: '2026-05-01' }), allDay: false };
  expect(toFields(state)).toMatchObject({ start: '2026-05-01T18:00', end: '2026-05-01T19:00' });
});

describe('newEventFields', () => {
  test('starts at the next full hour today (Berlin time)', () => {
    // 09:20 UTC in winter is 10:20 in Berlin.
    expect(newEventFields(new Date('2026-12-02T09:20:00Z'))).toMatchObject({
      allDay: false,
      start: '2026-12-02T11:00',
      end: '2026-12-02T12:00',
    });
  });

  test('late in the day, and on other days, starts at 18:00', () => {
    expect(newEventFields(new Date('2026-12-02T22:30:00Z'))).toMatchObject({ start: '2026-12-02T18:00' });
    expect(newEventFields(new Date('2026-12-02T09:20:00Z'), '2026-12-24')).toMatchObject({
      start: '2026-12-24T18:00',
      end: '2026-12-24T19:00',
    });
  });
});

describe('moveStart', () => {
  const base = toFormState({ title: '', location: '', description: '', allDay: false, start: '2026-03-01T22:00', end: '2026-03-02T01:00' });

  test('keeps the duration across midnight', () => {
    expect(moveStart(base, '2026-03-05', '23:30')).toMatchObject({
      startDate: '2026-03-05',
      startTime: '23:30',
      endDate: '2026-03-06',
      endTime: '02:30',
    });
  });

  test('keeps the day span of all-day events', () => {
    const allDay = { ...base, allDay: true, startDate: '2026-03-01', endDate: '2026-03-03' };
    expect(moveStart(allDay, '2026-03-10', base.startTime)).toMatchObject({ startDate: '2026-03-10', endDate: '2026-03-12' });
  });

  test('leaves the end alone while the start is incomplete', () => {
    expect(moveStart(base, '', '22:00')).toMatchObject({ startDate: '', endDate: '2026-03-02' });
  });
});
