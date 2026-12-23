// What the trunks stand for: everything on the experience page, and the `trunks` in profile.ts.

import { profile } from '../../../config/profile';

export interface Entry {
  name: string;
  /** What its trunk says, if profile.ts has something else for it than its name and how long it took. */
  trunk?: string;
  /** When it began and when it ends, in months. Only what has a period in profile.ts has them. */
  began?: number;
  ends?: number;
}

/** An entry, and how many months it has been going on. */
export interface Aged {
  entry: Entry;
  months: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Reads a period like "Aug 2023 - May 2027" or "May 2026 - Present". */
export function readPeriod(period: string): { began: number; ends: number } {
  const [began, ends] = period.split(' - ').map(text => {
    if (text === 'Present') return Infinity;
    const [, name, year] = /^([A-Z][a-z]{2})[a-z]* (\d{4})$/.exec(text) ?? [], month = MONTHS.indexOf(name);
    return month < 0 ? NaN : Number(year) * 12 + month;
  });
  if (!(ends >= began && began < Infinity)) {
    throw new Error(`profile.ts: the period "${period}" should look like "Aug 2023 - May 2027" or "May 2026 - Present"`);
  }
  return { began, ends };
}

/** The entries on the page, by the object they come from in profile.ts. */
const ENTRIES = new Map<object, Entry>([
  ...profile.experience.map((job): [object, Entry] => [job, { name: job.title, ...readPeriod(job.period) }]),
  ...profile.education.map((study): [object, Entry] => [study, { name: study.degree, trunk: study.trunk, ...readPeriod(study.period) }]),
  ...profile.hackathons.map((event): [object, Entry] => [event, { name: event.name }]),
]);

export const entries: readonly Entry[] = [...ENTRIES.values(), ...profile.trunks.map(name => ({ name }))];

/**
 * The number of the entry that an object in profile.ts has. The page puts it next to its text, so that pointing at that finds
 * the trunk. It's -1 if the trunk is about something else.
 */
export function entryOf(item: object): number {
  const entry = ENTRIES.get(item);
  return entry && (entry.trunk ?? entry.name) === entry.name ? entries.indexOf(entry) : -1;
}

const today = (now: Date) => now.getFullYear() * 12 + now.getMonth();

function monthsOf({ began, ends }: Entry, now: Date): number {
  if (began === undefined || ends === undefined) return 0;
  return Math.max(0, Math.min(ends, today(now)) - began);
}

/** The first trunk is whatever began first. After that come the ones that took the longest, and then the ones without a period. */
export function byAge(list: readonly Entry[], now: Date): Aged[] {
  const aged = list.map(entry => ({ entry, months: monthsOf(entry, now) }));
  const first = aged.reduce((a, b) => ((b.entry.began ?? Infinity) < (a.entry.began ?? Infinity) ? b : a));
  return [first, ...aged.filter(one => one !== first).sort((a, b) => b.months - a.months)];
}

/** Two short lines, which is what fits next to the caption. */
export const MOST = 56;

/** What it says below the tree when you point at a trunk. A long name is cut off after a word, but its age always fits. */
export function label({ entry: { name, trunk, began, ends }, months }: Aged, now: Date): string {
  let more = '';
  if (!trunk && began !== undefined && ends !== undefined) {
    const growing = ends > today(now);
    if (months) more = ` ${months < 24 ? `${months} month${months === 1 ? '' : 's'}` : `${Math.floor(months / 12)} years`}${growing ? ', and still growing' : ''}.`;
    else more = growing ? ' Just planted.' : ' Less than a month.';
  }
  const says = trunk ?? name, room = MOST - more.length - 1;
  return (says.length <= room ? `${says}.` : `${says.slice(0, room).replace(/\W*\s\S*$/, '')}…`) + more;
}
