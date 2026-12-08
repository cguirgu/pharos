/**
 * Keeps the home-screen widgets in step with the app (docs/WIDGETS.md).
 *
 * `syncWidgets()` builds a fresh snapshot from the auth, rule and clock stores
 * and hands it to the platform bridge, which skips the write if nothing
 * changed. `startWidgetSync()` wires it up once at launch:
 * - every rule-store change (check-ins, rest days, practice edits), debounced;
 * - sign-out / account deletion, written immediately so no personal numbers
 *   linger if the app is killed right after;
 * - every return to the foreground and every local midnight while the app is
 *   open, both of which re-read the clock so a new day is picked up.
 */
import { AppState, type AppStateStatus } from 'react-native';
import { buildWidgetSnapshot } from '../domain/widgets';
import { writeWidgetSnapshot } from '../platform/widgets';
import { msUntilNextLocalMidnight } from '../platform/today';
import { useAuth } from './auth';
import { useRule } from './rule';
import { useClock } from './clock';

const DEBOUNCE_MS = 500;

export function syncWidgets(): boolean {
  const auth = useAuth.getState();
  if (!auth.loaded) return false; // still restoring the session
  const rule = useRule.getState();
  const signedIn = auth.account != null && rule.accountId != null;
  // Signed in but the rule is still loading: keep the current snapshot.
  if (auth.account != null && !rule.loaded) return false;
  const snapshot = buildWidgetSnapshot({
    today: useClock.getState().today,
    signedIn,
    practices: signedIn ? rule.practices : [],
    logsByPractice: signedIn ? rule.logsByPractice() : {},
    restDays: signedIn ? rule.restDays : new Set(),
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
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    syncWidgets();
  };

  // A new day while the app stays open: re-read the clock at local midnight.
  let midnight: ReturnType<typeof setTimeout> | null = null;
  const armMidnight = () => {
    if (midnight) clearTimeout(midnight);
    midnight = setTimeout(() => {
      useClock.getState().refresh();
      armMidnight();
    }, msUntilNextLocalMidnight());
  };

  const unsubRule = useRule.subscribe((state, prev) => {
    // Sign-out / deletion: revoke the personal snapshot right away.
    if (prev.accountId != null && state.accountId == null) flush();
    else schedule();
  });
  const unsubAuth = useAuth.subscribe((state, prev) => {
    if (prev.account != null && state.account == null) flush();
    else if (state.loaded !== prev.loaded || state.account !== prev.account) schedule();
  });
  const unsubClock = useClock.subscribe(schedule);
  const appSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state !== 'active') return;
    useClock.getState().refresh();
    armMidnight(); // timers can drift or pause while suspended
    schedule();
  });
  armMidnight();
  schedule();

  return () => {
    if (timer) clearTimeout(timer);
    if (midnight) clearTimeout(midnight);
    unsubRule();
    unsubAuth();
    unsubClock();
    appSub.remove();
    started = false;
  };
}
