/**
 * Keeps the home-screen widgets in step with the app (docs/WIDGETS.md).
 *
 * `syncWidgets()` builds a fresh snapshot from the rule store and the clock and
 * hands it to the platform bridge, which skips the write if nothing changed.
 * `startWidgetSync()` wires it up once at launch: every rule-store change
 * (check-ins, rest days, practice edits, sign-in/out) and every return to the
 * foreground (which also re-reads the clock, so a new day is picked up).
 */
import { AppState, type AppStateStatus } from 'react-native';
import { buildWidgetSnapshot } from '../domain/widgets';
import { writeWidgetSnapshot } from '../platform/widgets';
import { useRule } from './rule';
import { useClock } from './clock';

const DEBOUNCE_MS = 500;

export function syncWidgets(): boolean {
  const rule = useRule.getState();
  if (!rule.loaded) return false; // don't overwrite a good snapshot during startup
  const snapshot = buildWidgetSnapshot({
    today: useClock.getState().today,
    signedIn: rule.accountId != null,
    practices: rule.practices,
    logsByPractice: rule.logsByPractice(),
    restDays: rule.restDays,
  });
  return writeWidgetSnapshot(snapshot);
}

let started = false;

/** Start syncing. Idempotent; returns a stop function (for tests). */
export function startWidgetSync(): () => void {
  if (started) return () => {};
  started = true;

  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      syncWidgets();
    }, DEBOUNCE_MS);
  };

  const unsubRule = useRule.subscribe(schedule);
  const unsubClock = useClock.subscribe(schedule);
  const appSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state !== 'active') return;
    useClock.getState().refresh();
    schedule();
  });
  schedule();

  return () => {
    if (timer) clearTimeout(timer);
    unsubRule();
    unsubClock();
    appSub.remove();
    started = false;
  };
}
