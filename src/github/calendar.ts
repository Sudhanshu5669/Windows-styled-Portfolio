/** What somebody did on GitHub in the last year. */
export interface Calendar {
  /** The first day, like "2025-12-21". It's always a Sunday. */
  from: string;
  /** How many contributions there were on that day, on the next one, and so on until today. */
  counts: number[];
}

/** The days have numbers. The first one is 0. */
export const dateOf = (from: string, day: number): Date => new Date(Date.parse(from) + day * 86_400_000);

/**
 * How large the dot of a day is: 0 if nothing happened, 1 for a single contribution, and `sizes` for the busiest day. One day
 * can have sixty times as many as another, so twice as many is always the same step up. Otherwise there would be a few large
 * dots, and all the others would look the same.
 */
export const sizeOf = (count: number, most: number, sizes: number): number =>
  count && 1 + Math.round((sizes - 1) * (most > 1 ? Math.log(count) / Math.log(most) : 1));

/** In which weeks a new month begins. At the edges, a month is left out if it has less than three, because its name wouldn't fit. */
export function monthsIn({ from, counts }: Calendar): { week: number; name: string }[] {
  const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }), weeks = Math.ceil(counts.length / 7);
  return Array.from({ length: weeks }, (_, week) => ({ week, name: month.format(dateOf(from, 7 * week)) }))
    .filter(({ name }, week, all) => name !== all[week - 1]?.name)
    .filter(({ week }, i, all) => (all[i + 1]?.week ?? weeks) - week > 2);
}

/** Where to cut a year in two: in the week closest to the middle in which a month begins. */
export function middleOf(calendar: Calendar): number {
  const far = (week: number) => Math.abs(week - calendar.counts.length / 14);
  return monthsIn(calendar).map(({ week }) => week).sort((a, b) => far(a) - far(b))[0];
}
