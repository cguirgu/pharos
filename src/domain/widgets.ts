/**
 * Home-screen widget snapshot (docs/WIDGETS.md).
 *
 * The iOS widgets cannot run JavaScript, so the app writes one small JSON
 * snapshot to the shared App Group and the widgets only read it. This module
 * builds that snapshot. Pure: no clock reads, no platform imports.
 *
 * - The fast/feast part is a pure function of the date, so the next `days`
 *   days are precomputed. The fast widget stays correct for two weeks even if
 *   the app is never opened.
 * - The streak part depends on the user's logs, so it is a value "as of
 *   `day`". The widget applies the staleness rule in docs/WIDGETS.md and never
 *   invents a number it cannot know.
 *
 * Keep this shape in step with targets/widgets/Snapshot.swift. Bump `v` (and
 * the storage key) on any breaking change.
 */
import type { CivilDate, FastLevel } from './coptic';
import { addDays, getDayInfo, liturgicalLabel, weekday } from './coptic';
import type { Practice, PracticeLog } from './rule';
import { dateKey, effectiveStatus, globalFlame, isDueOn } from './rule';

export const WIDGET_SNAPSHOT_VERSION = 1;
/** UserDefaults key in the App Group. Mirrors `Snapshot.storageKey` in Swift. */
export const WIDGET_SNAPSHOT_KEY = 'widgetSnapshot.v1';
/** Default number of days of fast/feast data to precompute. */
export const WIDGET_DAYS = 14;

/** One day of the recent-week dot row. */
export type WeekCell = 'kept' | 'rest' | 'missed' | 'pending' | 'free';

export interface WidgetDay {
  /** "YYYY-MM-DD" (local civil date). */
  readonly date: string;
  readonly weekday: number;
  readonly fastLevel: FastLevel;
  /** Short title: "Nativity Fast", "Great Fast", "Wednesday fast", "No fast". */
  readonly fastName: string;
  /** Compact rule for small spaces: "Vegan · fish permitted". */
  readonly fastShort: string;
  /** The full ruling sentence from the calendar engine. */
  readonly ruling: string;
  readonly fishAllowed: boolean;
  readonly feastName: string | null;
  /** Same label as the Today folio (feast, else season day, else Coptic date). */
  readonly label: string;
}

export interface WidgetSnapshot {
  readonly v: number;
  /** The day the personal numbers below were computed for ("YYYY-MM-DD"). */
  readonly day: string;
  /** Signed-in state; false means show the welcome placeholder. */
  readonly signedIn: boolean;
  /** Global flame as of `day` (today pending does not break it). */
  readonly streak: number;
  /** Every practice due on `day` is kept/part, or `day` is a Rest Day. */
  readonly todayComplete: boolean;
  readonly todayKept: number;
  readonly todayDue: number;
  readonly todayRest: boolean;
  /** The 7 days ending on `day`, oldest first. */
  readonly week: readonly WeekCell[];
  /** `days` consecutive days starting on `day`. */
  readonly days: readonly WidgetDay[];
}

export interface WidgetSnapshotInput {
  readonly today: CivilDate;
  readonly signedIn: boolean;
  readonly practices: readonly Practice[];
  readonly logsByPractice: Readonly<Record<string, readonly PracticeLog[]>>;
  readonly restDays: ReadonlySet<string>;
  readonly days?: number;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const isKept = (s: string) => s === 'kept' || s === 'part';

function fastShort(level: FastLevel): string {
  switch (level) {
    case 'none':
      return 'No fast';
    case 'fast':
      return 'Vegan';
    case 'fast-fish':
      return 'Vegan · fish permitted';
    case 'strict':
      return 'Strict · until sunset';
  }
}

/** The fast/feast summary for one civil day. */
export function widgetDay(date: CivilDate): WidgetDay {
  const info = getDayInfo(date);
  const wd = weekday(date);
  const level = info.fast.level;
  const feastName = info.feast?.name ?? null;

  let fastName: string;
  if (level === 'none') {
    fastName = 'No fast';
  } else if (info.season && info.season.key !== 'holy-fifty') {
    // "The Nativity Fast" → "Nativity Fast": widgets are tight on space.
    fastName = info.season.inHolyWeek ? 'Holy Week' : info.season.name.replace(/^The /, '');
  } else if (level === 'strict' && info.fast.ruling.startsWith('Paramon')) {
    fastName = 'Paramon';
  } else if (wd === 3 || wd === 5) {
    fastName = `${WEEKDAY_NAMES[wd]} fast`;
  } else {
    fastName = 'Fast day';
  }

  return {
    date: dateKey(date),
    weekday: wd,
    fastLevel: level,
    fastName,
    fastShort: fastShort(level),
    ruling: info.fast.ruling,
    fishAllowed: info.fast.fishAllowed,
    feastName,
    label: liturgicalLabel(info),
  };
}

/** Build the full widget snapshot for `today`. */
export function buildWidgetSnapshot(input: WidgetSnapshotInput): WidgetSnapshot {
  const { today, practices, logsByPractice, restDays } = input;
  const count = Math.max(1, input.days ?? WIDGET_DAYS);
  const days = Array.from({ length: count }, (_, i) => widgetDay(addDays(today, i)));

  if (!input.signedIn) {
    return {
      v: WIDGET_SNAPSHOT_VERSION,
      day: dateKey(today),
      signedIn: false,
      streak: 0,
      todayComplete: false,
      todayKept: 0,
      todayDue: 0,
      todayRest: false,
      week: Array.from({ length: 7 }, () => 'free' as const),
      days,
    };
  }

  // Same scope as the Today tab: active practices only.
  const active = practices.filter((p) => p.state === 'active');
  const logsOf = (id: string) => logsByPractice[id] ?? [];

  const tally = (date: CivilDate): { due: number; kept: number } => {
    let due = 0;
    let kept = 0;
    for (const p of active) {
      const logs = logsOf(p.id);
      if (!isDueOn(p, date, logs)) continue;
      due++;
      const log = logs.find((l) => dateKey(l.date) === dateKey(date));
      if (isKept(effectiveStatus(log, date, today))) kept++;
    }
    return { due, kept };
  };

  const cellFor = (date: CivilDate): WeekCell => {
    const isToday = dateKey(date) === dateKey(today);
    if (restDays.has(dateKey(date))) return 'rest';
    const { due, kept } = tally(date);
    if (due === 0) return 'free';
    if (kept === due) return 'kept';
    return isToday ? 'pending' : 'missed';
  };

  const t = tally(today);
  const todayRest = restDays.has(dateKey(today));
  const streak = globalFlame(active, logsByPractice, { today, restDays });
  const week = Array.from({ length: 7 }, (_, i) => cellFor(addDays(today, i - 6)));

  return {
    v: WIDGET_SNAPSHOT_VERSION,
    day: dateKey(today),
    signedIn: true,
    streak,
    todayComplete: todayRest || t.kept === t.due,
    todayKept: t.kept,
    todayDue: t.due,
    todayRest,
    week,
    days,
  };
}
