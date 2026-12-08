/**
 * Widget bridge (src/platform/widgets.ts) and sync (src/state/widgets.ts).
 */
import { setWidgetStorageForTests, writeWidgetSnapshot, type WidgetStorage } from '../../src/platform/widgets';
import { syncWidgets } from '../../src/state/widgets';
import { buildWidgetSnapshot, WIDGET_SNAPSHOT_KEY } from '../../src/domain/widgets';
import { useRule } from '../../src/state/rule';
import { useClock } from '../../src/state/clock';
import { MemoryRepo, setRepo } from '../../src/db/repo';
import type { CivilDate } from '../../src/domain/coptic';

const TODAY: CivilDate = { year: 2026, month: 10, day: 7 };

function fakeStorage() {
  const writes: Array<[string, string]> = [];
  let reloads = 0;
  const storage: WidgetStorage = {
    setString: (k, v) => void writes.push([k, v]),
    reload: () => void reloads++,
  };
  return { storage, writes, reloads: () => reloads };
}

const snap = () =>
  buildWidgetSnapshot({ today: TODAY, signedIn: true, practices: [], logsByPractice: {}, restDays: new Set() });

afterEach(() => setWidgetStorageForTests(undefined));

test('no native module: nothing is written', () => {
  setWidgetStorageForTests(null);
  expect(writeWidgetSnapshot(snap())).toBe(false);
});

test('writes JSON under the versioned key and reloads, then skips an unchanged snapshot', () => {
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);
  expect(writeWidgetSnapshot(snap())).toBe(true);
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0]![0]).toBe(WIDGET_SNAPSHOT_KEY);
  expect(JSON.parse(f.writes[0]![1]).day).toBe('2026-10-07');
  expect(f.reloads()).toBe(1);

  expect(writeWidgetSnapshot(snap())).toBe(false);
  expect(f.writes).toHaveLength(1);
});

test('syncWidgets builds from the rule store and the clock; sign-out clears personal data', async () => {
  setRepo(new MemoryRepo());
  useClock.getState().setOverride(TODAY);
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);

  await useRule.getState().load('acct-1');
  await useRule.getState().savePractice({
    id: 'p', createdAt: 0, name: 'Prayer', category: 'prayer', kind: 'custom',
    cadence: { type: 'daily' }, measure: 'binary', state: 'active', sortOrder: 0,
  });
  await useRule.getState().toggle(useRule.getState().practices[0]!, TODAY);
  expect(syncWidgets()).toBe(true);
  const signedIn = JSON.parse(f.writes.at(-1)![1]);
  expect(signedIn).toMatchObject({ signedIn: true, todayKept: 1, todayDue: 1, todayComplete: true });

  useRule.getState().clear();
  expect(syncWidgets()).toBe(true);
  expect(JSON.parse(f.writes.at(-1)![1])).toMatchObject({ signedIn: false, streak: 0, todayDue: 0 });

  useClock.getState().clearOverride();
});
