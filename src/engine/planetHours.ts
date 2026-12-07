import * as SunCalc from 'suncalc';
import type { PlanetId } from '../types/sigil';

/** Chaldean order — the sequence in which the planetary hours follow one another. */
const CHALDEAN: PlanetId[] = ['saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon'];
/** Ruler of the first hour of each weekday (Sunday = 0). */
const DAY_RULER: PlanetId[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

export interface PlanetHour {
  planet: PlanetId;
  start: Date;
  end: Date;
  night: boolean;
}

function hoursForDay(day: Date, lat: number, lon: number): PlanetHour[] | null {
  const today = SunCalc.getTimes(day, lat, lon);
  const next = SunCalc.getTimes(new Date(day.getTime() + 86400000), lat, lon);
  const rise = today.sunrise;
  const set = today.sunset;
  const nextRise = next.sunrise;
  const bad = (d: Date | null | undefined): d is null | undefined => !d || Number.isNaN(d.getTime());
  if (bad(rise) || bad(set) || bad(nextRise)) return null; // polar day/night
  const first = CHALDEAN.indexOf(DAY_RULER[rise.getDay()]);
  const out: PlanetHour[] = [];
  const dayLen = (set.getTime() - rise.getTime()) / 12;
  const nightLen = (nextRise.getTime() - set.getTime()) / 12;
  for (let i = 0; i < 24; i++) {
    const night = i >= 12;
    const start = night ? set.getTime() + (i - 12) * nightLen : rise.getTime() + i * dayLen;
    const len = night ? nightLen : dayLen;
    out.push({ planet: CHALDEAN[(first + i) % 7], start: new Date(start), end: new Date(start + len), night });
  }
  return out;
}

/** The planetary hours around `now`: the current planetary day and the next one. */
export function planetHours(now: Date, lat: number, lon: number): PlanetHour[] {
  const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const days = [-1, 0, 1].map((o) => hoursForDay(noon(new Date(now.getTime() + o * 86400000)), lat, lon) ?? []);
  return days.flat().filter((h) => h.end.getTime() > now.getTime());
}

export interface MoonInfo {
  /** 0 new · 0.25 first quarter · 0.5 full · 0.75 last quarter */
  phase: number;
  fraction: number;
  name: string;
  waxing: boolean;
}

export function moonInfo(now: Date): MoonInfo {
  const { phase, fraction } = SunCalc.getMoonIllumination(now);
  const names = ['Yeni Ay', 'Büyüyen Hilal', 'İlk Dördün', 'Büyüyen Şişkin Ay', 'Dolunay', 'Küçülen Şişkin Ay', 'Son Dördün', 'Küçülen Hilal'];
  const idx = Math.round(phase * 8) % 8;
  return { phase, fraction, name: names[idx], waxing: phase < 0.5 };
}

/** The 24 planetary hours of the planetary day (sunrise → next sunrise) that contains `at`, and which one holds it. */
export function planetaryDay(at: Date, lat: number, lon: number): { hours: PlanetHour[]; index: number } | null {
  const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  for (const offset of [0, -1]) {
    const hours = hoursForDay(noon(new Date(at.getTime() + offset * 86400000)), lat, lon);
    if (!hours) continue;
    const index = hours.findIndex((h) => h.start.getTime() <= at.getTime() && at.getTime() < h.end.getTime());
    if (index >= 0) return { hours, index };
  }
  return null;
}
