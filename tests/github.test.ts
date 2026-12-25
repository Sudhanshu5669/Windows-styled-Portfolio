import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { dateOf, middleOf, monthsIn, sizeOf } from '../src/github/calendar';
import Days from '../src/github/Days';
import { readCalendar } from '../src/github/read';

const SUNDAY = '2025-12-21', MONDAY = '2025-12-22';
/** A year with every kind of day in it: nothing, a single contribution, and more than a thousand. */
const counts = Array.from({ length: 370 }, (_, day) => (day % 3 ? 4 * day - 3 : 0));

const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });

/** The calendar on a profile. GitHub writes it row by row: first all the Sundays, then all the Mondays, and so on. */
function onGitHub(from: string, counts: readonly number[]): string {
  const cells = counts.map((count, day) => {
    const date = dateOf(from, day), id = `contribution-day-component-${day % 7}-${Math.floor(day / 7)}`;
    return `<td tabindex="0" data-ix="${Math.floor(day / 7)}" aria-describedby="contribution-graph-legend-level-0" data-date="${date.toISOString().slice(0, 10)}" id="${id}" data-level="0" class="ContributionCalendar-day"></td>
      <tool-tip id="tooltip-${day}" for="${id}" popover="manual" class="sr-only">${count ? count.toLocaleString('en') : 'No'} contribution${count === 1 ? '' : 's'} on ${month.format(date)} ${date.getUTCDate()}.</tool-tip>`;
  });
  const rows = [0, 1, 2, 3, 4, 5, 6].map(weekday => `<tr>${cells.filter((_, day) => day % 7 === weekday).join('\n')}</tr>`);
  return `<table><tr><td class="ContributionCalendar-label" colspan="4">Jan</td></tr>${rows.join('')}</table>`;
}

describe('reading what GitHub says', () => {
  const page = onGitHub(SUNDAY, counts);

  test('puts the days back in order', () => {
    expect(readCalendar(page)).toEqual({ from: SUNDAY, counts });
  });

  // Whatever it is, the site then shows what it had before.
  test.each([
    ['an error', '<html><h1>Too many requests</h1></html>'],
    ['only half a year', onGitHub(SUNDAY, counts.slice(0, 180))],
    ['weeks that begin on a Monday', onGitHub(MONDAY, counts)],
    ['a year without its first of March', page.replace(/<td[^>]*data-date="2026-03-01"[^>]*>/, '')],
    ['a day that says nothing', page.replace('>1 contribution on Dec 22.<', '><')],
    ['another word for it', page.replace(/ contribution(s?) on /g, ' commit$1 on ')],
    ['dates in another place', page.replaceAll('data-date', 'data-day')],
  ])('takes no notice of %s', (_, html) => {
    expect(html).not.toBe(page);
    expect(() => readCalendar(html)).toThrow();
  });
});

describe('the size of a dot', () => {
  test('goes from nothing over a single contribution to the busiest day', () => {
    expect([0, 1, 63].map(count => sizeOf(count, 63, 5))).toEqual([0, 1, 5]);
  });

  // Otherwise one busy day would make all the others look the same.
  test('takes the same step every time there is four times as much', () => {
    expect([1, 4, 16, 64, 256].map(count => sizeOf(count, 256, 5))).toEqual([1, 2, 3, 4, 5]);
  });

  test('never gets smaller when there is more', () => {
    for (const most of [2, 10, 63, 1000]) {
      const sizes = Array.from({ length: most + 1 }, (_, count) => sizeOf(count, most, 5));
      expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    }
  });

  test('works in a year with hardly anything in it', () => {
    expect(sizeOf(0, 0, 5)).toBe(0);
    expect([0, 1].map(count => sizeOf(count, 1, 5))).toEqual([0, 5]);
  });
});

describe('from every Sunday for eight years', () => {
  // On some days, GitHub shows a week more.
  const years = Array.from({ length: 8 * 52 }, (_, week) => ({ from: dateOf(SUNDAY, 7 * week).toISOString().slice(0, 10), counts: Array<number>(366 + (week % 8)).fill(1) }));

  test('a month is above the first week that begins in it', () => {
    for (const { from, counts } of years) {
      const months = monthsIn({ from, counts }), weeks = Math.ceil(counts.length / 7);
      expect(months.length).toBeGreaterThanOrEqual(11);
      months.forEach(({ week, name }, i) => {
        expect(name).toBe(month.format(dateOf(from, 7 * week)));
        if (week) expect(name).not.toBe(month.format(dateOf(from, 7 * week - 7)));
        // With less room, the names would touch each other, or the edge of the page.
        expect((months[i + 1]?.week ?? weeks) - week).toBeGreaterThanOrEqual(3);
      });
    }
  });

  test('the second half of the year begins with a month', () => {
    for (const year of years) {
      const middle = middleOf(year);
      expect(monthsIn(year).map(({ week }) => week)).toContain(middle);
      expect(Math.abs(middle - 26.5)).toBeLessThanOrEqual(3);
    }
  });
});

describe('the drawing', () => {
  const html = renderToStaticMarkup(createElement(Days, { from: SUNDAY, counts })), halves = html.match(/<svg[^]*?<\/svg>/g)!, half = 7 * middleOf({ from: SUNDAY, counts });
  /** The days that have a dot in it. The first one is 0. */
  const daysIn = (part: string) => [...part.matchAll(/M([\d.]+) ([\d.]+)h/g)].map(([, x, y]) => 7 * ((Number(x) - 4) / 8) + (Number(y) - 4) / 8).sort((a, b) => a - b);

  test('says how much it was', () => {
    expect(html).toContain(`<p>${counts.reduce((a, b) => a + b).toLocaleString('en')} contributions in the last year</p>`);
    // Where somebody with a keyboard or a screen reader begins.
    expect(html).toContain('aria-valuetext="No contributions on 25 December 2026"');
  });

  test('has one dot for every day, in two halves', () => {
    expect(halves.map(daysIn)).toEqual([counts.slice(0, half), counts.slice(half)].map(days => [...days.keys()]));
    // From December to June, and from July on.
    expect(html.match(/viewBox="[^"]*"/g)).toEqual(['viewBox="0 0 224 56"', 'viewBox="0 0 200 56"']);
  });

  test('has the smallest dots where nothing happened', () => {
    const [before, after] = halves.map(svg => daysIn(/<path stroke-width="1.3" d="([^"]*)"/.exec(svg)![1]));
    expect([...before, ...after.map(day => day + half)]).toEqual([...counts.keys()].filter(day => !counts[day]));
  });
});
