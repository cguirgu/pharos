/**
 * Widget snapshot (src/domain/widgets.ts): the fast/feast timeline and the
 * personal numbers the iOS widgets read. Must agree with the calendar engine
 * and with the Today tab's flame and kept/due counts.
 */
import { buildWidgetSnapshot, widgetDay, WIDGET_DAYS } from '../../src/domain/widgets';
import { addDays, fastingOn, getDayInfo, liturgicalLabel } from '../../src/domain/coptic';
import { dateKey, globalFlame } from '../../src/domain/rule';
import type { Practice, PracticeLog } from '../../src/domain/rule';
import type { CivilDate } from '../../src/domain/coptic';

const daily = (id: string, state: Practice['state'] = 'active'): Practice => ({
  id, createdAt: 0, name: id, category: 'prayer', kind: 'custom',
  cadence: { type: 'daily' }, measure: 'binary', state, sortOrder: 0,
});
const kept = (id: string, date: CivilDate): PracticeLog => ({ practiceId: id, date, status: 'kept' });

describe('widgetDay', () => {
  test('ordinary Wednesday and Friday are named weekday fasts', () => {
    const wed = widgetDay({ year: 2026, month: 10, day: 7 });
    expect(wed).toMatchObject({ fastLevel: 'fast', fastName: 'Wednesday fast', fastShort: 'Vegan', fishAllowed: false });
    const fri = widgetDay({ year: 2026, month: 10, day: 9 });
    expect(fri.fastName).toBe('Friday fast');
  });

  test('an ordinary Monday has no fast', () => {
    const d = widgetDay({ year: 2026, month: 10, day: 5 });
    expect(d).toMatchObject({ fastLevel: 'none', fastName: 'No fast', fastShort: 'No fast' });
  });

  test('the Nativity Fast is named by its season, with fish on weekdays', () => {
    const tue = widgetDay({ year: 2026, month: 12, day: 8 });
    expect(tue).toMatchObject({ fastLevel: 'fast-fish', fastName: 'Nativity Fast', fishAllowed: true });
    expect(tue.fastShort).toBe('Vegan · fish permitted');
    const wed = widgetDay({ year: 2026, month: 12, day: 9 });
    expect(wed).toMatchObject({ fastLevel: 'fast', fishAllowed: false });
  });

  test('the Holy Fifty has no fast, even on Wednesday', () => {
    // Orthodox Pascha 2027 is 2 May; 5 May is the Wednesday after.
    const d = widgetDay({ year: 2027, month: 5, day: 5 });
    expect(d.fastLevel).toBe('none');
    expect(d.fastName).toBe('No fast');
  });

  test('Great Lent weekdays are strict', () => {
    const d = widgetDay({ year: 2027, month: 3, day: 17 }); // a Wednesday in Lent 2027
    expect(d.fastLevel).toBe('strict');
    expect(d.fastName).toBe('Great Fast');
  });

  test('agrees with the calendar engine and the Today label on every day for a year', () => {
    let date: CivilDate = { year: 2026, month: 1, day: 1 };
    for (let i = 0; i < 365; i++) {
      const w = widgetDay(date);
      const info = getDayInfo(date);
      expect(w.fastLevel).toBe(fastingOn(date).level);
      expect(w.ruling).toBe(info.fast.ruling);
      expect(w.label).toBe(liturgicalLabel(info));
      expect(w.feastName).toBe(info.feast?.name ?? null);
      expect(w.date).toBe(dateKey(date));
      expect(w.fastName === 'No fast').toBe(w.fastLevel === 'none');
      date = addDays(date, 1);
    }
  });
});

describe('buildWidgetSnapshot', () => {
  const TODAY: CivilDate = { year: 2026, month: 10, day: 20 };

  test('precomputes consecutive days starting today', () => {
    const s = buildWidgetSnapshot({ today: TODAY, signedIn: true, practices: [], logsByPractice: {}, restDays: new Set() });
    expect(s.days).toHaveLength(WIDGET_DAYS);
    s.days.forEach((d, i) => expect(d.date).toBe(dateKey(addDays(TODAY, i))));
    expect(s.day).toBe('2026-10-20');
    expect(s.v).toBe(1);
  });

  test('streak and kept/due match the Today tab', () => {
    const a = daily('a');
    const b = daily('b');
    const paused = daily('c', 'paused');
    const logsByPractice = {
      a: [-3, -2, -1, 0].map((n) => kept('a', addDays(TODAY, n))),
      b: [-3, -2, -1].map((n) => kept('b', addDays(TODAY, n))),
    };
    const restDays = new Set<string>();
    const s = buildWidgetSnapshot({ today: TODAY, signedIn: true, practices: [a, b, paused], logsByPractice, restDays });
    expect(s.streak).toBe(globalFlame([a, b], logsByPractice, { today: TODAY, restDays }));
    expect(s.streak).toBe(3);
    expect(s.todayDue).toBe(2);
    expect(s.todayKept).toBe(1);
    expect(s.todayComplete).toBe(false);
    // Practices created at epoch 0 are due every day, so unlogged days are missed.
    expect(s.week).toEqual(['missed', 'missed', 'missed', 'kept', 'kept', 'kept', 'pending']);
  });

  test('a missed day and a rest day show in the week row', () => {
    const a = daily('a');
    const logsByPractice = { a: [kept('a', addDays(TODAY, -1)), kept('a', TODAY)] };
    const restDays = new Set([dateKey(addDays(TODAY, -3))]);
    const s = buildWidgetSnapshot({
      today: TODAY, signedIn: true, practices: [a], logsByPractice, restDays,
    });
    // The practice was created at 0, so the earlier days count as due.
    expect(s.week.slice(3)).toEqual(['rest', 'missed', 'kept', 'kept']);
    expect(s.todayComplete).toBe(true);
    expect(s.streak).toBe(2);
  });

  test('a rest day today counts as complete', () => {
    const s = buildWidgetSnapshot({
      today: TODAY, signedIn: true, practices: [daily('a')], logsByPractice: {}, restDays: new Set([dateKey(TODAY)]),
    });
    expect(s.todayRest).toBe(true);
    expect(s.todayComplete).toBe(true);
  });

  test('signed out: no personal data, but the fast timeline is still there', () => {
    const s = buildWidgetSnapshot({
      today: TODAY, signedIn: false, practices: [daily('a')], logsByPractice: { a: [kept('a', TODAY)] }, restDays: new Set(),
    });
    expect(s).toMatchObject({ signedIn: false, streak: 0, todayKept: 0, todayDue: 0 });
    expect(s.days).toHaveLength(WIDGET_DAYS);
  });
});
