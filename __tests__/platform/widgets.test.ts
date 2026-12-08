/**
 * Widget bridge (src/platform/widgets.ts) and sync (src/state/widgets.ts).
 */
import { setWidgetStorageForTests, writeWidgetSnapshot, type WidgetStorage } from '../../src/platform/widgets';
import { startWidgetSync, syncWidgets } from '../../src/state/widgets';
import { buildWidgetSnapshot, WIDGET_SNAPSHOT_KEY } from '../../src/domain/widgets';
import { useAuth } from '../../src/state/auth';
import { useRule } from '../../src/state/rule';
import { useClock } from '../../src/state/clock';
import { MemoryRepo, setRepo, type Account } from '../../src/db/repo';
import type { CivilDate } from '../../src/domain/coptic';
import type { Practice } from '../../src/domain/rule';

const TODAY: CivilDate = { year: 2026, month: 10, day: 7 };
const ACCOUNT = { id: 'acct-1', onboardingComplete: true } as unknown as Account;
const PRAYER: Practice = {
  id: 'p', createdAt: 0, name: 'Prayer', category: 'prayer', kind: 'custom',
  cadence: { type: 'daily' }, measure: 'binary', state: 'active', sortOrder: 0,
};

function fakeStorage() {
  const writes: Array<[string, string]> = [];
  let reloads = 0;
  const storage: WidgetStorage = {
    setString: (k, v) => void writes.push([k, v]),
    reload: () => void reloads++,
  };
  const last = () => JSON.parse(writes.at(-1)![1]);
  return { storage, writes, last, reloads: () => reloads };
}

const snap = () =>
  buildWidgetSnapshot({ today: TODAY, signedIn: true, practices: [], logsByPractice: {}, restDays: new Set() });

async function signIn() {
  useAuth.setState({ loaded: true, account: ACCOUNT });
  await useRule.getState().load(ACCOUNT.id);
  await useRule.getState().savePractice(PRAYER);
  await useRule.getState().toggle(useRule.getState().practices[0]!, TODAY);
}

beforeEach(() => {
  setRepo(new MemoryRepo());
  useClock.getState().setOverride(TODAY);
  useAuth.setState({ loaded: false, account: null });
  useRule.setState({ loaded: false, accountId: null, practices: [], logs: [], restDays: new Set() });
});

afterEach(() => {
  setWidgetStorageForTests(undefined);
  useClock.getState().clearOverride();
  jest.useRealTimers();
});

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
  expect(f.last().day).toBe('2026-10-07');
  expect(f.reloads()).toBe(1);

  expect(writeWidgetSnapshot(snap())).toBe(false);
  expect(f.writes).toHaveLength(1);
});

test('nothing is written while the session is still being restored', () => {
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);
  expect(syncWidgets()).toBe(false);
  expect(f.writes).toHaveLength(0);
});

test('a signed-out launch writes the public snapshot even though the rule never loaded', () => {
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);
  useAuth.setState({ loaded: true, account: null });
  expect(useRule.getState().loaded).toBe(false);
  expect(syncWidgets()).toBe(true);
  expect(f.last()).toMatchObject({ signedIn: false, streak: 0, todayDue: 0 });
  expect(f.last().days.length).toBeGreaterThan(0);
});

test('signed in: personal numbers from the rule store; sign-out clears them', async () => {
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);
  await signIn();
  expect(syncWidgets()).toBe(true);
  expect(f.last()).toMatchObject({ signedIn: true, todayKept: 1, todayDue: 1, todayComplete: true });

  useRule.getState().clear();
  useAuth.setState({ account: null });
  expect(syncWidgets()).toBe(true);
  expect(f.last()).toMatchObject({ signedIn: false, streak: 0, todayDue: 0 });
});

test('startWidgetSync: sign-out is written immediately, ordinary edits are debounced', async () => {
  const f = fakeStorage();
  setWidgetStorageForTests(f.storage);
  await signIn();
  jest.useFakeTimers();
  const stop = startWidgetSync();
  try {
    jest.advanceTimersByTime(600);
    expect(f.last()).toMatchObject({ signedIn: true });
    const count = f.writes.length;

    // An ordinary change waits for the debounce.
    useRule.setState({ restDays: new Set(['2026-10-07']) });
    expect(f.writes).toHaveLength(count);
    jest.advanceTimersByTime(600);
    expect(f.writes).toHaveLength(count + 1);

    // Sign-out: no timer needed.
    useRule.getState().clear();
    expect(f.last()).toMatchObject({ signedIn: false, todayDue: 0 });
  } finally {
    stop();
  }
});

test('startWidgetSync: the clock is re-read at local midnight while the app is open', () => {
  jest.useFakeTimers();
  useClock.getState().clearOverride();
  const refresh = jest.spyOn(useClock.getState(), 'refresh');
  const stop = startWidgetSync();
  try {
    expect(refresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(24 * 60 * 60 * 1000 + 1000);
    expect(refresh).toHaveBeenCalled();
  } finally {
    stop();
    refresh.mockRestore();
  }
});
