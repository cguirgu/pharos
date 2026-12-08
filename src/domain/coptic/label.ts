/**
 * The short liturgical label for a day: the feast, else the season and day
 * number, else the Coptic date. Shared by the Today folio and the home-screen
 * widgets so both always say the same thing.
 */
import type { DayInfo } from './types';

export function liturgicalLabel(info: DayInfo): string {
  if (info.feast) return info.feast.name;
  if (info.season) return `Day ${info.season.dayNumber} · ${info.season.name}`;
  return `${info.coptic.day} ${info.coptic.monthName}`;
}
