import { dateOf, type Calendar } from './calendar';

/**
 * Reads the calendar of a profile, as GitHub itself puts it on the page. It's a table with a row for every weekday. A day is a
 * cell in it, and what that says when you point at it:
 *
 *   <td … data-date="2026-12-19" id="contribution-day-component-6-51" …></td>
 *   <tool-tip … for="contribution-day-component-6-51" …>17 contributions on December 19th.</tool-tip>
 *
 * If GitHub ever changes that, this throws. It never returns only half of a year.
 */
export function readCalendar(html: string): Calendar {
  const said = new Map([...html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contribution/g)].map(([, id, count]) => [id, count]));
  const days = [...html.matchAll(/<td\b[^>]*\bdata-date="([^"]+)"[^>]*>/g)]
    .map(([cell, date]) => ({ date, count: said.get(/\bid="([^"]+)"/.exec(cell)?.[1] ?? '') }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const from = days[0]?.date;
  if (days.length < 365 || dateOf(from, 0).getUTCDay() !== 0) throw new Error('This is not a year on GitHub');
  const counts = days.map(({ date, count }, day) => {
    if (!count || date !== dateOf(from, day).toISOString().slice(0, 10)) throw new Error(`Something is missing on ${date}`);
    return count === 'No' ? 0 : Number(count.replaceAll(',', ''));
  });
  return { from, counts };
}
